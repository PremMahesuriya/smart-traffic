import Loading from '../components/Loading';
import PageHeader from '../components/PageHeader';
import Problem from '../components/Problem';
import SignalState from '../components/SignalState';
import usePolling from '../hooks/usePolling';
import apiService from '../services/api';
import { LANES, formatClock, toPhases } from '../utils/traffic';

const loadSignals = async () => {
  const [current, history] = await Promise.all([apiService.getCurrentSignal(), apiService.getSignalHistory(1000)]);
  return { current, phases: toPhases(history) };
};

function PhaseTimeline({ phases }) {
  const start = phases[0].start;
  const length = phases[phases.length - 1].end - start;
  const position = (seconds) => `${((seconds - start) / length) * 100}%`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((part) => start + part * length);

  return (
    <div className="timeline">
      {LANES.map((lane) => (
        <div className="timeline-row" key={lane}>
          <span className="timeline-lane">{lane}</span>
          <div className="timeline-track">
            {phases
              .filter((phase) => phase.lane === lane && phase.state !== 'RED' && phase.end > phase.start)
              .map((phase) => (
                <i
                  key={phase.start}
                  className={phase.state.toLowerCase()}
                  style={{ left: position(phase.start), width: `${((phase.end - phase.start) / length) * 100}%` }}
                  title={`Lane ${lane} ${phase.state.toLowerCase()}, ${formatClock(phase.start)} to ${formatClock(phase.end)}`}
                />
              ))}
          </div>
        </div>
      ))}
      <div className="timeline-row" aria-hidden="true">
        <span className="timeline-lane" />
        <div className="timeline-axis">
          {ticks.map((tick) => <span key={tick}>{formatClock(tick)}</span>)}
        </div>
      </div>
    </div>
  );
}

export default function Signals() {
  const { data, error, refresh } = usePolling(loadSignals, 2000);

  if (!data) {
    return (
      <>
        <PageHeader title="Signals" />
        {error ? <Problem error={error} onRetry={refresh} /> : <Loading />}
      </>
    );
  }

  const { current, phases } = data;
  const greens = phases.filter(({ state }) => state === 'GREEN').reverse();
  const hasTimeline = phases.length > 0 && phases[phases.length - 1].end > phases[0].start;

  return (
    <>
      <PageHeader title="Signals" reading={current} />
      <Problem error={error} onRetry={refresh} hasData />

      {hasTimeline && (
        <section>
          <h2>Which lane had green, and when</h2>
          <p className="legend">
            <SignalState state="GREEN" />
            <SignalState state="YELLOW" />
            <span>Red for the rest of the time</span>
          </p>
          <PhaseTimeline phases={phases} />
        </section>
      )}

      <section>
        <h2>Green phases</h2>
        {greens.length === 0 ? (
          <p className="hint">No lane has had green in this run yet.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>Lane</th><th className="number">Started at</th><th className="number">Green given</th></tr>
              </thead>
              <tbody>
                {greens.map(({ lane, start, greenTime }) => (
                  <tr key={start}>
                    <th scope="row">{lane}</th>
                    <td className="number">{formatClock(start)}</td>
                    <td className="number">{greenTime} s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
