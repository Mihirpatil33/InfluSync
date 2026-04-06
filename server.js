const http = require("http");
const url = require("url");

// ─── Graph Coloring + Backtracking Engine ────────────────────────────────────

function buildConflictGraph(influencers, brandConflicts) {
  const graph = {};
  influencers.forEach((inf) => {
    graph[inf.id] = new Set();
  });

  for (let i = 0; i < influencers.length; i++) {
    for (let j = i + 1; j < influencers.length; j++) {
      const a = influencers[i];
      const b = influencers[j];
      // Two influencers conflict if their brands are in conflict
      const inConflict = brandConflicts.some(
        ([x, y]) =>
          (x === a.brand && y === b.brand) || (y === a.brand && x === b.brand)
      );
      if (inConflict) {
        graph[a.id].add(b.id);
        graph[b.id].add(a.id);
      }
    }
  }
  return graph;
}

function isSafe(influencer, slot, assignment, graph, influencers) {
  const neighbors = graph[influencer.id];
  for (const neighborId of neighbors) {
    if (assignment[neighborId] === slot) return false;
  }
  return true;
}

// Availability check: slot must be in influencer's available slots (if specified)
function isAvailable(influencer, slot) {
  if (!influencer.availability || influencer.availability.length === 0)
    return true;
  return influencer.availability.includes(slot);
}

// Backtracking with engagement optimization (prefer high-engagement slots for top influencers)
function backtrack(
  index,
  influencers,
  slots,
  assignment,
  graph,
  steps,
  engagementOrder
) {
  if (index === influencers.length) return true;

  const influencer = influencers[index];
  // Order slots: preferred (higher engagement) first for this influencer
  const orderedSlots = [...slots].sort((a, b) => {
    const aScore = a.engagementScore || 1;
    const bScore = b.engagementScore || 1;
    return bScore - aScore;
  });

  for (const slot of orderedSlots) {
    const slotLabel = slot.label;
    const available = isAvailable(influencer, slotLabel);
    const safe = isSafe(influencer, slotLabel, assignment, graph, influencers);

    steps.push({
      influencer: influencer.name,
      slot: slotLabel,
      action: !available ? "SKIP_UNAVAILABLE" : !safe ? "CONFLICT" : "ASSIGN",
      brand: influencer.brand,
    });

    if (available && safe) {
      assignment[influencer.id] = slotLabel;
      if (
        backtrack(
          index + 1,
          influencers,
          slots,
          assignment,
          graph,
          steps,
          engagementOrder
        )
      ) {
        return true;
      }
      steps.push({
        influencer: influencer.name,
        slot: slotLabel,
        action: "BACKTRACK",
        brand: influencer.brand,
      });
      delete assignment[influencer.id];
    }
  }
  return false;
}

function generateSchedule(influencers, brandConflicts, slots) {
  // Sort influencers by followers desc (high-profile first)
  const sorted = [...influencers].sort(
    (a, b) => (b.followers || 0) - (a.followers || 0)
  );

  const graph = buildConflictGraph(sorted, brandConflicts);
  const assignment = {};
  const steps = [];

  const success = backtrack(
    0,
    sorted,
    slots,
    assignment,
    graph,
    steps,
    sorted
  );

  // Build result grouped by slot
  const schedule = {};
  slots.forEach((s) => (schedule[s.label] = []));

  if (success) {
    sorted.forEach((inf) => {
      const slot = assignment[inf.id];
      if (slot && schedule[slot] !== undefined) {
        schedule[slot].push({
          id: inf.id,
          name: inf.name,
          brand: inf.brand,
          followers: inf.followers,
        });
      }
    });
  }

  // Build edges for graph visualization
  const edges = [];
  sorted.forEach((a) => {
    graph[a.id].forEach((bId) => {
      if (a.id < bId) {
        edges.push([a.id, bId]);
      }
    });
  });

  return { success, schedule, steps, assignment, edges, graph: sorted.map(i => ({ ...i, conflicts: [...graph[i.id]] })) };
}

// ─── HTTP Server ──────────────────────────────────────────────────────────────

const PORT = 3001;

function setCORS(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function sendJSON(res, data, status = 200) {
  setCORS(res);
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

const server = http.createServer((req, res) => {
  setCORS(res);
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsed = url.parse(req.url, true);

  if (req.method === "POST" && parsed.pathname === "/api/schedule") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        const { influencers, brandConflicts, slots } = JSON.parse(body);
        if (!influencers || !brandConflicts || !slots) {
          return sendJSON(res, { error: "Missing required fields" }, 400);
        }
        const result = generateSchedule(influencers, brandConflicts, slots);
        sendJSON(res, result);
      } catch (e) {
        sendJSON(res, { error: "Invalid JSON: " + e.message }, 400);
      }
    });
    return;
  }

  if (req.method === "GET" && parsed.pathname === "/api/health") {
    return sendJSON(res, { status: "ok", message: "Scheduler API running" });
  }

  sendJSON(res, { error: "Not found" }, 404);
});

server.listen(PORT, () => {
  console.log(`\n🚀 Scheduler API running on http://localhost:${PORT}`);
  console.log(`   POST /api/schedule  → generate conflict-free schedule`);
  console.log(`   GET  /api/health    → health check\n`);
});
