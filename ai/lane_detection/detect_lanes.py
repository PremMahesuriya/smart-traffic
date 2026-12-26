"""Lane detection and per-lane vehicle counting orchestrator CLI."""

import argparse
import logging
import os
import sys
import time
from pathlib import Path

# Add the parent directory to Python path to allow absolute imports of shared components
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

# Safeguard console output for Unicode paths on Windows
if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

import cv2

from vehicle_detection.config import (
    CONF_THRESHOLD,
    IOU_THRESHOLD,
    DEFAULT_MODEL,
    TRACKER_TYPE,
    OUTPUT_DIR
)
from vehicle_detection.detector import VehicleDetector
from vehicle_detection.tracker import MOCK_MODES, VehicleTracker
from lane_detection.config import LANE_COLORS
from lane_detection.lane_detector import LaneDetector
from lane_detection.lane_manager import LaneManager

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)]
)
logger = logging.getLogger("smart_traffic.lane_detect")


def draw_lane_hud(frame, live_counts: dict[str, int], cumulative_counts: dict[str, int], fps: float, inference_ms: float):
    """Draw a professional HUD panel listing live & cumulative counts per lane."""
    h, w = frame.shape[:2]

    # Semi-transparent background overlay for the lane dashboard HUD (top right)
    hud_w = 260
    hud_h = 160
    overlay = frame.copy()
    cv2.rectangle(overlay, (w - 10 - hud_w, 10), (w - 10, 10 + hud_h), (30, 30, 30), -1)
    # Blend overlay (alpha = 0.75)
    cv2.addWeighted(overlay, 0.75, frame, 0.25, 0, frame)

    # Header
    cv2.putText(
        frame,
        "LANE MONITORING",
        (w - hud_w, 32),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.6,
        (255, 255, 255),
        2,
        cv2.LINE_AA
    )
    cv2.line(frame, (w - hud_w, 38), (w - 20, 38), (100, 100, 100), 1)

    y_offset = 58
    for name in ["A", "B", "C", "D"]:
        color = LANE_COLORS.get(name, (120, 120, 120))
        live = live_counts.get(name, 0)
        cum = cumulative_counts.get(name, 0)

        # Draw a small color badge next to the lane name
        cv2.rectangle(frame, (w - hud_w, y_offset - 10), (w - hud_w + 12, y_offset + 2), color, -1)
        cv2.rectangle(frame, (w - hud_w, y_offset - 10), (w - hud_w + 12, y_offset + 2), (255, 255, 255), 1)

        # Draw counts
        cv2.putText(
            frame,
            f"Lane {name}: Live {live} | Total {cum}",
            (w - hud_w + 22, y_offset),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.5,
            (255, 255, 255),
            1,
            cv2.LINE_AA
        )
        y_offset += 22

    # Draw stats bottom left
    perf_w = 180
    perf_h = 55
    overlay_perf = frame.copy()
    cv2.rectangle(overlay_perf, (10, h - 10 - perf_h), (10 + perf_w, h - 10), (30, 30, 30), -1)
    cv2.addWeighted(overlay_perf, 0.7, frame, 0.3, 0, frame)

    cv2.putText(
        frame,
        f"FPS: {fps:.1f}",
        (20, h - 42),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.5,
        (0, 255, 0),
        1,
        cv2.LINE_AA
    )
    cv2.putText(
        frame,
        f"Inference: {inference_ms:.1f} ms",
        (20, h - 22),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.5,
        (255, 255, 0),
        1,
        cv2.LINE_AA
    )


def draw_vehicle_tags_with_lanes(frame, tracks: list[dict]):
    """Draw bounding boxes and tag details containing Lane mappings and confidence scores."""
    from shared.constants import CLASS_DISPLAY, VEHICLE_CLASSES
    from vehicle_detection.utils import CLASS_COLORS

    for track in tracks:
        bbox = track["bbox"]
        track_id = track["id"]
        cls_id = track["cls"]
        conf = track["conf"]
        lane = track.get("lane", None)

        cls_name = VEHICLE_CLASSES.get(cls_id, "unknown")
        color = CLASS_COLORS.get(cls_name, CLASS_COLORS["unknown"])
        display_name = CLASS_DISPLAY.get(cls_name, cls_name.capitalize())

        x1, y1, x2, y2 = map(int, bbox)
        cv2.rectangle(frame, (x1, y1), (x2, y2), color, 2)

        # Draw vehicle label with assigned lane
        lane_label = f" | Lane {lane}" if lane else ""
        label = f"{display_name} #{track_id}{lane_label} [Conf: {conf:.2f}]"

        (label_w, label_h), baseline = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.4, 1)
        cv2.rectangle(frame, (x1, y1 - label_h - 10), (x1 + label_w + 10, y1), color, -1)
        cv2.putText(
            frame,
            label,
            (x1 + 5, y1 - 5),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.4,
            (255, 255, 255) if sum(color) < 400 else (0, 0, 0),
            1,
            cv2.LINE_AA
        )


