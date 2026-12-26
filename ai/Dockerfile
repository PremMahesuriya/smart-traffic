FROM python:3.12-slim

# System libraries needed by OpenCV
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

# The code expects datasets/ and output/ next to the ai/ folder
WORKDIR /app/ai

# CPU-only PyTorch avoids downloading several GB of GPU libraries
RUN pip install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cpu

# Install dependencies first for better caching
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy source code files
COPY . .

# Create the synthetic demo videos and fetch the YOLO weights, so the container runs on its own
RUN python vehicle_detection/generate_test_videos.py \
    && python -c "from ultralytics import YOLO; YOLO('yolov8n.pt')"

# Demo run on a synthetic video (simulated vehicles). For real footage, mount it and drop --mock.
CMD ["python", "main.py", "--video", "../datasets/day.mp4", "--mock", "day"]
