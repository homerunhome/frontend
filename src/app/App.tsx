import { useEffect, useState } from 'react';
import { GameSelection } from '../features/games/GameSelection';
import type { Game } from '../features/games/api';
import { CourseEditorRoute, ItineraryDetailRoute } from '../features/itinerary/CourseEditorRoute';
import { ItineraryPlanner } from '../features/itinerary/ItineraryPlanner';
import { SavedItineraries } from '../features/itinerary/SavedItineraries';
import { getItineraries } from '../features/itinerary/api';
import type { Itinerary, ItinerarySummary } from '../features/itinerary/api';

type Screen = 'games' | 'planner' | 'saved';

function MainApp() {
  const [screen, setScreen] = useState<Screen>(() => new URLSearchParams(window.location.search).get('view') === 'saved' ? 'saved' : 'games');
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const [itineraries, setItineraries] = useState<ItinerarySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [requestKey, setRequestKey] = useState(0);
  const savedGameDates = [...new Set(itineraries.map((item) => item.gameDate))];

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getItineraries()
      .then((result) => {
        if (!active) return;
        setItineraries(result);
      })
      .catch(() => { if (active) setError('원정 기록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'); })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [requestKey]);

  function handleSaved(result: Pick<Itinerary, 'id'>) {
    window.location.assign(`/itineraries/${result.id}?created=1`);
  }

  function handleSavedSelection(result: ItinerarySummary) {
    window.location.assign(`/itineraries/${result.id}`);
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="/" aria-label="홈런홈 경기 선택 화면">
          <span className="brand-name">HOMERUN<span>HOME</span></span>
        </a>
        <nav aria-label="주요 메뉴">
          <a className={screen !== 'saved' ? 'nav-link is-active' : 'nav-link'} aria-current={screen !== 'saved' ? 'page' : undefined} href="/">경기 일정</a>
          <a className={screen === 'saved' ? 'nav-link is-active' : 'nav-link'} aria-current={screen === 'saved' ? 'page' : undefined} href="/?view=saved">내 원정 기록</a>
        </nav>
      </header>
      <main className="page-content">
        {screen === 'games' && <GameSelection savedGameDates={savedGameDates} onSelect={(game) => { setSelectedGame(game); setScreen('planner'); window.scrollTo(0, 0); }} />}
        {screen === 'planner' && selectedGame && <ItineraryPlanner key={selectedGame.gameId} game={selectedGame} onCancel={() => setScreen('games')} onSaved={handleSaved} />}
        {screen === 'saved' && <SavedItineraries itineraries={itineraries} loading={loading} error={error} onRefresh={() => setRequestKey((key) => key + 1)} onSelect={handleSavedSelection} onBrowseGames={() => setScreen('games')} />}
      </main>
    </div>
  );
}

export default function App() {
  const editorMatch = window.location.pathname.match(/^\/itineraries\/(\d+)\/course\/edit\/?$/);
  if (editorMatch?.[1]) return <CourseEditorRoute itineraryId={Number(editorMatch[1])} />;
  const detailMatch = window.location.pathname.match(/^\/itineraries\/(\d+)\/?$/);
  if (detailMatch?.[1]) return <ItineraryDetailRoute itineraryId={Number(detailMatch[1])} />;
  return <MainApp />;
}
