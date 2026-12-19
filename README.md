# Clear Air Window

**Spatial-Temporal Air Quality & Practice Scheduler** for campus and club cricket during winter smog.

Clear Air Window estimates air quality at cricket grounds using Inverse Distance Weighting (IDW) combined with exponential time-decay on sensor freshness, models a continuous 24-hour diurnal smog curve, and helps captains pick the cleanest practice window and ground.

---

## Architecture

```
clean-window/
├── backend/                 # AWS SAM (Python 3.12 + DynamoDB)
│   ├── template.yaml        # SAM template (HttpApi, Lambda functions, DynamoDB TTL cache)
│   └── src/
│       ├── api.py           # GET /grounds handler, diurnal interpolation & window scoring
│       ├── ingest.py        # Geocoding, Overpass ground discovery, Open-Meteo AQI & IDW scoring
│       └── requirements.txt # boto3, requests
├── frontend/                # React + TypeScript + Vite + Tailwind CSS
│   ├── .env                 # VITE_API_URL (default: http://127.0.0.1:3000)
│   └── src/
│       ├── App.tsx          # Dashboard, Recharts diurnal curve, ground cards & Leaflet map
│       ├── fallbackEngine.ts# Client-side simulation fallback when backend is offline
│       └── index.css        # Dashboard styling
└── .gitignore
```

---

## Key Features

- **Global City & Ground Search**: Instant offline-ready Jaipur campus dataset (`MNIT Main Cricket Ground`, `SMS Stadium Practice Nets`, `KL Sharma Memorial Ground`, `Vidyadhar Nagar Stadium`), plus dynamic discovery for any city or stadium using OpenStreetMap Nominatim, Overpass API, and Open-Meteo Air Quality API with 30-minute DynamoDB caching.
- **Custom Practice Pin**: Click anywhere on the interactive Leaflet / OpenStreetMap map to drop a custom pin and score it against nearby air-quality sensors.
- **Any-Minute Time Picker & Session Duration**: Pick any `HH:MM` start time via slider or native time input with `1 hr`, `2 hrs`, or `3 hrs` session lengths, a **Jump to best window** shortcut, and a 24-hour Recharts area chart highlighting the active practice band.
- **Spatial-Temporal Confidence Scoring**: Combines distance (`1 / (d + 0.5)^1.5`) and sensor freshness (`exp(-0.35 * age_hours)`), flagging stale sensors (`Low` confidence / 3+ hours old) and penalizing unreliable readings in rankings.
- **Simulate Stale Sensor Toggle**: Simulates a 4+ hour sensor blackout to demonstrate how confidence scores, warnings, and ground rankings dynamically adjust.
- **Graceful Local Simulation Fallback**: If the SAM backend is unreachable, the frontend switches from `LIVE API` to `LOCAL SIM` using [fallbackEngine.ts](file:///Users/krishnasharma/Desktop/clean-window/frontend/src/fallbackEngine.ts) so all UI controls remain interactive.

---

## Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- **Python 3.12**, **AWS SAM CLI**, and **Docker** (for running `sam local start-api`)

---

## Local Development

### 1. Start the Backend (AWS SAM)

Make sure Docker is running, then build and start the local API:

```bash
cd backend
sam build
sam local start-api
```

The API will be available at `http://127.0.0.1:3000/grounds`.

### 2. Start the Frontend (React + Vite)

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the Vite URL (typically `http://localhost:5173`) in your browser. When the SAM API is running, the header pill displays **LIVE API**.

### Production Build (Frontend)

```bash
cd frontend
npm run build
```

---

## API Contract

### `GET /grounds`

Query parameters:

| Parameter | Default | Description |
| --- | --- | --- |
| `city` | `Jaipur` | City or stadium search query |
| `time` | `14:00` | Practice start time in 24-hour `HH:MM` format |
| `duration` | `120` | Session duration in minutes (`15`–`720`) |
| `simulate_stale` | `false` | Simulate a 4h 15m stale sensor (`true` / `false`) |
| `lat`, `lon`, `label` | — | Optional custom coordinate pin to evaluate alongside discovered grounds |

Example:

```bash
curl "http://127.0.0.1:3000/grounds?city=Jaipur&time=16:30&duration=120&simulate_stale=false"
```

---

## Deployment

Update `frontend/.env` with your deployed API Gateway endpoint:

```env
VITE_API_URL=https://<api-id>.execute-api.<region>.amazonaws.com
```

Deploy the backend stack with SAM:

```bash
cd backend
sam build
sam deploy --guided
```
