# InfluSync — Influencer Post Scheduler

Conflict-free influencer scheduling using **Graph Coloring + Backtracking**.

## Project Structure

```
influencer-scheduler/
├── scheduler-backend/
│   ├── server.js        ← Node.js API (no dependencies!)
│   └── package.json
└── scheduler-frontend/
    └── index.html       ← Single-file frontend (open in browser)
```

## How to Run

### Backend (Node.js — no npm install needed)
```bash
cd scheduler-backend
node server.js
# API running at http://localhost:3001
```

### Frontend
Just open `scheduler-frontend/index.html` in your browser.

> **Note:** The frontend works standalone (client-side fallback) even without the backend running. When the backend IS running, it uses the server-side engine.

## API Endpoints

### `POST /api/schedule`
Generate a conflict-free posting schedule.

**Request body:**
```json
{
  "influencers": [
    { "id": "a", "name": "Aria", "brand": "Nike", "followers": 850000, "availability": [] }
  ],
  "brandConflicts": [["Nike", "Adidas"], ["Nike", "Puma"]],
  "slots": [
    { "label": "10 AM", "engagementScore": 7 },
    { "label": "2 PM",  "engagementScore": 9 },
    { "label": "6 PM",  "engagementScore": 10 }
  ]
}
```

**Response:**
```json
{
  "success": true,
  "schedule": {
    "10 AM": [{ "id": "a", "name": "Aria", "brand": "Nike", "followers": 850000 }],
    "2 PM":  [{ "id": "b", "name": "Ben",  "brand": "Adidas", "followers": 620000 }],
    "6 PM":  [{ "id": "d", "name": "Dev",  "brand": "Puma",   "followers": 210000 }]
  },
  "steps": [...],
  "assignment": { "a": "10 AM", "b": "2 PM", ... },
  "edges": [["a","b"], ...],
  "graph": [...]
}
```

### `GET /api/health`
Returns `{ "status": "ok" }`.

## Algorithm

1. **Graph Construction** — Influencers = nodes; brand conflict pairs = edges
2. **Backtracking (Graph Coloring)** — Assign a time slot (color) to each node such that no two adjacent nodes share a color
3. **Optimization** — Influencers sorted by followers (high-priority first); slots tried in descending engagement score order; availability constraints respected
