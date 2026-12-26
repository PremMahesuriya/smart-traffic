import { useCallback, useEffect, useRef, useState } from 'react';

// Calls `load` now and then every `intervalMs`. The last good data stays available
// when a later request fails, so a short network problem does not blank the page.
export default function usePolling(load, intervalMs) {
  const [state, setState] = useState({ data: null, error: null });
  const loadRef = useRef(load);
  loadRef.current = load;
  const refreshRef = useRef(() => {});

  useEffect(() => {
    let active = true;
    let timer;

    const run = async () => {
      clearTimeout(timer);
      try {
        const data = await loadRef.current();
        if (active) setState({ data, error: null });
      } catch (err) {
        if (active) setState(({ data }) => ({ data, error: err }));
      }
      // Schedule after the answer, so slow requests never overlap
      if (active) timer = setTimeout(run, intervalMs);
    };

    refreshRef.current = run;
    run();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [intervalMs]);

  const refresh = useCallback(() => refreshRef.current(), []);
  return { ...state, refresh };
}
