import { useEffect, useState } from 'react';
import { getItinerary } from './api';
import type { Itinerary } from './api';
import { stationNameForDisplay } from '../trains/stationName';

type Props = {
  ids: number[];
  onSelect: (itinerary: Itinerary) => void;
  onRemove: (id: number) => void;
  onBrowseGames: () => void;
};

function shortDate(value: string): string {
  const parts = value.split('-');
  return parts.length === 3 ? parts[1] + '월 ' + parts[2] + '일' : value;
}

export function SavedItineraries({ ids, onSelect, onRemove, onBrowseGames }: Props) {
  const [itineraries, setItineraries] = useState<Itinerary[]>([]);
  const [loading, setLoading] = useState(ids.length > 0);
  const [error, setError] = useState('');
  const [requestKey, setRequestKey] = useState(0);

  useEffect(() => {
    if (!ids.length) {
      setItineraries([]);
      setError('');
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    Promise.all(ids.map((id) => getItinerary(id).catch(() => null)))
      .then((result) => {
        if (!active) return;
        const loaded = result.filter((item): item is Itinerary => item !== null);
        setItineraries(loaded);
        setError(loaded.length < ids.length ? loaded.length === 0
          ? '저장한 일정을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
          : '일부 일정을 불러오지 못했어요. 다시 시도해 주세요.' : '');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [ids, requestKey]);

  return (
    <section className="saved-page">
      <div className="section-heading">
        <div>
          <h1>내 원정 기록</h1>
          <p className="saved-page-note">저장한 원정 일정을 확인하고 이어서 계획해 보세요.</p>
        </div>
      </div>
      {!loading && error && <div className="state-panel state-error" role="alert"><div><strong>일정을 확인하지 못했어요.</strong><p>{error}</p></div><button className="button button-secondary" type="button" onClick={() => setRequestKey((key) => key + 1)}>다시 시도</button></div>}
      {loading && <div className="state-panel" role="status"><span className="spinner" /> 저장한 일정을 확인하고 있어요.</div>}
      {!loading && !error && itineraries.length === 0 && (
        <div className="state-panel"><div><strong>저장한 일정이 아직 없어요.</strong><p>경기 목록에서 첫 원정 계획을 만들어 보세요.</p></div><button className="button button-primary" type="button" onClick={onBrowseGames}>경기 고르기</button></div>
      )}
      {!loading && itineraries.length > 0 && (
        <div className="saved-list">{itineraries.map((item) => {
          const arrivalStation = item.arrivalTrain?.arrivalStation.trim();
          const arrivalPlace = arrivalStation ? stationNameForDisplay(arrivalStation) : item.arrivalPlace;
          return (
            <article className="saved-card" key={item.id}>
              <span className="saved-date"><strong>{shortDate(item.gameDate)}</strong><small>{item.gameStartTime.slice(0, 5)}</small></span>
              <button className="saved-card-main" type="button" onClick={() => onSelect(item)}>
                <span className="saved-info"><strong>{item.homeTeam} <small>VS</small> {item.awayTeam}</strong><span>{item.stadium}</span><small>{arrivalPlace} 도착 · {item.arrivalAt.split('T')[1]?.slice(0, 5)}</small></span>
                <span className="saved-open-indicator" aria-hidden="true">→</span>
              </button>
              <div className="saved-card-actions">
                <button className="saved-card-remove" type="button" onClick={() => onRemove(item.id)} aria-label={`${item.homeTeam} 대 ${item.awayTeam} 일정을 목록에서 제거`} title="이 브라우저의 목록에서만 제거합니다.">
                  목록에서 제거
                </button>
              </div>
            </article>
          );
        })}</div>
      )}
      {!loading && itineraries.length > 0 && <p className="saved-page-note saved-removal-note">목록에서 제거해도 저장된 일정은 삭제되지 않아요.</p>}
    </section>
  );
}
