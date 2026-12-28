import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ItineraryMapPreview } from './ItineraryMapPreview';
import { updateItineraryPlan } from './api';
import type { Coordinate, Itinerary, ItineraryTrain, TravelMode } from './api';
import { formatApiError, measureSequentialRoute, resolveNamedLocation, resolvePlaceCandidates } from './routePlanning';
import { journeyPlaceName } from '../trains/stationName';
import { validateJourney } from '../../itinerary/journeyValidation';
import type { JourneyErrors } from '../../itinerary/journeyValidation';
import { SaveResultUnknownError } from '../../api/itineraryPersistence';
import { useUnsavedChanges } from '../../itinerary/useUnsavedChanges';

type Props = { itinerary: Itinerary; notice?: string };
type JourneyDraft = {
  arrivalPlace: string; arrivalAt: string; arrivalTrain: ItineraryTrain | null;
  departurePlace: string; departureAt: string; returnTrain: ItineraryTrain | null;
};
const TRAIN_FIELDS: { key: keyof ItineraryTrain; label: string; type: 'text' | 'datetime-local' }[] = [
  { key: 'trainType', label: '열차 종류', type: 'text' }, { key: 'trainNumber', label: '열차 번호', type: 'text' },
  { key: 'departureStation', label: '출발역', type: 'text' }, { key: 'departureAt', label: '출발 시각', type: 'datetime-local' },
  { key: 'arrivalStation', label: '도착역', type: 'text' }, { key: 'arrivalAt', label: '도착 시각', type: 'datetime-local' },
];
const JOURNEY_FIELDS = [
  { key: 'arrivalPlace', label: '도착 장소', type: 'text' }, { key: 'arrivalAt', label: '도착 날짜와 시각', type: 'datetime-local' },
  { key: 'departurePlace', label: '귀가 출발 장소', type: 'text' }, { key: 'departureAt', label: '귀가 날짜와 시각', type: 'datetime-local' },
] as const;
function inputDate(value: string) { return value.replace(' ', 'T').slice(0, 16); }
function apiDate(value: string) { return value.length === 16 ? `${value}:00` : value; }
function trainInput(train: ItineraryTrain | null) {
  return train ? { ...train, departureAt: inputDate(train.departureAt), arrivalAt: inputDate(train.arrivalAt) } : null;
}
function trainRequest(train: ItineraryTrain | null) {
  return train ? { ...train, departureAt: apiDate(train.departureAt), arrivalAt: apiDate(train.arrivalAt) } : null;
}
function journeyFrom(itinerary: Itinerary): JourneyDraft {
  return {
    arrivalPlace: journeyPlaceName(itinerary.arrivalPlace, itinerary.arrivalTrain?.arrivalStation),
    arrivalAt: inputDate(itinerary.arrivalAt), arrivalTrain: trainInput(itinerary.arrivalTrain),
    departurePlace: journeyPlaceName(itinerary.departurePlace, itinerary.returnTrain?.departureStation), departureAt: inputDate(itinerary.departureAt), returnTrain: trainInput(itinerary.returnTrain),
  };
}
function time(value?: string | null) { return value ? value.match(/[T ](\d{2}:\d{2})/)?.[1] ?? value.slice(0, 5) : '시간 미정'; }
function dateTime(value: string) { return `${value.slice(5, 10).replace('-', '/')} ${time(value)}`; }
function travelModeOf(value: string | null): TravelMode { return value === 'CAR' || value === 'WALK' ? value : 'PUBLIC_TRANSIT'; }
function statusLabel(status: string | null) {
  const labels: Record<string, string> = { AMPLE: '시간 여유 있음', ADEQUATE: '일정 적당함', TIGHT: '일정이 촉박해요', GAME_LATE_POSSIBLE: '경기 지각 가능성', RETURN_CAUTION: '귀가 시간 확인 필요' };
  return status ? labels[status] ?? '일정 확인' : '시간표를 확인해 주세요';
}
function trainSummary(train: ItineraryTrain) {
  return <span className="timeline-train-summary"><span>{train.trainType} {train.trainNumber}</span><span className="timeline-train-route"><span>{train.departureStation} <time>{dateTime(train.departureAt)}</time></span><span aria-hidden="true">→</span><span>{train.arrivalStation} <time>{dateTime(train.arrivalAt)}</time></span></span></span>;
}

