// Optional simulated traffic for a public demo, switched on with DEMO_FEED=true.
// It runs only while somebody is looking at the dashboard and never while the AI pipeline is sending.
import SignalLog from '../models/SignalLog.js';
import TrafficLog from '../models/TrafficLog.js';
import { logger } from '../utils/logger.js';
import { DemoTraffic } from './demoTraffic.js';

const STEP_SEC = 2;
const HISTORY_SEC = 300; // Created at the start, so the charts are not empty
const KEEP_MS = 15 * 60 * 1000;
const VIEWER_GONE_MS = 30 * 1000;
const AI_QUIET_MS = 60 * 1000; // The feed returns this long after the last update from the AI pipeline
const DEMO_RUN = /^mock:demo-/;
const AI_RUN = /^(live:|mock:(?!demo-))/;

let lastView = 0;
let feed = null; // { junction, runId, timer } while running
let starting = null;

const aiIsSending = () =>
  TrafficLog.exists({ createdAt: { $gte: new Date(Date.now() - AI_QUIET_MS) }, runId: AI_RUN });

const removeDemoLogs = (filter = {}) =>
  Promise.all([TrafficLog, SignalLog].map((Model) => Model.deleteMany({ runId: DEMO_RUN, ...filter })));

const save = (records) =>
  Promise.all([
    TrafficLog.insertMany(records.flatMap(({ traffic }) => traffic)),
    SignalLog.insertMany(records.map(({ signal }) => signal)),
  ]);

const advance = ({ junction, runId }, createdAt) => {
  for (let second = 0; second < STEP_SEC; second += 1) junction.tick();
  return junction.records(runId, createdAt);
};

const stop = () => {
  clearTimeout(feed?.timer);
  feed = null;
};

const step = async () => {
  try {
    if (Date.now() - lastView > VIEWER_GONE_MS || (await aiIsSending())) return stop();
    await save([advance(feed, new Date())]);
    if (feed.junction.time % 60 === 0) {
      await removeDemoLogs({ createdAt: { $lt: new Date(Date.now() - KEEP_MS) } });
    }
    feed.timer = setTimeout(step, STEP_SEC * 1000);
  } catch (err) {
    logger.error(`Demo feed stopped: ${err.message}`);
    stop();
  }
};

const start = async () => {
  if (await aiIsSending()) return;
  const next = { junction: new DemoTraffic(), runId: `mock:demo-${Date.now()}` };
  const firstMoment = Date.now() - HISTORY_SEC * 1000;
  const history = [];
  for (let sec = STEP_SEC; sec <= HISTORY_SEC; sec += STEP_SEC) {
    history.push(advance(next, new Date(firstMoment + sec * 1000)));
  }
  await save(history);
  // Clean up afterwards, so the first visitor does not wait for it
  removeDemoLogs({ runId: { $regex: DEMO_RUN, $ne: next.runId } }).catch((err) =>
    logger.error(`Old demo records were not removed: ${err.message}`)
  );
  next.timer = setTimeout(step, STEP_SEC * 1000);
  feed = next;
};

// Middleware: a dashboard request starts the feed, or keeps it running
export const keepDemoRunning = async (req, res, next) => {
  if (process.env.DEMO_FEED !== 'true') return next();
  lastView = Date.now();
  if (!feed) {
    starting ??= start()
      .catch((err) => logger.error(`Demo feed could not start: ${err.message}`))
      .finally(() => {
        starting = null;
      });
    await starting;
  }
  next();
};
