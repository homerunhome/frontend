import { useEffect, useRef } from 'react';

/** Guard both browser navigation and the editors' own cancel/back controls. */
export function useUnsavedChanges(dirty: boolean) {
  const leaving = useRef(false);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (leaving.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const confirmDiscard = () => !dirty || window.confirm('저장하지 않은 변경이 있어요. 변경을 버리고 나갈까요?');
  const allowLeave = () => { leaving.current = true; };
  const leave = (url: string) => {
    if (!confirmDiscard()) return;
    allowLeave();
    window.location.assign(url);
  };
  return { confirmDiscard, allowLeave, leave };
}
