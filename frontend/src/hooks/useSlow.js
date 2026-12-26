import { useEffect, useState } from 'react';

// True once `waiting` has lasted a few seconds. A free server that was asleep needs about a minute to start.
export default function useSlow(waiting, delayMs = 4000) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    setSlow(false);
    if (!waiting) return undefined;
    const timer = setTimeout(() => setSlow(true), delayMs);
    return () => clearTimeout(timer);
  }, [waiting, delayMs]);

  return slow;
}
