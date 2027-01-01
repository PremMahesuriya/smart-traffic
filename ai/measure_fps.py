"""Measure how many video frames per second the whole pipeline processes on this computer.

Runs main.py's pipeline (detection, tracking, counting, signals and drawing) without a backend.

Usage (from the ai folder):
    python measure_fps.py                            # clip made from a photo that comes with Ultralytics
    python measure_fps.py --video path/to/traffic.mp4
"""

import argparse
import logging
import platform
import re
import tempfile
from pathlib import Path
from statistics import mean

import cv2
import torch
import ultralytics

from main import run_pipeline

UNUSED_BACKEND = "http://127.0.0.1:9"  # Nothing listens here, so no data reaches a real backend
RESULT = re.compile(r"Processed: (\d+) frames \| Avg FPS: ([\d.]+) \| Avg Latency: ([\d.]+)")


class ResultReader(logging.Handler):
    """Collects the "Avg FPS" line that main.py logs at the end of each run."""

    def __init__(self):
        super().__init__()
        self.results = []

    def emit(self, record):
        match = RESULT.search(record.getMessage())
        if match:
            self.results.append((int(match[1]), float(match[2]), float(match[3])))


def make_photo_clip(path: Path, width: int = 640, height: int = 360, frames: int = 150):
    """Pan slowly over a real street photo, so that there is something to detect and track."""
    photo = cv2.imread(str(Path(ultralytics.__file__).parent / "assets" / "bus.jpg"))
    crop_height = photo.shape[1] * height // width
    spare = photo.shape[0] - crop_height
    writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"mp4v"), 30, (width, height))
    for i in range(frames):
        top = int(spare * (0.3 + 0.2 * i / frames))
        writer.write(cv2.resize(photo[top:top + crop_height], (width, height)))
    writer.release()


def main():
    parser = argparse.ArgumentParser(description="Measure the speed of the whole pipeline")
    parser.add_argument("--video", help="Traffic video; without it, a clip made from a photo is used")
    parser.add_argument("--runs", type=int, default=3, help="Number of measured runs")
    args = parser.parse_args()

    reader = ResultReader()
    logging.getLogger("smart_traffic.main_pipeline").addHandler(reader)
    logging.getLogger().handlers.clear()
    logging.getLogger().addHandler(logging.NullHandler())

    with tempfile.TemporaryDirectory() as folder:
        video = args.video
        if not video:
            video = str(Path(folder) / "photo.mp4")
            make_photo_clip(Path(video))

        # The first run also loads and warms up the model, so it is not counted
        for _ in range(args.runs + 1):
            if not run_pipeline(video, backend_url=UNUSED_BACKEND):
                raise SystemExit(f"Could not process {video}")

    device = torch.cuda.get_device_name() if torch.cuda.is_available() else f"CPU ({platform.processor()})"
    print(f"Video: {args.video or 'photo clip, 640x360'} | Device: {device}")
    for number, (frames, fps, latency) in enumerate(reader.results[1:], start=1):
        print(f"Run {number}: {frames} frames | {fps:.1f} FPS | detection and tracking {latency:.1f} ms")
    print(f"Average: {mean(result[1] for result in reader.results[1:]):.1f} FPS")


if __name__ == "__main__":
    main()
