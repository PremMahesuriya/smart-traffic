// Simulated junction for the demo feed. The signal rules follow ai/signal_control/signal_controller.py.
import { classifyDensity } from '../utils/density.js';

const LANES = ['A', 'B', 'C', 'D'];
const ARRIVALS_PER_SEC = { A: 0.12, B: 0.05, C: 0.08, D: 0.15 };
const DEPARTURES_PER_SEC = 0.6;
const MAX_QUEUE = 28;
const GREEN_SEC = { Low: 15, Medium: 25, High: 40, 'Very High': 60 };
const YELLOW_SEC = 3;
const MIN_GREEN_SEC = 15;
const MAX_RED_SEC = 120;

export class DemoTraffic {
  constructor() {
    this.time = 0;
    this.queue = { A: 9, B: 3, C: 6, D: 14 };
    this.waited = { A: 0, B: 0, C: 0, D: 0 };
    this.missed = { A: 0, B: 0, C: 0, D: 0 };
    this.startGreen('D');
  }

  // Longest green for `lane` that still lets every other lane be served in time
  maxGreen(lane) {
    const waits = LANES.filter((other) => other !== lane).map((other) => this.waited[other]);
    waits.sort((a, b) => b - a);
    return Math.min(
      ...waits.map((wait, position) => MAX_RED_SEC - wait - YELLOW_SEC - position * (MIN_GREEN_SEC + YELLOW_SEC))
    );
  }

  nextLane() {
    const waiting = LANES.filter((lane) => this.queue[lane] > 0);
    if (waiting.length === 0) return this.lane;
    const score = (lane) => this.queue[lane] * (1 + 0.5 * this.missed[lane]);
    const best = waiting.reduce((a, b) => (score(b) > score(a) ? b : a));
    const switchSec = best === this.lane ? 0 : YELLOW_SEC;
    if (this.maxGreen(best) - switchSec >= MIN_GREEN_SEC) return best;
    return waiting.reduce((a, b) => (this.waited[b] > this.waited[a] ? b : a));
  }

  startGreen(lane) {
    const wanted = GREEN_SEC[classifyDensity(this.queue[lane])];
    this.lane = lane;
    this.state = 'GREEN';
    this.greenTime = Math.max(MIN_GREEN_SEC, Math.floor(Math.min(wanted, this.maxGreen(lane))));
    this.remaining = this.greenTime;
    LANES.forEach((other) => {
      if (other !== lane && this.queue[other] > 0) this.missed[other] += 1;
    });
    this.missed[lane] = 0;
    this.waited[lane] = 0;
  }

  // Moves the junction forward by one second
  tick() {
    this.time += 1;
    LANES.forEach((lane, index) => {
      // Traffic rises and falls over a few minutes, at a different moment in each lane
      const rate = ARRIVALS_PER_SEC[lane] * (1 + 0.6 * Math.sin(this.time / 70 + index * 1.7));
      if (Math.random() < rate) this.queue[lane] = Math.min(this.queue[lane] + 1, MAX_QUEUE);

      const green = lane === this.lane && this.state === 'GREEN';
      if (green && this.queue[lane] > 0 && Math.random() < DEPARTURES_PER_SEC) this.queue[lane] -= 1;
      this.waited[lane] = green || this.queue[lane] === 0 ? 0 : this.waited[lane] + 1;
    });

    this.remaining -= 1;
    if (this.remaining > 0) return;
    if (this.state === 'YELLOW') {
      this.startGreen(this.pending);
      return;
    }
    const next = this.nextLane();
    if (next === this.lane) {
      this.startGreen(next);
    } else {
      this.pending = next;
      this.state = 'YELLOW';
      this.remaining = YELLOW_SEC;
    }
  }

  // The records the AI pipeline would have caused at this moment
  records(runId, createdAt) {
    const shared = { runId, timestamp: this.time, createdAt };
    return {
      traffic: LANES.map((lane) => ({
        ...shared,
        lane,
        vehicleCount: this.queue[lane],
        density: classifyDensity(this.queue[lane]),
      })),
      signal: {
        ...shared,
        activeLane: this.lane,
        signalState: this.state,
        greenTime: this.greenTime,
        remainingTime: this.remaining,
      },
    };
  }
}
