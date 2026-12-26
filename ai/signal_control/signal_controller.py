"""Adaptive traffic signal controller state management and priority scheduling."""

import logging
from signal_control.config import (
    EMPTY_RESET_DURATION,
    MAX_RED_DURATION,
    MIN_GREEN_DURATION,
    SIGNAL_TIMINGS,
    STARVATION_FACTOR,
    YELLOW_DURATION
)
from signal_control.density import classify_density

logger = logging.getLogger(__name__)


class AdaptiveSignalController:
    """Manages traffic light scheduling and dynamically computes green light durations."""

    def __init__(self, lane_names: list[str]):
        """Initialize the signal controller."""
        self.lane_names = lane_names
        self.current_green_lane = None
        self.pending_green_lane = None
        self.signal_state = "Red"  # Can be 'Green', 'Yellow', 'Red'
        self.timer_countdown = 0.0
        self.assigned_green_time = 0  # Green duration given to the current lane

        # Seconds each lane has waited at red with vehicles, and seconds it has been empty
        self.red_wait_sec = {name: 0.0 for name in lane_names}
        self.empty_sec = {name: 0.0 for name in lane_names}

        # Starvation tracking: tracks number of cycles a non-empty lane has been skipped
        self.cycles_waiting = {name: 0 for name in lane_names}
        logger.info(f"AdaptiveSignalController initialized for lanes: {lane_names}")

    def decide_next_lane(self, lane_counts: dict[str, int]) -> str | None:
        """
        Starvation-aware priority scheduler. Selects the next lane to get green.

        - Skip completely empty lanes.
        - Higher density gets priority.
        - Prevents starvation by weighting counts with skipped cycle age.
        - Serves the longest-waiting lane first if the best lane's green phase
          would push another lane past MAX_RED_DURATION.
        """
        best_lane = None
        highest_score = -1.0

        for lane in self.lane_names:
            count = lane_counts.get(lane, 0)
            if count == 0:
                continue  # Skip completely empty lanes

            # Starvation priority calculation: Score = Count * (1 + Factor * CyclesWaiting)
            wait_cycles = self.cycles_waiting.get(lane, 0)
            score = count * (1.0 + STARVATION_FACTOR * wait_cycles)

            logger.info(
                f"Lane {lane} Scheduling Metrics -> Vehicles: {count} | "
                f"Wait Cycles: {wait_cycles} | Priority Score: {score:.2f}"
            )

            if score > highest_score:
                highest_score = score
                best_lane = lane

        if best_lane is not None:
            switch_time = 0 if best_lane == self.current_green_lane else YELLOW_DURATION
            if self._max_green_for(best_lane) - switch_time < MIN_GREEN_DURATION:
                occupied = [lane for lane in self.lane_names if lane_counts.get(lane, 0) > 0]
                best_lane = max(occupied, key=lambda lane: self.red_wait_sec[lane])
                logger.info(f"Red-time limit reached: Lane {best_lane} has waited longest and goes next.")

        return best_lane

    def _max_green_for(self, lane: str) -> float:
        """Longest green for `lane` that still lets every other lane be served within MAX_RED_DURATION."""
        waits = sorted((self.red_wait_sec[n] for n in self.lane_names if n != lane), reverse=True)
        limit = float("inf")
        for position, wait in enumerate(waits):
            # Lanes ahead in the queue each need at least a minimum green plus yellow
            queue_time = YELLOW_DURATION + position * (MIN_GREEN_DURATION + YELLOW_DURATION)
            limit = min(limit, MAX_RED_DURATION - wait - queue_time)
        return limit

    def _start_green(self, lane: str, lane_counts: dict[str, int]) -> int:
        """Give `lane` the green light and return the assigned duration in seconds."""
        wanted = self.get_green_duration(lane_counts.get(lane, 0))
        duration = max(MIN_GREEN_DURATION, int(min(wanted, self._max_green_for(lane))))

        self.current_green_lane = lane
        self.signal_state = "Green"
        self.timer_countdown = float(duration)
        self.assigned_green_time = duration
        self.red_wait_sec[lane] = 0.0
        self.cycles_waiting[lane] = 0
        # Increment waiting cycles for other non-empty lanes
        for other in self.lane_names:
            if other != lane and lane_counts.get(other, 0) > 0:
                self.cycles_waiting[other] += 1
        return duration

    def _update_waiting_times(self, lane_counts: dict[str, int], elapsed_time_sec: float):
        """Track how long each occupied lane has been held at red."""
        for lane in self.lane_names:
            if lane == self.current_green_lane and self.signal_state == "Green":
                self.red_wait_sec[lane] = 0.0
                self.empty_sec[lane] = 0.0
            elif lane_counts.get(lane, 0) > 0:
                self.red_wait_sec[lane] += elapsed_time_sec
                self.empty_sec[lane] = 0.0
            else:
                self.empty_sec[lane] += elapsed_time_sec
                if self.empty_sec[lane] >= EMPTY_RESET_DURATION:
                    self.red_wait_sec[lane] = 0.0

    def get_green_duration(self, vehicle_count: int) -> int:
        """Compute the dynamic green light time based on vehicle density."""
        density = classify_density(vehicle_count)
        duration = SIGNAL_TIMINGS.get(density, 15)
        return duration

    def update(self, lane_counts: dict[str, int], elapsed_time_sec: float) -> dict:
        """
        Update the signal state and countdown timer.

        Args:
            lane_counts: Dict mapping lane name to current vehicle count.
            elapsed_time_sec: Time in seconds that passed since last update.

        Returns:
            Dict containing the updated signal state summary.
        """
        self._update_waiting_times(lane_counts, elapsed_time_sec)

        # Decrement the active timer countdown
        if self.timer_countdown > 0:
            self.timer_countdown = max(0.0, self.timer_countdown - elapsed_time_sec)

        # Check if the active phase timer has expired
        if self.timer_countdown <= 0:
            if self.signal_state == "Green" or self.current_green_lane is None:
                # Active green phase ended or currently idle. Choose next lane.
                next_lane = self.decide_next_lane(lane_counts)

                if next_lane is None:
                    # All lanes are empty
                    if self.current_green_lane is not None:
                        # Transition current lane through yellow to idle
                        self.signal_state = "Yellow"
                        self.pending_green_lane = None
                        self.timer_countdown = float(YELLOW_DURATION)
                        logger.info(
                            f"Signal change: Lane {self.current_green_lane} Green ended. "
                            f"No traffic detected. Transitioning to Yellow for {YELLOW_DURATION}s."
                        )
                    else:
                        # Maintain idle state
                        self.current_green_lane = None
                        self.signal_state = "Red"
                        self.timer_countdown = 1.0  # Check again in 1s
                elif next_lane == self.current_green_lane:
                    # Keep same lane green (extend timer)
                    count = lane_counts.get(next_lane, 0)
                    duration = self._start_green(next_lane, lane_counts)
                    logger.info(
                        f"Signal update: Extending Green for Lane {next_lane} "
                        f"by {duration}s (Traffic density: {classify_density(count)})"
                    )
                else:
                    # Target lane is different. Transition current lane to yellow.
                    if self.current_green_lane is not None:
                        self.signal_state = "Yellow"
                        self.pending_green_lane = next_lane
                        self.timer_countdown = float(YELLOW_DURATION)
                        logger.info(
                            f"Signal change: Transitioning Lane {self.current_green_lane} "
                            f"to Yellow for {YELLOW_DURATION}s. Next up: Lane {next_lane}."
                        )
                    else:
                        # Immediate green (was idle)
                        count = lane_counts.get(next_lane, 0)
                        duration = self._start_green(next_lane, lane_counts)
                        logger.info(
                            f"Signal change: Immediate Green for Lane {next_lane} "
                            f"for {duration}s (Traffic density: {classify_density(count)})"
                        )

            elif self.signal_state == "Yellow":
                # Yellow transition ended. Activate pending lane green.
                if self.pending_green_lane is not None:
                    count = lane_counts.get(self.pending_green_lane, 0)
                    duration = self._start_green(self.pending_green_lane, lane_counts)
                    logger.info(
                        f"Signal change: Lane {self.current_green_lane} is now Green "
                        f"for {duration}s (Traffic density: {classify_density(count)})"
                    )
                    self.pending_green_lane = None
                else:
                    # Empty intersection idle transition completed
                    self.current_green_lane = None
                    self.signal_state = "Red"
                    self.timer_countdown = 1.0
                    self.assigned_green_time = 0

        return {
            "current_green_lane": self.current_green_lane,
            "signal_state": self.signal_state,
            "timer_countdown": self.timer_countdown,
            "pending_green_lane": self.pending_green_lane,
            "cycles_waiting": dict(self.cycles_waiting),
        }