def run_lane_pipeline(
    video_path: str,
    model_path: str = DEFAULT_MODEL,
    show: bool = False,
    save: bool = False,
    export_csv: bool = False,
    mock: str | None = None
):
    """Run the integrated tracking + lane counting pipeline."""
    logger.info("Initializing integrated Lane Counting pipeline...")

    video_source = video_path
    if video_path.isdigit():
        video_source = int(video_path)
        logger.info(f"Using camera stream index: {video_source}")
    else:
        logger.info(f"Using video file: {video_source}")

    # Load tracker and detector
    try:
        detector = VehicleDetector(model_path)
        tracker = VehicleTracker(detector, TRACKER_TYPE)
        # Simulated tracks, only when requested with --mock
        tracker.set_mock_mode(mock)
    except Exception as e:
        logger.critical(f"Detector/Tracker initialization failed: {e}")
        return None

    # Open video capture
    cap = cv2.VideoCapture(video_source)
    if not cap.isOpened():
        logger.error(f"Cannot open video source: {video_path}")
        return None

    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    fps_src = cap.get(cv2.CAP_PROP_FPS)
    if fps_src <= 0:
        fps_src = 30.0

    # Initialize Lane Components
    # Polygons are auto-defined for 640x360. If camera resolution differs, we adapt.
    lane_polygons = None
    if width != 640 or height != 360:
        # Scale default vertical subdivisions to match resolution dynamically
        w_step = width // 4
        lane_polygons = {
            "A": [(0, 0), (w_step, 0), (w_step, height), (0, height)],
            "B": [(w_step, 0), (w_step * 2, 0), (w_step * 2, height), (w_step, height)],
            "C": [(w_step * 2, 0), (w_step * 3, 0), (w_step * 3, height), (w_step * 2, height)],
            "D": [(w_step * 3, 0), (width, 0), (width, height), (w_step * 3, height)],
        }

    lane_detector = LaneDetector(lane_polygons)
    lane_manager = LaneManager(["A", "B", "C", "D"])

    # Setup Video Writer
    out_writer = None
    if save:
        video_name = "live_stream" if isinstance(video_source, int) else Path(video_path).stem
        out_video_path = OUTPUT_DIR / f"{video_name}_lanes_annotated.mp4"
        logger.info(f"Saving annotated video to: {out_video_path}")
        fourcc = cv2.VideoWriter_fourcc(*"mp4v")
        out_writer = cv2.VideoWriter(str(out_video_path), fourcc, fps_src, (width, height))

    frame_count = 0
    total_inf_time = 0.0
    start_time = time.time()

    prev_frame_time = time.time()
    fps_display = 0.0

    try:
        while cap.isOpened():
            ret, frame = cap.read()
            if not ret:
                break

            frame_count += 1
            timestamp_sec = frame_count / fps_src

            curr_frame_time = time.time()
            time_diff = curr_frame_time - prev_frame_time
            if time_diff > 0:
                fps_display = 1.0 / time_diff
            prev_frame_time = curr_frame_time

            # Tracking inference
            inf_start = time.time()
            tracks = tracker.track(
                frame,
                conf=CONF_THRESHOLD,
                iou=IOU_THRESHOLD
            )
            inf_end = time.time()
            inf_time_ms = (inf_end - inf_start) * 1000.0
            total_inf_time += inf_time_ms

            # Map tracking boxes to lanes and record metrics
            lane_manager.update(tracks, lane_detector, frame_count, timestamp_sec)

            # Visual overlays (lanes, tracks, HUD metrics)
            lane_detector.draw_lanes(frame)
            draw_vehicle_tags_with_lanes(frame, tracks)
            draw_lane_hud(
                frame,
                lane_manager.get_live_counts(),
                lane_manager.get_cumulative_counts(),
                fps_display,
                inf_time_ms
            )

            # Save annotated frame
            if out_writer:
                out_writer.write(frame)

            # Live preview screen
            if show:
                cv2.imshow("Smart Traffic Management - Phase 3 (Lanes)", frame)
                if cv2.waitKey(1) & 0xFF == ord("q"):
                    logger.info("Video preview stopped by user.")
                    break

    except KeyboardInterrupt:
        logger.warning("Pipeline interrupted by user.")
    except Exception as e:
        logger.error(f"Error executing frame loop: {e}")
    finally:
        cap.release()
        if out_writer:
            out_writer.release()
        if show:
            cv2.destroyAllWindows()

    total_time = time.time() - start_time
    avg_fps = frame_count / total_time if total_time > 0 else 0
    avg_inf = total_inf_time / frame_count if frame_count > 0 else 0

    # Output stats to console
    print("\n--- Final Per-Lane Counts ---")
    cum_counts = lane_manager.get_cumulative_counts()
    for name in ["A", "B", "C", "D"]:
        print(f"Lane {name}: {cum_counts.get(name, 0)}")

    print("\n--- Performance Metrics ---")
    print(f"Total Frames: {frame_count}")
    print(f"Total Execution Time: {total_time:.2f} s")
    print(f"Average FPS: {avg_fps:.1f}")
    print(f"Average Inference Latency: {avg_inf:.1f} ms")

    # Save to CSV
    if export_csv:
        video_name = "live_stream" if isinstance(video_source, int) else Path(video_path).stem
        csv_filename = OUTPUT_DIR / f"{video_name}_lane_counts.csv"
        lane_manager.export_to_csv(str(csv_filename))

    return {
        "avg_fps": avg_fps,
        "avg_inference_ms": avg_inf,
        "counts": cum_counts,
        "frame_count": frame_count
    }


def main():
    parser = argparse.ArgumentParser(description="Modular lane-based vehicle detection and tracking")
    parser.add_argument("--video", required=True, help="Path to video file or camera index (e.g. '0')")
    parser.add_argument("--model", default=DEFAULT_MODEL, help="Path to YOLO model weights")
    parser.add_argument("--show", action="store_true", help="Display live preview screen")
    parser.add_argument("--save", action="store_true", help="Save annotated output video")
    parser.add_argument("--export-csv", action="store_true", help="Export lane logs to CSV")
    parser.add_argument("--mock", choices=MOCK_MODES, default=None,
                        help="Simulate vehicle tracks (synthetic test videos only)")
    args = parser.parse_args()

    run_lane_pipeline(
        video_path=args.video,
        model_path=args.model,
        show=args.show,
        save=args.save,
        export_csv=args.export_csv,
        mock=args.mock
    )


if __name__ == "__main__":
    main()
