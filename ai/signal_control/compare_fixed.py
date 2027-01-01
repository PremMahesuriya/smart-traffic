"""Compare the adaptive controller with fixed-time signals in a simulated junction.

Both get exactly the same vehicle arrivals. The result is simulated, not measured on a road.

Usage (from the ai folder): python signal_control/compare_fixed.py
"""

import logging
import random
import sys
from collections import deque
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from statistics import mean, stdev

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from signal_control.config import YELLOW_DURATION
from signal_control.signal_controller import AdaptiveSignalController

LANES = ["A", "B", "C", "D"]
WARMUP_SEC = 600
MEASURED_SEC = 3600
SEEDS = range(20)

DEPARTURES_PER_SEC = 0.5  # 1800 vehicles per hour of green, a common planning value
STARTUP_LOSS_SEC = 2  # Drivers need a moment after the light turns green

FIXED_GREEN_SEC = 30  # The usual comparison: every lane gets the same green
OTHER_FIXED_SEC = [15, 20, 25, 40, 50, 60]  # Tried too, to find the best fixed plan

VEHICLES_PER_HOUR = {"light": 600, "medium": 1000, "heavy": 1300}
SPLITS = {"balanced": [0.25, 0.25, 0.25, 0.25], "uneven": [0.45, 0.25, 0.20, 0.10]}


class FixedSignals:
    """Gives every lane the same green in turn, whether or not vehicles are waiting."""

    def __init__(self, green_sec: int):
        self.green_sec = green_sec
        self.time = 0

    def green_lane(self, counts: dict[str, int]) -> str | None:
        phase = self.green_sec + YELLOW_DURATION
        position = self.time % (phase * len(LANES))
        self.time += 1
        return LANES[position // phase] if position % phase < self.green_sec else None


class AdaptiveSignals:
    """The project's own controller, called once per second."""

    def __init__(self):
        self.controller = AdaptiveSignalController(LANES)

    def green_lane(self, counts: dict[str, int]) -> str | None:
        self.controller.update(counts, 1.0)
        return self.controller.current_green_lane if self.controller.signal_state == "Green" else None


def make_arrivals(per_hour: int, split: list[float], seed: int) -> list[list[str]]:
    rng = random.Random(seed)
    rates = [per_hour * share / 3600 for share in split]
    return [
        [lane for lane, rate in zip(LANES, rates) if rng.random() < rate]
        for _ in range(WARMUP_SEC + MEASURED_SEC)
    ]


def average_wait(signals, arrivals: list[list[str]]) -> float:
    """Average seconds a vehicle spends in the queue, including those still waiting at the end."""
    queues = {lane: deque() for lane in LANES}
    waits = []
    last_green, green_for, credit = None, 0, 0.0

    for now, arriving in enumerate(arrivals):
        for lane in arriving:
            queues[lane].append(now)

        green = signals.green_lane({lane: len(queue) for lane, queue in queues.items()})
        green_for = green_for + 1 if green == last_green else 1
        if green != last_green:
            credit = 0.0
        last_green = green
        if green is None or green_for <= STARTUP_LOSS_SEC:
            continue

        credit = min(credit + DEPARTURES_PER_SEC, 1.0)
        if credit >= 1.0 and queues[green]:
            credit -= 1.0
            arrived = queues[green].popleft()
            if arrived >= WARMUP_SEC:
                waits.append(now - arrived)

    waits += [len(arrivals) - arrived for queue in queues.values() for arrived in queue if arrived >= WARMUP_SEC]
    return mean(waits)


def run_seed(job: tuple[int, list[float], int]) -> tuple[float, dict[int, float]]:
    logging.disable(logging.CRITICAL)
    arrivals = make_arrivals(*job)
    fixed = {green: average_wait(FixedSignals(green), arrivals) for green in [FIXED_GREEN_SEC, *OTHER_FIXED_SEC]}
    return average_wait(AdaptiveSignals(), arrivals), fixed


def main():
    print(f"Average wait per vehicle, {len(SEEDS)} simulated hours per row")
    print(f"{'traffic':<17}{'adaptive':>10}{f'fixed {FIXED_GREEN_SEC} s':>12}{'change':>9}{'best fixed':>18}{'change':>9}")
    with ProcessPoolExecutor(max_workers=4) as pool:
        for load, per_hour in VEHICLES_PER_HOUR.items():
            for name, split in SPLITS.items():
                results = list(pool.map(run_seed, [(per_hour, split, seed) for seed in SEEDS]))
                adaptive = mean(result[0] for result in results)
                fixed = {green: mean(result[1][green] for result in results) for green in results[0][1]}
                best = min(fixed, key=fixed.get)
                usual = fixed[FIXED_GREEN_SEC]
                spread = stdev(result[0] for result in results)
                print(
                    f"{load + ' ' + name:<17}{adaptive:>8.1f} s{usual:>10.1f} s{100 * (adaptive / usual - 1):>+8.0f}%"
                    f"{f'{fixed[best]:.1f} s ({best} s)':>18}{100 * (adaptive / fixed[best] - 1):>+8.0f}%"
                    f"   (adaptive spread {spread:.1f} s)"
                )


if __name__ == "__main__":
    main()
