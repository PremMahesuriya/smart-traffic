import useSlow from '../hooks/useSlow';

export const STARTING = 'The server is starting. This can take about a minute.';

export default function Loading() {
  const slow = useSlow(true);
  return <p className="loading" role="status">{slow ? STARTING : 'Loading…'}</p>;
}
