# Smart Traffic Management System

An end-to-end, real-time smart traffic signal controller and dashboard. The system tracks vehicle crossings, classifies lane density queues using YOLOv8 and ByteTrack, runs a starvation-preventative signal timing scheduler (Priority Ageing), logs metrics, and serves traffic stats via an Express REST API backend to a React Web Dashboard.

---

## 1. System Architecture

```mermaid
graph TD
  Video[Traffic Video Source] --> Pipeline[ai/main.py Orchestrator]
  Pipeline --> YOLO[YOLOv8 Detection]
  YOLO --> Tracker[ByteTrack ID Assignment]
  Tracker --> Lanes[Lane Segment Centroid Mapping]
  Lanes --> Signal[Adaptive Signal Score Calculation]
  Signal --> Telemetry[JSON State Packing & HW Profiling]
  Telemetry --> POST[POST updateTraffic API Call]
  POST --> Backend[Node/Express REST Server]
  Backend --> DB[(MongoDB Database)]
  DB --> GET[REST Endpoints]
  GET --> Dashboard[React Web Dashboard UI]
```

---

## 2. Folder Structure

```
Project Root/
├── ai/                      # AI Computer Vision Pipeline
│     ├── main.py            # Main Orchestrator and API poster
│     ├── vehicle_detection/ # YOLOv8 Tracker modules (Phase 2)
│     ├── lane_detection/    # Lane polygons segmentation (Phase 3)
│     ├── signal_control/    # Scheduling controller (Phase 4)
│     ├── Dockerfile         # Python service container config
│     └── requirements.txt   # Python packages checklist
├── backend/                 # Node.js Express REST API (Phase 5)
│     ├── server.js          # App entrypoint and listener
│     ├── controllers/       # Route handlers
│     ├── models/            # Mongoose MongoDB schemas
│     ├── routes/            # REST endpoint paths
│     ├── services/          # CSV seeder importer service
│     └── Dockerfile         # Backend container config
├── frontend/                # React Vite Dashboard UI (Phase 6)
│     ├── src/               # React pages, components, services, and styles
│     └── Dockerfile         # Production Nginx frontend builder
├── docs/                    # Requirements documents
├── output/                  # Stored benchmark logs and annotated videos (Git ignored)
├── docker-compose.yml       # Orchestrates MongoDB, API, Frontend, and AI services
├── run_pipeline.py          # Unified system diagnostics test script
├── LICENSE                  # MIT License details
└── CONTRIBUTING.md          # Open-source contributing guidelines
```

---

## 3. Technology Stack

- **AI/ML**: Python 3.10, PyTorch, Ultralytics YOLOv8, ByteTrack, OpenCV, psutil.
- **Backend API**: Node.js, Express.js, MongoDB, Mongoose, Axios.
- **Frontend UI**: React, Vite, React Router, Recharts, Custom CSS.
- **Deployment**: Docker, Docker Compose, Nginx.

---

## 4. API Reference Documentation

### Core Client Endpoints
- `GET /api/traffic/current`: Latest vehicles counts and densities per lane.
- `GET /api/traffic/history`: History of traffic logs.
- `GET /api/traffic/analytics`: Calculated busiest lane, average traffic, and total vehicles.
- `GET /api/signals/current`: Green light lane, active color state, and remaining countdown.
- `GET /api/signals/history`: Chronological transition log of light switches.
- `GET /api/health`: Express API connection status and MongoDB connectivity health check.

### Internal Write Endpoint
- `POST /api/internal/updateTraffic`: Direct JSON payload gateway for pipeline frame telemetry. Needs the `X-API-Key` header.

### Login
- `POST /api/auth/login`: Takes `email` and `password`, returns a token valid for 8 hours.

All traffic and signal endpoints need an `Authorization: Bearer <token>` header. Only `/api/health` is public.

---

## 5. How to Run Locally

### 1. Prerequisites
- Install **Node.js** (v18+) and **Python** (v3.10+).
- Ensure **MongoDB** is running locally at `mongodb://localhost:27017/`.

### 2. Configure Environment
Create `.env` inside the `backend/`, `frontend/` and `ai/` folders from their `.env.example` templates. In `backend/.env`, set `JWT_SECRET` and `AI_API_KEY` to long random values:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
`AI_API_KEY` must be the same in `backend/.env` and `ai/.env`. The backend does not start without both secrets.

Install the packages with `npm install` in `backend/` and `frontend/`, and `pip install -r ai/requirements.txt`. Then create your dashboard login:
```bash
cd backend
npm run create-user
```

### 3. Run Setup & Diagnostics
Verify that all packages and local network systems pass tests:
```bash
python run_pipeline.py
```

### 4. Startup Components
- **Backend Server**:
  ```bash
  cd backend
  node server.js
  ```
- **Frontend Dashboard**:
  ```bash
  cd frontend
  node node_modules/vite/bin/vite.js
  ```
- **AI Pipeline**:
  ```bash
  cd ai
  # Real traffic footage or a camera index
  python main.py --video path/to/traffic.mp4
  # Demo with a synthetic video (create them with vehicle_detection/generate_test_videos.py)
  python main.py --video ../datasets/day.mp4 --mock day
  ```
  `--mock` (`day`, `night`, `webcam` or `heavy`) shows **simulated** vehicles. Never use it with real footage.

---

## 6. Docker Deployment (Recommended)

To deploy the entire system (Database, REST Server, React Dashboard, and AI loop) with a single command:
```bash
docker compose up --build
```
This uses the secrets in `backend/.env` and `ai/.env` (section 5.2). Create a login for the Docker database once:
```bash
docker compose exec backend npm run create-user
```
The AI service replays the synthetic demo video with simulated vehicles.
- **React Dashboard UI** will be active at `http://localhost/` (Port 80).
- **Express Backend API** will be active at `http://localhost:5000/`.
