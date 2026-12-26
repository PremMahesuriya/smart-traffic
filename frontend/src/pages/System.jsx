import Loading from '../components/Loading';
import PageHeader from '../components/PageHeader';
import Problem from '../components/Problem';
import usePolling from '../hooks/usePolling';
import apiService from '../services/api';
import { formatAge, isLive, sourceNote } from '../utils/traffic';

const loadStatus = async () => {
  const health = await apiService.healthCheck();
  const traffic = health.database === 'connected' ? await apiService.getCurrentTraffic() : null;
  return { health, traffic };
};

function Check({ name, ok, state, children }) {
  return (
    <li>
      <span className={`check ${ok ? 'ok' : 'bad'}`} aria-hidden="true">{ok ? '✓' : '!'}</span>
      <div>
        <h2>{name}</h2>
        <p>{children}</p>
      </div>
      <strong>{state}</strong>
    </li>
  );
}

export default function System() {
  const { data, error, refresh } = usePolling(loadStatus, 3000);
  if (!data && !error) return <><PageHeader title="System" /><Loading /></>;

  const online = !error;
  const connected = online && data.health.database === 'connected';
  const traffic = connected ? data.traffic : null;
  const live = traffic !== null && isLive(traffic);
  const note = traffic && sourceNote(traffic.runId);
  const demo = live && traffic.runId.startsWith('mock:demo-');

  return (
    <>
      <PageHeader title="System" />
      <Problem error={error} onRetry={refresh} />
      <ul className="checks">
        <Check name="Backend" ok={online} state={online ? 'Running' : 'Not answering'}>
          {online ? 'Answers requests from this page.' : 'Start it with “npm start” in the backend folder.'}
        </Check>
        <Check name="MongoDB" ok={connected} state={connected ? 'Connected' : online ? 'Disconnected' : 'Unknown'}>
          {connected ? 'Traffic and signal records are being stored.' : 'Records can not be read or stored without it.'}
        </Check>
        <Check name="AI pipeline" ok={live} state={demo ? 'Demo' : live ? 'Sending' : traffic ? 'Not sending' : 'Unknown'}>
          {!traffic && 'Its state is known once MongoDB is connected.'}
          {demo && 'Not connected. The server is creating simulated traffic instead.'}
          {traffic && !demo && (traffic.ageSeconds === null
            ? 'No reading has been received yet. Start ai/main.py with a video.'
            : `Last reading ${formatAge(traffic.ageSeconds)} ago${note ? ` (${note.toLowerCase()})` : ''}.`)}
        </Check>
      </ul>
    </>
  );
}
