# Smart Traffic Management System

Counts the vehicles waiting in each lane of a road from video, and gives the green light to the lane that needs it most. A web dashboard shows the lanes, the signals and the traffic history.

![Junction page: four lanes with queued vehicles, a signal above each lane, and the remaining green time](docs/images/junction.png)

<sub>Screenshots show the included demo data.</sub>

**Live demo:** <https://smart-traffic-hazel.vercel.app> (create an operator account to open the dashboard)

> [!NOTE]
> The live demo shows **simulated traffic** unless the AI pipeline is running and sending data. The dashboard then says "Simulated vehicles". Real detection needs a video or camera and runs on a separate computer.

**Contents:** [Features](#features) · [Architecture](#architecture) · [Signal control](#signal-control) · [Measured results](#measured-results) · [Getting started](#getting-started) · [Docker](#docker) · [Deployment](#deployment) · [API](#api) · [Project structure](#project-structure) · [Limitations](#limitations)

## Features

- **Vehicle detection:** YOLOv8 finds cars, motorcycles, buses and trucks, and ByteTrack follows each one from frame to frame.
- **Adaptive signals:** green time depends on how full a lane is, and no waiting lane is held at red for more than two minutes.
- **Live dashboard:** current queues and signals, a timeline of green phases, and charts for each lane.
- **Clear data origin:** the dashboard marks simulated, demo and imported data, and says when readings are no longer live.
- **Protected access:** operators register and log in, and the AI pipeline uses its own API key.

| Signals | Analytics |
|---|---|
| ![Signals page: timeline of green and yellow phases for each lane](docs/images/signals.png) | ![Analytics page: vehicle counts over time for each lane](docs/images/analytics.png) |

## Architecture

The system has three parts that run separately: a Python pipeline that analyses video, a REST API that stores the results, and a React dashboard that displays them.

```mermaid
flowchart TB
    video["Traffic video or camera"]

    subgraph ai["AI pipeline (Python)"]
        direction LR
        detect["Detect<br/>YOLOv8"] --> track["Track<br/>ByteTrack"] --> count["Count<br/>per lane"] --> decide["Choose lane<br/>and green time"] --> send["Send<br/>updates"]
    end

    subgraph api["REST API (Node.js, Express)"]
        direction LR
        key["Check<br/>API key"] --> store["Validate<br/>and store"]
        login["Check<br/>login"] --> read["Current state,<br/>history, analytics"]
    end

    db[("MongoDB")]
    dashboard["Dashboard (React)<br/>in the operator's browser"]

    video --> ai
    ai -- "POST /api/internal/updateTraffic" --> api
    api <--> db
    api <-- "GET /api/traffic and /api/signals" --> dashboard
```

### How one update travels

```mermaid
sequenceDiagram
    participant AI as AI pipeline
    participant API as REST API
    participant DB as MongoDB
    participant UI as Dashboard

    loop Every video frame
        AI->>AI: Detect, track, count, update signal
    end
    loop Every 15 frames
        AI->>API: Lane counts and signal state (API key)
        API->>API: Validate all values
        API->>DB: Save 4 traffic logs and 1 signal log
        API-->>AI: 200 OK
    end
    loop Every 2 seconds
        UI->>API: Request current state (login token)
        API->>DB: Read the latest run
        DB-->>API: Records
        API-->>UI: Counts, signals and data age
    end
```

If the backend is slow or offline, the pipeline keeps processing video. Up to 20 updates wait in memory, and the oldest are dropped first.

### Technology

| Part | Built with |
|---|---|
| AI pipeline | Python, Ultralytics YOLOv8, ByteTrack, OpenCV |
| REST API | Node.js, Express, Mongoose, JSON Web Tokens |
| Database | MongoDB |
| Dashboard | React, Vite, React Router, Recharts |
| Deployment | Docker Compose, Nginx |

### Stored data

| Collection | One record holds |
|---|---|
| `trafficlogs` | Vehicle count and density of one lane at one moment |
| `signallogs` | Active lane, colour, green time and remaining time at one moment |
| `users` | Name, email, hashed password and role (stored, not checked yet) |

Traffic and signal records carry a `runId`. Video time restarts at zero for every video, so the `runId` keeps separate runs apart.

## Signal control

```mermaid
stateDiagram-v2
    direction LR
    state "All lanes red" as Idle
    state "One lane green" as Green
    state "Yellow (3 s)" as Yellow

    [*] --> Idle
    Idle --> Green: vehicle waiting
    Green --> Yellow: time is up
    Yellow --> Green: next lane
    Yellow --> Idle: road empty
```

If the lane that is already green still has priority when its time is up, it stays green for another phase.

When a green phase ends, each lane with vehicles gets a score, and the highest score goes next:

```text
score = vehicles × (1 + 0.5 × green phases missed while waiting)
```

The number of vehicles sets the length of the green phase:

| Vehicles in lane | Density | Green time |
|---|---|---|
| 0 to 5 | Low | 15 s |
| 6 to 10 | Medium | 25 s |
| 11 to 20 | High | 40 s |
| More than 20 | Very high | 60 s |

A green phase is shortened, to no less than 15 seconds, when another lane would otherwise wait at red for more than 120 seconds. If that is not enough, the lane that has waited longest goes next. All values are in [`ai/signal_control/config.py`](ai/signal_control/config.py).

## Measured results

Both measurements can be repeated with the scripts in `ai/`.

### Waiting time

[`compare_fixed.py`](ai/signal_control/compare_fixed.py) sends the same simulated vehicles to this project's signal controller and to fixed signals that give every lane 30 seconds of green. Each row is the average of 20 simulated hours.

| Traffic, equal in all lanes | Adaptive | Fixed 30 s | Change | Best fixed time | Change |
|---|---|---|---|---|---|
| 600 vehicles per hour | 23.7 s | 45.6 s | −48% | 29.0 s (15 s green) | −18% |
| 1000 vehicles per hour | 34.5 s | 49.9 s | −31% | 40.7 s (20 s green) | −15% |
| 1300 vehicles per hour | 57.0 s | 64.8 s | −12% | 64.8 s (30 s green) | −12% |

This is a simulation that assumes every vehicle is counted correctly, not a measurement on a road. The script also tests uneven traffic. The gains there are larger, but the fixed signals are not adjusted to the busier lanes, so that comparison is less fair.

### Speed

[`measure_fps.py`](ai/measure_fps.py) runs the whole pipeline with YOLOv8n. On a laptop CPU (Intel Core i5-12450H, no GPU) it processed **20.3 frames per second** on average, between 18.5 and 22.3 in three runs. The clip has 150 frames at 640x360 and is made from a street photo, so results on real traffic video can differ.

```bash
cd ai
python signal_control/compare_fixed.py
python measure_fps.py --video path/to/traffic.mp4
```

Counting accuracy has not been measured yet, because that needs real traffic video with vehicles counted by hand.

## Getting started

You need [Node.js](https://nodejs.org) 20.19+ or 22.12+, [Python](https://www.python.org) 3.10+ and a running [MongoDB](https://www.mongodb.com/try/download/community). Run every block from the project folder.

**1. Install the packages**

```bash
npm install --prefix backend
npm install --prefix frontend
pip install -r ai/requirements.txt
```

**2. Create the settings files**

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
cp ai/.env.example ai/.env
```

Run this command twice to generate two secrets:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Put the first in `backend/.env` as `JWT_SECRET`. Put the second in both `backend/.env` and `ai/.env` as `AI_API_KEY`. The backend does not start without them.

**3. Start the backend and the dashboard**, each in its own terminal

```bash
cd backend
npm start
```

```bash
cd frontend
npm run dev
```

Open <http://localhost:5173>, choose **Open dashboard** and create an operator account.

**4. Send traffic data**

```bash
cd ai
python main.py --video path/to/traffic.mp4
```

Use `--video 0` for a camera, `--show` for a preview window and `--save` to keep the annotated video.

### Trying it without a traffic video

Fill the dashboard with demo data:

```bash
cd backend
npm run seed
```

Or run the pipeline on a generated video with simulated vehicles:

```bash
cd ai
python vehicle_detection/generate_test_videos.py
python main.py --video ../datasets/day.mp4 --mock day
```

> [!WARNING]
> `--mock` replaces detection with simulated vehicles. Do not use it with real footage.

### Checking the setup

With the backend running, this checks the AI packages, the API and the database:

```bash
python run_pipeline.py
```

## Docker

Create `backend/.env` and `ai/.env` as in step 2 above, then start all parts together:

```bash
docker compose up --build
```

The dashboard is at <http://localhost>, where you can create an operator account, and the API at <http://localhost:5000>. The AI container plays a generated video with simulated vehicles.

## Deployment

The dashboard runs on Vercel, the API on Render and the database on MongoDB Atlas. The AI pipeline runs on the computer that has the video or camera.

| Where | Setting | Value |
|---|---|---|
| Vercel | Root directory | `frontend` |
| Vercel | `VITE_API_URL` | `https://<your-api>.onrender.com/api` |
| Render | Root directory | `backend` |
| Render | Build and start command | `npm ci` and `npm start` |
| Render | Health check path | leave empty, because `/api/health` returns `503` without a database |
| Render | `MONGODB_URI` | Atlas connection string |
| Render | `JWT_SECRET`, `AI_API_KEY` | Two different random values |
| Render | `CORS_ORIGINS` | Address of the dashboard, without a slash at the end |
| Render | `DEMO_FEED` | `true` shows simulated traffic while the AI pipeline is not sending |
| `ai/.env` | `BACKEND_URL`, `AI_API_KEY` | `https://<your-api>.onrender.com` and the same key as on Render |

Anyone who can open the dashboard can register as an operator.

A free Render service sleeps after 15 minutes without requests and needs about a minute to start. To keep it awake, let an uptime monitor request `/api/health` every 10 minutes, or use a paid instance.

## API

| Method and path | Purpose | Access |
|---|---|---|
| `GET /api/health` | State of the API and the database; `503` if the database is disconnected | Public |
| `POST /api/auth/login` | Takes `email` and `password`, returns a token valid for 8 hours | Public |
| `POST /api/auth/register` | Takes `name`, `email` and `password`, creates an operator and returns a token | Public |
| `GET /api/traffic/current` | Latest vehicle count and density of each lane | Login |
| `GET /api/traffic/history` | Traffic records of the latest run, newest first | Login |
| `GET /api/traffic/analytics` | Busiest lane, quietest lane and averages over all runs | Login |
| `GET /api/signals/current` | Active lane, colour and remaining time | Login |
| `GET /api/signals/history` | Signal records of the latest run, newest first | Login |
| `POST /api/internal/updateTraffic` | Receives updates from the AI pipeline | API key |

- **Login:** send the token as `Authorization: Bearer <token>`.
- **API key:** send it as `X-API-Key: <key>`.
- **History:** returns 100 records by default. Use `?limit=` for up to 2000.

## Project structure

```text
├── ai/
│   ├── main.py               Runs the whole pipeline
│   ├── measure_fps.py        Measures the speed of the pipeline
│   ├── vehicle_detection/    YOLOv8 detection and ByteTrack tracking
│   ├── lane_detection/       Assigns vehicles to lanes
│   ├── signal_control/       Chooses the green lane and its time
│   └── shared/               Video clock and background sender
├── backend/
│   ├── server.js             Starts the API
│   ├── routes/               API paths
│   ├── controllers/          Request handling
│   ├── middleware/           Login, API key and database checks
│   ├── models/               MongoDB collections
│   └── scripts/              Creates operator logins
├── frontend/src/
│   ├── pages/                Junction, Signals, Analytics, System
│   ├── components/           Road drawing, charts and layout
│   └── services/             API client and login session
├── docker-compose.yml        Starts all parts together
└── run_pipeline.py           Checks the setup
```

More detail: [backend](backend/README.md) · [frontend](frontend/README.md) · [database](database/README.md) · [signal control](ai/signal_control/README.md)

## Limitations

- The signals are calculated and displayed only. The system does not control real traffic lights.
- Lanes are fixed areas of the picture, so the camera must look along four roughly parallel lanes.
- Accident detection, traffic prediction and priority for emergency vehicles are not working features. Early code for them is in `ai/`, but nothing uses it.
- Every account has the same access. An `admin` role can be stored, but no part of the API checks it.

## Contributing and licence

See [CONTRIBUTING.md](CONTRIBUTING.md). Released under the [MIT License](LICENSE).

Smart Traffic Management System @premmahesuriya
