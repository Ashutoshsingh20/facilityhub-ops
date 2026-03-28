# FacilityHub Ops

Lightweight full-stack dashboard for facilities teams. It tracks assets, tickets, and energy logs with a JSON-backed Express API and a static animated UI.

## Quick start
```bash
npm install
npm start  # defaults to PORT=4000
# open http://localhost:4000
```

## API sketch
- `GET /api/health` – service heartbeat
- `GET/POST /api/assets` – list and create assets
- `GET/POST /api/tickets` – list and create tickets
- `POST /api/tickets/:id/close` – close a ticket
- `GET/POST /api/energy/logs` – list and record kWh
- `GET /api/dashboard` – summary counts

Data persists to `data/db.json`. UI lives in `public/` and talks to the API via fetch.
