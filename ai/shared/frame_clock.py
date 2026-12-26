"""Timekeeping for video frames."""

import time


def is_live_source(video_path: str) -> bool:
    """True for camera indexes ('0') and network streams (rtsp://, http://), False for video files."""
    return video_path.isdigit() or "://" in video_path


class FrameClock:
    """
    Tells how much time passed between frames.

    A video file advances by its own frame rate, however fast it is processed. A live camera
    keeps running while a frame is processed, so there the real elapsed time counts; otherwise
    signal phases would last longer than intended whenever processing is slower than the camera.
    """

    def __init__(self, live: bool, fps: float):
        self.live = live
        self.frame_duration = 1.0 / fps
        self.timestamp = 0.0
        self._last_tick = time.monotonic()

    def tick(self) -> tuple[float, float]:
        """Register the next frame. Returns (seconds since the start, seconds since the last frame)."""
        now = time.monotonic()
        elapsed = now - self._last_tick if self.live else self.frame_duration
        self._last_tick = now
        self.timestamp += elapsed
        return self.timestamp, elapsed
