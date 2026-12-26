import SignalLog from '../models/SignalLog.js';
import { NEWEST_FIRST, describeAge, historyLimit, latestRunFilter } from '../utils/latestRun.js';

// GET /api/signals/current
export const getCurrentSignal = async (req, res, next) => {
  try {
    const latest = await SignalLog.findOne().sort(NEWEST_FIRST);

    if (!latest) {
      return res.json({
        activeLane: 'None',
        signal: 'RED',
        greenTime: 0,
        remainingTime: 0,
        ...describeAge(null),
      });
    }

    res.json({
      activeLane: latest.activeLane,
      signal: latest.signalState,
      greenTime: latest.greenTime,
      remainingTime: Math.round(latest.remainingTime),
      ...describeAge(latest),
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/signals/history
export const getSignalHistory = async (req, res, next) => {
  try {
    const history = await SignalLog.find(await latestRunFilter(SignalLog))
      .sort(NEWEST_FIRST)
      .limit(historyLimit(req.query));
    res.json(history);
  } catch (error) {
    next(error);
  }
};
