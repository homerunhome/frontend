import { useEffect, useState } from 'react';
import { ItineraryDetail } from './ItineraryDetail';
import { getItinerary } from './api';
import type { Itinerary } from './api';
import { CourseEditPage } from '../../course-edit/CourseEditPage';

type Props = { itineraryId: number };

export function ItineraryDetailRoute({ itineraryId }: Props) {
  const [itinerary, setItinerary] = useState<Itinerary | null>(null);
  const [error, setError] = useState('');
  const [requestKey, setRequestKey] = useState(0);
  const [notice] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.has('created') ? '원정 일정이 저장됐어요.' : params.has('planUpdated') ? '변경한 이동 일정을 저장했어요.' : params.has('updated') ? '변경한 코스를 저장했어요.' : '';
  });

  useEffect(() => {
    if (notice) window.history.replaceState(null, '', `/itineraries/${itineraryId}`);
  }, [itineraryId, notice]);

  useEffect(() => {
    let active = true;
    setError('');
    getItinerary(itineraryId).then((result) => {
      if (!active) return;
      setItinerary(result);
      document.title = `${result.stadium} 원정 | 홈런홈`;
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : '일정을 불러오지 못했습니다.');
    });
    return () => { active = false; };
  }, [itineraryId, requestKey]);

  return (
    <div className="app-shell app-shell-detail">
      <header className="site-header">
        <a className="brand" href="/" aria-label="경기 일정으로 이동"><span className="brand-name">HOMERUN<span>HOME</span></span></a>
        <nav aria-label="주요 메뉴">
          <a className="nav-link" href="/">경기 일정</a>
          <a className="nav-link is-active" href="/?view=saved">내 원정 기록</a>
        </nav>
      </header>
      <main className="page-content">
        {error ? <div className="state-panel state-error" role="alert"><div><strong>일정을 불러오지 못했어요.</strong><p>{error}</p></div><button className="button button-secondary" onClick={() => setRequestKey((key) => key + 1)}>다시 시도</button></div>
          : itinerary ? <ItineraryDetail itinerary={itinerary} notice={notice} />
            : <div className="state-panel" role="status">저장된 일정을 불러오고 있어요.</div>}
      </main>
    </div>
  );
}

export function CourseEditorRoute({ itineraryId }: Props) {
  return <CourseEditPage itineraryId={itineraryId} />;
}
