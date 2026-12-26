# Smart Traffic Frontend Dashboard

A modern, responsive React-based admin control panel for the Smart Traffic Management System.

---

## 1. Project Structure

```
frontend/src/
├── main.jsx              # App bootstrapper
├── App.jsx               # Route map
├── pages/
│     ├── Portal.jsx      # Public start page (/)
│     ├── Login.jsx       # Operator login (/login)
│     ├── Junction.jsx    # Live road view, signals and counts (/dashboard)
│     ├── Signals.jsx     # Timeline and list of green phases (/signals)
│     ├── Analytics.jsx   # Charts of the latest run (/analytics)
│     ├── System.jsx      # Backend, MongoDB and AI pipeline status (/status)
│     └── NotFound.jsx
├── components/           # RoadView, charts, page header and other shared parts
├── hooks/usePolling.js   # Repeated loading that keeps the last good data
├── services/             # API client and login session
├── utils/                # Turning log records into timelines and phases
└── styles/global.css     # All styles; colours are defined at the top
```

Red, yellow and green are used only for signals and system state. Fonts are bundled, so the dashboard also works without internet access.

---

## 2. API Integration

Integrates with the Express REST API endpoints via the Axios library client ([services/api.js](file:///c:/Users/91942/OneDrive/Ta%CC%80i%20li%C3%AA%CC%A3u/Project-1/frontend/src/services/api.js)):
- `/api/health` $\rightarrow$ System page and start page
- `/api/traffic/current` $\rightarrow$ Live traffic metrics
- `/api/traffic/history` $\rightarrow$ Line chart history
- `/api/traffic/analytics` $\rightarrow$ General statistics and average counts
- `/api/signals/current` $\rightarrow$ Active signal lights and timers
- `/api/signals/history` $\rightarrow$ Signal transition tables

---

## 3. How to Run

1. **Install dependencies** (Axios is already added, Recharts is in package.json):
   ```bash
   npm install
   ```

2. **Execute development server**:
   Due to Windows Execution Policies, run via CMD wrapper:
   ```bash
   cmd /c npm run dev
   ```
   Or execute directly with Node:
   ```bash
   node node_modules/vite/bin/vite.js
   ```

3. **Port**: The app runs at `http://localhost:5173/`.
