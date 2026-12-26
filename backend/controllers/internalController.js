import TrafficLog from '../models/TrafficLog.js';
import SignalLog from '../models/SignalLog.js';

const LANES = ['A', 'B', 'C', 'D'];
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

// POST /api/internal/updateTraffic
export const updateTraffic = async (req, res, next) => {
  try {
    const { runId, timestamp, laneCounts, densities, signal, metrics } = req.body || {};

    if (timestamp === undefined || timestamp === null) {
      return res.status(400).json({ error: 'Missing timestamp' });
    }
    if (!isObject(laneCounts)) {
      return res.status(400).json({ error: 'Missing laneCounts' });
    }

    const trafficLogs = LANES.map(
      (lane) =>
        new TrafficLog({
          runId,
          timestamp,
          lane,
          vehicleCount: laneCounts[lane] ?? 0,
          density: densities?.[lane] ?? 'Low',
          processingTime: metrics?.latency ?? 0,
        })
    );
    const signalLog =
      signal &&
      new SignalLog({
        runId,
        timestamp,
        activeLane: signal.activeLane ?? 'None',
        signalState: String(signal.signalState ?? 'RED').toUpperCase(),
        greenTime: signal.greenTime ?? 0,
        remainingTime: signal.remainingTime ?? 0,
      });

    // Check everything before saving anything, so a bad request never leaves half its data behind
    await Promise.all([...trafficLogs, signalLog].filter(Boolean).map((log) => log.validate()));

    await TrafficLog.insertMany(trafficLogs);
    if (signalLog) await signalLog.save();

    res.status(200).json({
      message: 'System state updated successfully',
      timestamp,
    });
  } catch (error) {
    next(error);
  }
};
