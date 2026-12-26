import DensityLevel from '../components/DensityLevel';
import Loading from '../components/Loading';
import PageHeader from '../components/PageHeader';
import Problem from '../components/Problem';
import RoadView from '../components/RoadView';
import SignalState from '../components/SignalState';
import TimeChart from '../components/TimeChart';
import usePolling from '../hooks/usePolling';
import apiService from '../services/api';
import { LANES, signalOf, toTimeline } from '../utils/traffic';

const loadJunction = async () => {
  const [traffic, signal, history] = await Promise.all([
    apiService.getCurrentTraffic(),
    apiService.getCurrentSignal(),
    apiService.getTrafficHistory(480),
  ]);
  return { traffic, signal, timeline: toTimeline(history) };
};

function CurrentPhase({ signal }) {
  if (signal.activeLane === 'None') {
    return (
      <section className="phase">
        <h2>All lanes are red</h2>
        <p>The next lane gets green as soon as a vehicle is waiting.</p>
      </section>
    );
  }
  const isGreen = signal.signal === 'GREEN';
  const progress = isGreen && signal.greenTime > 0 ? Math.min(signal.remainingTime / signal.greenTime, 1) : 0;
  return (
    <section className="phase">
      <h2>Lane {signal.activeLane} has {isGreen ? 'green' : 'yellow'}</h2>
      <p className="phase-time">
        <strong>{signal.remainingTime}</strong>
        {isGreen ? `of ${signal.greenTime} seconds left` : 'seconds until red'}
      </p>
      {isGreen && (
        <div className="phase-bar" aria-hidden="true"><i style={{ width: `${progress * 100}%` }} /></div>
      )}
    </section>
  );
}

export default function Junction() {
  const { data, error, refresh } = usePolling(loadJunction, 2000);

  if (!data) {
    return (
      <>
        <PageHeader title="Junction" />
        {error ? <Problem error={error} onRetry={refresh} /> : <Loading />}
      </>
    );
  }

  const { traffic, signal, timeline } = data;
  const lanes = LANES.map((lane) => ({ lane, ...traffic[`lane${lane}`], state: signalOf(lane, signal) }));
  const total = lanes.reduce((sum, { count }) => sum + count, 0);

  return (
    <>
      <PageHeader title="Junction" reading={traffic} />
      <Problem error={error} onRetry={refresh} hasData />

      <div className="junction">
        <figure>
          <RoadView lanes={lanes} />
          <figcaption>Vehicles are drawn in queue order, not at their exact positions.</figcaption>
        </figure>

        <div className="junction-side">
          <CurrentPhase signal={signal} />
          <table>
            <thead>
              <tr><th>Lane</th><th>Signal</th><th className="number">Vehicles</th><th>Density</th></tr>
            </thead>
            <tbody>
              {lanes.map(({ lane, count, density, state }) => (
                <tr key={lane}>
                  <th scope="row">{lane}</th>
                  <td><SignalState state={state} /></td>
                  <td className="number">{count}</td>
                  <td><DensityLevel density={density} /></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><th scope="row" colSpan="2">All lanes</th><td className="number">{total}</td><td /></tr>
            </tfoot>
          </table>
        </div>
      </div>

      {timeline.length > 1 && (
        <section>
          <h2>Vehicles on all lanes</h2>
          <p className="hint">Count over the current run, by video time.</p>
          <TimeChart data={timeline} dataKey="total" name="All lanes" />
        </section>
      )}
    </>
  );
}
