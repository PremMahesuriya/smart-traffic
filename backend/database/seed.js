// Adds demo data for trying out the dashboard: npm run seed
// Only earlier demo data is replaced. Real traffic logs are never touched.
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import SignalLog from '../models/SignalLog.js';
import TrafficLog from '../models/TrafficLog.js';
import { classifyDensity } from '../utils/density.js';

dotenv.config();

const RUN_ID = 'demo-seed';
const STEP_SEC = 5;
const STEPS = 60;
const YELLOW_SEC = 3;

// Average vehicles, size of the rise and fall, and where in that wave each lane starts
const LANES = {
  A: { base: 14, swing: 9, phase: 0 },
  B: { base: 5, swing: 4, phase: 2 },
  C: { base: 9, swing: 5, phase: 4 },
  D: { base: 17, swing: 8, phase: 1 },
};
const PHASES = [
  { lane: 'D', green: 40 },
  { lane: 'A', green: 40 },
  { lane: 'C', green: 25 },
  { lane: 'B', green: 15 },
];
const CYCLE_SEC = PHASES.reduce((sum, { green }) => sum + green + YELLOW_SEC, 0);

const vehicleCount = ({ base, swing, phase }, step) =>
  Math.max(0, Math.round(base + swing * Math.sin(step / 7 + phase)));

const signalAt = (timestamp) => {
  let elapsed = timestamp % CYCLE_SEC;
  for (const { lane, green } of PHASES) {
    if (elapsed < green) {
      return { activeLane: lane, signalState: 'GREEN', greenTime: green, remainingTime: green - elapsed };
    }
    elapsed -= green;
    if (elapsed < YELLOW_SEC) {
      return { activeLane: lane, signalState: 'YELLOW', greenTime: green, remainingTime: YELLOW_SEC - elapsed };
    }
    elapsed -= YELLOW_SEC;
  }
};

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/smart_traffic');

  const trafficLogs = [];
  const signalLogs = [];
  for (let step = 0; step < STEPS; step += 1) {
    const timestamp = step * STEP_SEC;
    for (const [lane, pattern] of Object.entries(LANES)) {
      const count = vehicleCount(pattern, step);
      trafficLogs.push({
        runId: RUN_ID,
        timestamp,
        lane,
        vehicleCount: count,
        density: classifyDensity(count),
        processingTime: 60,
      });
    }
    signalLogs.push({ runId: RUN_ID, timestamp, ...signalAt(timestamp) });
  }

  await Promise.all([TrafficLog.deleteMany({ runId: RUN_ID }), SignalLog.deleteMany({ runId: RUN_ID })]);
  await TrafficLog.insertMany(trafficLogs);
  await SignalLog.insertMany(signalLogs);
  console.log(`Added demo data: ${trafficLogs.length} traffic logs and ${signalLogs.length} signal logs.`);
}

seed()
  .catch((err) => {
    console.error(`Seeding failed: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
