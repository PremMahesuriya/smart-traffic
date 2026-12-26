import BarList from '../components/BarList';
import Loading from '../components/Loading';
import PageHeader from '../components/PageHeader';
import Problem from '../components/Problem';
import TimeChart from '../components/TimeChart';
import usePolling from '../hooks/usePolling';
import apiService from '../services/api';
import { DENSITIES, LANES, densityName, toPhases, toTimeline } from '../utils/traffic';

const loadAnalytics = async () => {
  const [current, overall, traffic, signals] = await Promise.all([
    apiService.getCurrentTraffic(),
    apiService.getTrafficAnalytics(),
    apiService.getTrafficHistory(2000),
    apiService.getSignalHistory(2000),
  ]);
  return { current, overall, traffic, timeline: toTimeline(traffic), phases: toPhases(signals) };
};

const roundTo = (value, digits) => Number(value.toFixed(digits));

function DensityShares({ traffic }) {
  return (
    <>
      <p className="legend">
        {DENSITIES.map((density, index) => (
          <span key={density}><i className={`swatch level-${index + 1}`} />{densityName(density)}</span>
        ))}
      </p>
      <ul className="bars">
        {LANES.map((lane) => {
          const logs = traffic.filter((log) => log.lane === lane);
          return (
            <li key={lane}>
              <span>Lane {lane}</span>
              <span className="shares">
                {DENSITIES.map((density, index) => {
                  const share = logs.length ? logs.filter((log) => log.density === density).length / logs.length : 0;
                  if (share === 0) return null;
                  const percent = `${Math.round(share * 100)}%`;
                  return (
                    <i
                      key={density}
                      className={`level-${index + 1}`}
                      style={{ flexGrow: share }}
                      title={`Lane ${lane}: ${densityName(density)} ${percent} of the time`}
                    >
                      {share >= 0.12 && percent}
                    </i>
                  );
                })}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default function Analytics() {
  const { data, error, refresh } = usePolling(loadAnalytics, 5000);

  if (!data) {
    return (
      <>
        <PageHeader title="Analytics" />
        {error ? <Problem error={error} onRetry={refresh} /> : <Loading />}
      </>
    );
  }

  const { current, overall, traffic, timeline, phases } = data;
  if (timeline.length === 0) {
    return (
      <>
        <PageHeader title="Analytics" reading={current} />
        <Problem error={error} onRetry={refresh} hasData />
        <p className="hint">Charts appear here once the AI pipeline has sent its first readings.</p>
      </>
    );
  }

  const highest = Math.max(...timeline.flatMap((row) => LANES.map((lane) => row[lane])));
  const averages = LANES.map((lane) => {
    const value = timeline.reduce((sum, row) => sum + row[lane], 0) / timeline.length;
    return { name: `Lane ${lane}`, value, label: roundTo(value, 1) };
  });
  const greenSeconds = LANES.map((lane) => {
    const value = phases
      .filter((phase) => phase.lane === lane && phase.state === 'GREEN')
      .reduce((sum, phase) => sum + phase.end - phase.start, 0);
    return { name: `Lane ${lane}`, value, label: `${Math.round(value)} s` };
  });

  return (
    <>
      <PageHeader title="Analytics" reading={current} />
      <Problem error={error} onRetry={refresh} hasData />

      <section>
        <h2>Vehicles per lane</h2>
        <p className="hint">Count over the latest run, by video time. All four charts use the same scale.</p>
        <div className="lane-charts">
          {LANES.map((lane) => (
            <div key={lane}>
              <h3>Lane {lane}</h3>
              <TimeChart data={timeline} dataKey={lane} name={`Lane ${lane}`} height={150} max={highest} syncId="lanes" />
            </div>
          ))}
        </div>
      </section>

      <div className="columns">
        <section>
          <h2>Average vehicles</h2>
          <p className="hint">Latest run.</p>
          <BarList items={averages} />
        </section>
        <section>
          <h2>Green time received</h2>
          <p className="hint">Latest run.</p>
          <BarList items={greenSeconds} />
        </section>
      </div>

      <section>
        <h2>How busy each lane was</h2>
        <p className="hint">Share of the latest run at each density.</p>
        <DensityShares traffic={traffic} />
      </section>

      <section>
        <h2>All recorded runs</h2>
        <dl className="facts">
          <div><dt>Busiest lane</dt><dd>{overall.busiestLane}</dd></div>
          <div><dt>Quietest lane</dt><dd>{overall.leastBusyLane}</dd></div>
          <div><dt>Average vehicles per lane</dt><dd>{roundTo(overall.averageVehiclesPerLane, 1)}</dd></div>
        </dl>
      </section>
    </>
  );
}