export function ItineraryDetail({ itinerary, notice = '' }: Props) {
  const [editing, setEditing] = useState(false);
  const [journey, setJourney] = useState(() => journeyFrom(itinerary));
  const [travelMode, setTravelMode] = useState<TravelMode>(travelModeOf(itinerary.travelMode));
  const [errors, setErrors] = useState<JourneyErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveResultUnknown, setSaveResultUnknown] = useState(false);
  const [notification, setNotification] = useState(notice);
  const [activePlaceKey, setActivePlaceKey] = useState<string | null>(null);
  const [mapOpen, setMapOpen] = useState(() => window.matchMedia('(min-width: 1000px)').matches);
  const [coordinates, setCoordinates] = useState<{ arrival: Coordinate; stadium: Coordinate } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const original = journeyFrom(itinerary);
  const dirty = editing && (JSON.stringify(journey) !== JSON.stringify(original) || travelMode !== travelModeOf(itinerary.travelMode));
  const { confirmDiscard, leave, allowLeave } = useUnsavedChanges(dirty);
  const arrivalPlace = journeyPlaceName(itinerary.arrivalPlace, itinerary.arrivalTrain?.arrivalStation);
  const departurePlace = journeyPlaceName(itinerary.departurePlace, itinerary.returnTrain?.departureStation);

  useEffect(() => {
    setJourney(journeyFrom(itinerary));
    setTravelMode(travelModeOf(itinerary.travelMode));
  }, [itinerary]);
  useEffect(() => { headingRef.current?.focus(); }, [editing]);
  useEffect(() => {
    if (!mapOpen) return;
    let active = true;
    setCoordinates(null);
    void Promise.all([resolveNamedLocation(arrivalPlace), resolveNamedLocation(itinerary.stadium)])
      .then(([arrival, stadium]) => { if (active) setCoordinates({ arrival, stadium }); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [arrivalPlace, itinerary.stadium, mapOpen]);

  const mapPins = [
    { key: 'ARRIVAL', name: arrivalPlace, latitude: coordinates?.arrival.latitude ?? null, longitude: coordinates?.arrival.longitude ?? null, order: 0, boundary: 'arrival' as const },
    ...itinerary.places.map((place, index) => ({ key: `place-${index}`, name: place.name, latitude: place.latitude ?? null, longitude: place.longitude ?? null, order: index + 1 })),
    { key: 'STADIUM', name: itinerary.stadium, latitude: coordinates?.stadium.latitude ?? null, longitude: coordinates?.stadium.longitude ?? null, order: itinerary.places.length + 1, boundary: 'stadium' as const },
  ];

  function cancelEditing() {
    if (!confirmDiscard()) return;
    setJourney(journeyFrom(itinerary)); setTravelMode(travelModeOf(itinerary.travelMode));
    setErrors({}); setSaveError(''); setEditing(false);
  }
  function changeField(key: keyof JourneyErrors, value: string) {
    setJourney((current) => {
      const next = { ...current, [key]: value };
      if (current.arrivalTrain && (key === 'arrivalPlace' || key === 'arrivalAt')) next.arrivalTrain = { ...current.arrivalTrain, [key === 'arrivalPlace' ? 'arrivalStation' : 'arrivalAt']: value };
      if (current.returnTrain && (key === 'departurePlace' || key === 'departureAt')) next.returnTrain = { ...current.returnTrain, [key === 'departurePlace' ? 'departureStation' : 'departureAt']: value };
      return next;
    });
    setErrors((current) => ({ ...current, [key]: undefined }));
  }
  function changeTrain(direction: 'arrivalTrain' | 'returnTrain', key: keyof ItineraryTrain, value: string) {
    setJourney((current) => {
      const train = current[direction];
      if (!train) return current;
      const next = { ...current, [direction]: { ...train, [key]: value } };
      if (direction === 'arrivalTrain' && key === 'arrivalStation') next.arrivalPlace = value;
      if (direction === 'arrivalTrain' && key === 'arrivalAt') next.arrivalAt = value;
      if (direction === 'returnTrain' && key === 'departureStation') next.departurePlace = value;
      if (direction === 'returnTrain' && key === 'departureAt') next.departureAt = value;
      return next;
    });
  }
  async function savePlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaveError('');
    setSaveResultUnknown(false);
    const validation = validateJourney(journey);
    setErrors(validation);
    const first = Object.keys(validation)[0];
    if (first) { requestAnimationFrame(() => document.getElementById(`edit-${first}`)?.focus()); return; }
    if (!event.currentTarget.reportValidity()) return;
    for (const train of [journey.arrivalTrain, journey.returnTrain]) {
      if (train && (!Object.values(train).every((value) => value.trim()) || !Number.isFinite(Date.parse(train.departureAt)) || !Number.isFinite(Date.parse(train.arrivalAt)) || Date.parse(train.arrivalAt) <= Date.parse(train.departureAt))) {
        setSaveError('열차 정보를 모두 채우고, 열차 도착 시각이 출발보다 늦은지 확인해 주세요.'); return;
      }
    }
    if (itinerary.places.length > 8) {
      setSaveError('이동 일정 수정은 방문 장소가 8곳 이하일 때 가능해요. 코스 수정에서 장소 수를 조정해 주세요.'); return;
    }
    setSaving(true);
    try {
      const [arrival, stadium, departure, candidates] = await Promise.all([
        resolveNamedLocation(journey.arrivalPlace), resolveNamedLocation(itinerary.stadium), resolveNamedLocation(journey.departurePlace), resolvePlaceCandidates(itinerary.places),
      ]);
      const route = await measureSequentialRoute(arrival, stadium, departure, candidates, travelMode);
      const duration = itinerary.expectedGameEndAt ? Math.round((Date.parse(itinerary.expectedGameEndAt) - Date.parse(`${itinerary.gameDate}T${itinerary.gameStartTime}`)) / 60000) : 180;
      const updated = await updateItineraryPlan(itinerary.id, {
        arrivalPlace: journey.arrivalPlace.trim(), arrivalAt: apiDate(journey.arrivalAt), arrivalTrain: trainRequest(journey.arrivalTrain),
        departurePlace: journey.departurePlace.trim(), departureAt: apiDate(journey.departureAt), returnTrain: trainRequest(journey.returnTrain),
        preferences: itinerary.preferences, stadiumEntryBufferMinutes: itinerary.stadiumEntryBufferMinutes ?? 30,
        finalLegToStadiumMinutes: route.finalLegToStadiumMinutes, stadiumToDepartureMinutes: route.stadiumToDepartureMinutes,
        postGameCrowdBufferMinutes: 30, boardingBufferMinutes: 15, travelMode,
        expectedGameDurationMinutes: Number.isFinite(duration) && duration > 0 ? duration : 180,
        places: candidates.map((place, index) => ({ ...place, travelFromPreviousMinutes: route.travelFromPreviousMinutes[index] })),
      });
      allowLeave();
      window.location.assign(`/itineraries/${updated.id}?planUpdated=1`);
    } catch (cause) { setSaveResultUnknown(cause instanceof SaveResultUnknownError); setSaveError(formatApiError(cause, '변경 내용을 저장하지 못했어요. 입력 내용은 유지됩니다.')); }
    finally { setSaving(false); }
  }

  return (
    <section className="detail-page" aria-label="저장한 원정 일정">
      <button className="back-link" type="button" disabled={saving} onClick={() => leave('/?view=saved')}>← 내 원정 기록</button>
      {notification && !editing && <div className="save-confirmation" role="status"><strong>{notification}</strong><span>내 원정 기록에서 언제든 다시 확인하고 수정할 수 있어요.</span></div>}
      {editing ? (
        <form className="detail-editor journey-editor" onSubmit={savePlan} noValidate aria-busy={saving}>
          <header className="section-heading"><h1 ref={headingRef} tabIndex={-1}>이동 일정 수정</h1><p>도착·귀가 정보와 이동수단을 바꾸면 기존 방문 순서로 시간을 다시 계산해요.</p></header>
          <fieldset className="planner-fields" disabled={saving}>
            <div className="detail-journey-edit-grid">
              {JOURNEY_FIELDS.map((field) => <label className="field" key={field.key}><span>{field.label}</span><input id={`edit-${field.key}`} type={field.type} value={journey[field.key]} required aria-invalid={!!errors[field.key]} aria-describedby={errors[field.key] ? `error-${field.key}` : undefined} onChange={(event) => changeField(field.key, event.target.value)} />{errors[field.key] && <small id={`error-${field.key}`} className="field-error">{errors[field.key]}</small>}</label>)}
            </div>
            <label className="field"><span>장소 간 이동수단</span><select value={travelMode} onChange={(event) => setTravelMode(event.target.value as TravelMode)}><option value="PUBLIC_TRANSIT">대중교통</option><option value="WALK">도보</option><option value="CAR">자동차</option></select></label>
            {(['arrivalTrain', 'returnTrain'] as const).map((direction) => {
              const train = journey[direction];
              return <section className="detail-train-editor" key={direction} aria-label={direction === 'arrivalTrain' ? '가는 열차' : '돌아오는 열차'}>
                <div className="detail-train-editor-heading"><strong>{direction === 'arrivalTrain' ? '가는 열차' : '돌아오는 열차'}</strong><button className="button button-secondary" type="button" onClick={() => setJourney((current) => ({ ...current, [direction]: train ? null : { trainNumber: '', trainType: '', departureStation: direction === 'returnTrain' ? current.departurePlace : '', departureAt: direction === 'returnTrain' ? current.departureAt : '', arrivalStation: direction === 'arrivalTrain' ? current.arrivalPlace : '', arrivalAt: direction === 'arrivalTrain' ? current.arrivalAt : '' } }))}>{train ? '열차 정보 없이 직접 입력' : '열차 정보 추가'}</button></div>
                {train ? <div className="detail-train-edit-grid">{TRAIN_FIELDS.map((field) => <label className={'field' + (field.key === 'trainType' || field.key === 'trainNumber' ? ' train-identity-field' : '')} key={field.key}><span>{field.label}</span><input type={field.type} required value={train[field.key]} onChange={(event) => changeTrain(direction, field.key, event.target.value)} /></label>)}</div> : <p className="inline-note">위에 입력한 장소와 시각으로 저장해요.</p>}
              </section>;
            })}
            {saveError && <div className="form-error" role="alert"><p>{saveError}</p>{saveResultUnknown && <button className="button button-secondary" type="button" onClick={() => leave(`/itineraries/${itinerary.id}`)}>저장된 일정 확인</button>}</div>}
            {saving && <p role="status">변경한 이동시간을 계산하고 저장하는 중이에요.</p>}
            <footer className="detail-editor-footer"><button className="button button-secondary" type="button" onClick={cancelEditing}>취소</button><button className="button button-primary" disabled={!dirty || saving}>{saving ? '저장 중…' : '저장하고 일정 보기'}</button></footer>
          </fieldset>
        </form>
      ) : (
        <>
          <header className="detail-overview">
            <div className="detail-overview-heading"><div><p className="detail-kicker">{itinerary.gameDate.replaceAll('-', '.')} · 원정 일정</p><h1 ref={headingRef} tabIndex={-1}>{itinerary.homeTeam} vs {itinerary.awayTeam}</h1><p>{itinerary.stadium} · {time(itinerary.gameStartTime)} 경기 시작</p></div><div className="detail-actions"><button className="button button-secondary" onClick={() => { setNotification(''); setEditing(true); window.scrollTo(0, 0); }}>이동 일정 수정</button><a className="button button-primary" href={`/itineraries/${itinerary.id}/course/edit`}>코스 수정</a></div></div>
            <dl className="trip-summary"><div><dt>대전 도착</dt><dd><time>{time(itinerary.arrivalAt)}</time><span className="trip-summary-date">{itinerary.arrivalAt.slice(5, 10).replace('-', '/')}</span><small>{arrivalPlace}</small></dd></div><div><dt>경기 시작</dt><dd><time>{time(itinerary.gameStartTime)}</time><span className="trip-summary-date">{itinerary.gameDate.slice(5, 10).replace('-', '/')}</span><small>방문 장소 {itinerary.places.length}곳</small></dd></div><div><dt>귀가 출발</dt><dd><time>{time(itinerary.departureAt)}</time><span className="trip-summary-date">{itinerary.departureAt.slice(5, 10).replace('-', '/')}</span><small>{departurePlace}</small></dd></div></dl>
            <div className="detail-summary-status"><span className="detail-status-badge">{statusLabel(itinerary.status)}</span>{itinerary.gameStartSlackMinutes != null && <span>{itinerary.gameStartSlackMinutes >= 0 ? `구장 도착 후 경기 시작까지 ${itinerary.gameStartSlackMinutes}분` : `경기 시작보다 ${Math.abs(itinerary.gameStartSlackMinutes)}분 늦게 도착할 수 있어요`}</span>}</div>
            {itinerary.warnings?.length > 0 && <ul className="detail-warning-list" aria-label="일정 경고">{itinerary.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>}
            {itinerary.returnTransportBoardable === false && <p className="detail-return-alert" role="status">예상 경기 종료 후 귀가편 탑승이 어려울 수 있어요. 귀가 시각을 확인해 주세요.</p>}
          </header>
          <div className={'detail-routine-workspace' + (mapOpen ? '' : ' is-map-collapsed')}>
            <section className="routine-sidebar" aria-label="하루 일정">
              <div className="routine-sidebar-heading"><h2>하루 일정</h2><span>{travelModeOf(itinerary.travelMode) === 'CAR' ? '자동차' : travelModeOf(itinerary.travelMode) === 'WALK' ? '도보' : '대중교통'} 이동</span></div>
              <ol className="routine-place-list detail-routine-list">
                <li className="detail-routine-boundary"><time className="timeline-time">{time(itinerary.arrivalAt)}</time><span className="detail-routine-place-info"><strong>{arrivalPlace} 도착</strong><small>{itinerary.arrivalTrain ? trainSummary(itinerary.arrivalTrain) : '직접 정한 도착 일정'}</small></span></li>
                {itinerary.places.map((place, index) => <li key={`${place.placeId}-${index}`}><p className="timeline-travel">이동 {place.travelFromPreviousMinutes == null ? '시간 미정' : `${place.travelFromPreviousMinutes}분`}</p><button className={'detail-routine-item' + (activePlaceKey === `place-${index}` ? ' is-active' : '')} aria-label={`${place.name} 지도에서 보기`} onClick={() => { setActivePlaceKey(`place-${index}`); setMapOpen(true); }}><time className="timeline-time">{time(place.arrivesAt)}</time><span className="detail-routine-place-info"><strong>{place.name}</strong><small>{place.stayDurationMinutes ?? 30}분 머무름 · {place.address || '주소 정보 없음'}</small></span><span className="detail-leg-time">지도</span></button></li>)}
                <li className="detail-routine-boundary is-stadium"><time className="timeline-time">{time(itinerary.stadiumArrivalAt)}</time><span className="detail-routine-place-info"><strong>{itinerary.stadium}</strong><small>{time(itinerary.gameStartTime)} 경기 시작{itinerary.expectedGameEndAt ? ` · ${time(itinerary.expectedGameEndAt)} 종료 예상` : ''}</small></span></li>
                <li className="detail-routine-boundary"><time className="timeline-time">{time(itinerary.departureAt)}</time><span className="detail-routine-place-info"><strong>{departurePlace}에서 귀가</strong><small>{itinerary.returnTrain ? trainSummary(itinerary.returnTrain) : `${dateTime(itinerary.departureAt)} · 직접 정한 귀가 일정`}</small>{itinerary.stadiumDepartureRecommendedAt && <small>경기장에서 {dateTime(itinerary.stadiumDepartureRecommendedAt)}까지 출발 권장</small>}</span></li>
              </ol>
              <p className="inline-note">경기 종료와 이동시간은 예상값이에요. 경기 진행과 교통 상황에 따라 달라질 수 있어요.</p>
            </section>
            <aside className="detail-map-column"><button className="map-toggle" aria-expanded={mapOpen} aria-controls="itinerary-map" onClick={() => setMapOpen((open) => !open)}>방문 장소 지도 <span>{mapOpen ? '접기 −' : '펼치기 +'}</span></button>{mapOpen && <div className="detail-map-pane" id="itinerary-map"><ItineraryMapPreview places={mapPins} activePlaceKey={activePlaceKey} onSelectPlace={setActivePlaceKey} /></div>}</aside>
          </div>
        </>
      )}
    </section>
  );
}
