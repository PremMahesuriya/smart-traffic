export const LANES = ['A', 'B', 'C', 'D'];
export const DENSITIES = ['Low', 'Medium', 'High', 'Very High'];

// Older readings are shown as "last known", not as live
const LIVE_LIMIT_SECONDS = 10;
const originOf = (runId) => (runId || '').split(':')[0];
const STORED_ORIGINS = ['demo-seed', 'csv'];
export const isLive = ({ runId, ageSeconds }) =>
  ageSeconds !== null && ageSeconds <= LIVE_LIMIT_SECONDS && !STORED_ORIGINS.includes(originOf(runId));

const SOURCES = { mock: 'Simulated vehicles', 'demo-seed': 'Demo data', csv: 'Imported from CSV' };
// Names the origin of data that did not come from real detection, or null
export const sourceNote = (runId) => SOURCES[originOf(runId)] ?? null;

export const signalOf = (lane, signal) =>
  signal.activeLane === lane && signal.signal !== 'RED' ? signal.signal : 'RED';

export const signalName = (state) => ({ GREEN: 'Green', YELLOW: 'Yellow', RED: 'Red' })[state] ?? state;
export const densityName = (density) => (density === 'Very High' ? 'Very high' : density);

// 95 -> "1:35", a position in the video
export const formatClock = (seconds) => {
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

export const formatAge = (seconds) => {
  if (seconds < 60) return `${seconds} s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} h`;
  const days = Math.round(seconds / 86400);
  return `${days} ${days === 1 ? 'day' : 'days'}`;
};

// History records (one per lane and moment) -> one row per moment, oldest first
export const toTimeline = (logs) => {
  const rows = new Map();
  logs.forEach(({ timestamp, lane, vehicleCount }) => {
    if (typeof timestamp !== 'number') return;
    if (!rows.has(timestamp)) rows.set(timestamp, { time: timestamp, A: 0, B: 0, C: 0, D: 0 });
    rows.get(timestamp)[lane] = vehicleCount;
  });
  return [...rows.values()]
    .sort((a, b) => a.time - b.time)
    .map((row) => ({ ...row, total: LANES.reduce((sum, lane) => sum + row[lane], 0) }));
};

// Signal records are samples. Joins neighbouring samples with the same lane and colour into phases.
export const toPhases = (logs) => {
  const samples = logs
    .filter(({ timestamp }) => typeof timestamp === 'number')
    .sort((a, b) => a.timestamp - b.timestamp);
  const phases = [];
  samples.forEach(({ timestamp, activeLane, signalState, greenTime, remainingTime }) => {
    const current = phases[phases.length - 1];
    // The countdown jumping up means the same lane was given a new green phase
    const extended = current && remainingTime > current.remaining + 1;
    if (current) current.end = timestamp;
    if (current && current.lane === activeLane && current.state === signalState && !extended) {
      current.remaining = remainingTime;
    } else {
      phases.push({
        lane: activeLane,
        state: signalState,
        start: timestamp,
        end: timestamp,
        greenTime,
        remaining: remainingTime,
      });
    }
  });
  return phases;
};
