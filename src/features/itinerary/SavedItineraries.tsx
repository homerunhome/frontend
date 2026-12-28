import type { ItinerarySummary } from './api';
import { stationNameForDisplay } from '../trains/stationName';

type Props = {
  itineraries: ItinerarySummary[];
  loading: boolean;
  error: string;
  onRefresh: () => void;
  onSelect: (itinerary: ItinerarySummary) => void;
  onBrowseGames: () => void;
};

function shortDate(value: string): string {
  const parts = value.split('-');
  return parts.length === 3 ? parts[1] + '월 ' + parts[2] + '일' : value;
}

export function SavedItineraries({ itineraries, loading, error, onRefresh, onSelect, onBrowseGames }: Props) {
  return (
    <section className="saved-page">
      <div className="section-heading">
        <div>
          <h1>내 원정 기록</h1>
          <p className="saved-page-note">모든 기기에서 함께 보는 원정 기록이에요. 저장과 수정 내용은 모든 접속자에게 공유돼요.</p>
        </div>
        <button className="button button-secondary" type="button" onClick={onRefresh} disabled={loading}>새로고침</button>
      </div>
      {!loading && error && <div className="state-panel state-error" role="alert"><div><strong>일정을 확인하지 못했어요.</strong><p>{error}</p></div><button className="button button-secondary" type="button" onClick={onRefresh}>다시 시도</button></div>}
      {loading && <div className="state-panel" role="status"><span className="spinner" /> 저장한 일정을 확인하고 있어요.</div>}
      {!loading && !error && itineraries.length === 0 && (
        <div className="state-panel"><div><strong>저장한 일정이 아직 없어요.</strong><p>경기 목록에서 첫 원정 계획을 만들어 보세요.</p></div><button className="button button-primary" type="button" onClick={onBrowseGames}>경기 고르기</button></div>
      )}
      {!loading && itineraries.length > 0 && (
        <div className="saved-list">{itineraries.map((item) => {
          const arrivalStation = item.arrivalStation?.trim();
          const arrivalPlace = arrivalStation ? stationNameForDisplay(arrivalStation) : item.arrivalPlace;
          return (
            <article className="saved-card" key={item.id}>
              <span className="saved-date"><strong>{shortDate(item.gameDate)}</strong><small>{item.gameStartTime.slice(0, 5)}</small></span>
              <button className="saved-card-main" type="button" onClick={() => onSelect(item)}>
                <span className="saved-info"><strong>{item.homeTeam} <small>VS</small> {item.awayTeam}</strong><span>{item.stadium}</span><small>{arrivalPlace} 도착 · {item.arrivalAt.split('T')[1]?.slice(0, 5)}</small></span>
                <span className="saved-open-indicator" aria-hidden="true">→</span>
              </button>
            </article>
          );
        })}</div>
      )}
    </section>
  );
}
