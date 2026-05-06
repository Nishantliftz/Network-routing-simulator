/**
 * script.js — Network Routing Simulator (Frontend Logic)
 * =======================================================
 * Handles:
 *  - API communication with Flask backend
 *  - Canvas-based graph rendering (nodes + edges)
 *  - Shortest-path highlighting
 *  - Step-by-step result display
 *  - Algorithm comparison panel
 */

"use strict";

// ─────────────────────────────────────────────────────────────────────
// State
// ─────────────────────────────────────────────────────────────────────
const state = {
  nodes: [],          // [{ id, x, y }]
  edges: [],          // [{ from, to, weight }]
  highlightPath: [],  // node ids in the result path
  dragging: null,     // currently dragged node id
  lastResult: null,   // last algorithm result
};

// ─────────────────────────────────────────────────────────────────────
// Canvas Setup
// ─────────────────────────────────────────────────────────────────────
const canvas  = document.getElementById("network-canvas");
const ctx     = canvas.getContext("2d");

function resizeCanvas() {
  const wrapper = canvas.parentElement;
  canvas.width  = wrapper.clientWidth;
  canvas.height = wrapper.clientHeight;
  drawGraph();
}

window.addEventListener("resize", resizeCanvas);
setTimeout(resizeCanvas, 200);   // wait for flex layout to settle

// ─────────────────────────────────────────────────────────────────────
// Node Positions — auto-layout in a circle
// ─────────────────────────────────────────────────────────────────────
function layoutNodes() {
  const cx = canvas.width  / 2;
  const cy = canvas.height / 2;
  const r  = Math.min(canvas.width, canvas.height) * 0.32;
  const n  = state.nodes.length;

  state.nodes.forEach((node, i) => {
    if (node.x === undefined) {   // only position new nodes
      const angle = (2 * Math.PI * i / n) - Math.PI / 2;
      node.x = cx + r * Math.cos(angle);
      node.y = cy + r * Math.sin(angle);
    }
  });
}

// ─────────────────────────────────────────────────────────────────────
// Draw Graph
// ─────────────────────────────────────────────────────────────────────
function drawGraph() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Background grid (subtle)
  drawGrid();

  // Build a quick lookup
  const nodeMap = {};
  state.nodes.forEach(n => { nodeMap[n.id] = n; });

  // Determine highlighted edges
  const highlightSet = new Set();
  for (let i = 0; i < state.highlightPath.length - 1; i++) {
    highlightSet.add(state.highlightPath[i] + "→" + state.highlightPath[i + 1]);
  }

  // ---- Draw Edges ----
  state.edges.forEach(edge => {
    const from = nodeMap[edge.from];
    const to   = nodeMap[edge.to];
    if (!from || !to) return;

    const highlighted = highlightSet.has(edge.from + "→" + edge.to);
    drawEdge(from, to, edge.weight, highlighted);
  });

  // ---- Draw Nodes ----
  state.nodes.forEach(node => {
    const inPath = state.highlightPath.includes(node.id);
    drawNode(node, inPath);
  });
}

function drawGrid() {
  const step = 40;
  ctx.strokeStyle = "rgba(255,255,255,0.03)";
  ctx.lineWidth = 1;
  for (let x = 0; x < canvas.width; x += step) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += step) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
  }
}

function drawEdge(from, to, weight, highlighted) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len === 0) return;

  const nodeR = 22;

  // Start/end points (offset from node center by radius)
  const sx = from.x + (dx / len) * nodeR;
  const sy = from.y + (dy / len) * nodeR;
  const ex = to.x   - (dx / len) * nodeR;
  const ey = to.y   - (dy / len) * nodeR;

  // Curve offset for parallel edges (slight bend)
  const midX = (sx + ex) / 2;
  const midY = (sy + ey) / 2;

  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);

  if (highlighted) {
    ctx.strokeStyle = "#f0c040";
    ctx.lineWidth   = 3;
    ctx.shadowColor = "#f0c040";
    ctx.shadowBlur  = 10;
  } else {
    ctx.strokeStyle = "#484f58";
    ctx.lineWidth   = 1.5;
    ctx.shadowBlur  = 0;
  }

  ctx.stroke();
  ctx.shadowBlur = 0;

  // Arrowhead
  drawArrow(ex, ey, dx / len, dy / len, highlighted);

  // Weight label
  const lx = midX - (dy / len) * 14;
  const ly = midY + (dx / len) * 14;

  ctx.font = "bold 11px JetBrains Mono, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Label background
  ctx.fillStyle = "rgba(13,17,23,0.85)";
  ctx.beginPath();
  ctx.roundRect(lx - 12, ly - 8, 24, 16, 4);
  ctx.fill();

  ctx.fillStyle = highlighted ? "#f0c040" : "#8b949e";
  ctx.fillText(weight, lx, ly);
}

function drawArrow(x, y, dx, dy, highlighted) {
  const len = 10;
  const angle = Math.PI / 6;

  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(
    x - len * (dx * Math.cos(angle) - dy * Math.sin(angle)),
    y - len * (dy * Math.cos(angle) + dx * Math.sin(angle))
  );
  ctx.moveTo(x, y);
  ctx.lineTo(
    x - len * (dx * Math.cos(angle) + dy * Math.sin(angle)),
    y - len * (dy * Math.cos(angle) - dx * Math.sin(angle))
  );
  ctx.strokeStyle = highlighted ? "#f0c040" : "#484f58";
  ctx.lineWidth = highlighted ? 2.5 : 1.5;
  ctx.stroke();
}

function drawNode(node, inPath) {
  const r = 22;

  // Glow for highlighted nodes
  if (inPath) {
    ctx.beginPath();
    ctx.arc(node.x, node.y, r + 6, 0, Math.PI * 2);
    const glow = ctx.createRadialGradient(node.x, node.y, r, node.x, node.y, r + 12);
    glow.addColorStop(0, "rgba(240,192,64,0.35)");
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.fill();
  }

  // Node circle
  ctx.beginPath();
  ctx.arc(node.x, node.y, r, 0, Math.PI * 2);

  if (inPath) {
    const grad = ctx.createRadialGradient(node.x, node.y - 6, 2, node.x, node.y, r);
    grad.addColorStop(0, "#ffe066");
    grad.addColorStop(1, "#d4a800");
    ctx.fillStyle = grad;
  } else {
    const grad = ctx.createRadialGradient(node.x, node.y - 6, 2, node.x, node.y, r);
    grad.addColorStop(0, "#3a8fd1");
    grad.addColorStop(1, "#1f4f78");
    ctx.fillStyle = grad;
  }

  ctx.fill();

  // Border
  ctx.strokeStyle = inPath ? "#f0c040" : "#58a6ff";
  ctx.lineWidth   = inPath ? 2.5 : 1.5;
  ctx.stroke();

  // Label
  ctx.font = "bold 13px Inter, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = inPath ? "#0d1117" : "#e6edf3";
  ctx.fillText(node.id, node.x, node.y);
}

// ─────────────────────────────────────────────────────────────────────
// Drag-to-move nodes
// ─────────────────────────────────────────────────────────────────────
canvas.addEventListener("mousedown", e => {
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;

  state.nodes.forEach(node => {
    const dist = Math.hypot(node.x - mx, node.y - my);
    if (dist <= 22) { state.dragging = node.id; }
  });
});

canvas.addEventListener("mousemove", e => {
  if (!state.dragging) return;
  const rect = canvas.getBoundingClientRect();
  const node = state.nodes.find(n => n.id === state.dragging);
  if (node) {
    node.x = e.clientX - rect.left;
    node.y = e.clientY - rect.top;
    drawGraph();
  }
});

canvas.addEventListener("mouseup",   () => { state.dragging = null; });
canvas.addEventListener("mouseleave", () => { state.dragging = null; });

// ─────────────────────────────────────────────────────────────────────
// API Helpers
// ─────────────────────────────────────────────────────────────────────
async function apiPost(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function apiGet(url) {
  const res = await fetch(url);
  return res.json();
}

// ─────────────────────────────────────────────────────────────────────
// Sync graph from backend
// ─────────────────────────────────────────────────────────────────────
async function syncGraph() {
  const data = await apiGet("/get_graph");

  // Merge nodes (preserve existing positions)
  const existingMap = {};
  state.nodes.forEach(n => { existingMap[n.id] = n; });

  state.nodes = data.nodes.map(id => existingMap[id] || { id });
  state.edges = data.edges.map(([from, to, weight]) => ({ from, to, weight }));

  layoutNodes();
  updateNodeTagList(data.nodes);
  updateDropdowns(data.nodes);
  drawGraph();
}

// ─────────────────────────────────────────────────────────────────────
// UI Helpers
// ─────────────────────────────────────────────────────────────────────
function updateNodeTagList(nodes) {
  const list = document.getElementById("node-tag-list");
  if (!nodes.length) {
    list.innerHTML = '<span class="empty-state">No nodes yet</span>';
    return;
  }
  list.innerHTML = nodes.map(n => `<span class="tag">${n}</span>`).join("");
}

function updateDropdowns(nodes) {
  const src = document.getElementById("select-source");
  const dst = document.getElementById("select-dest");
  const opts = nodes.map(n => `<option value="${n}">${n}</option>`).join("");
  src.innerHTML = opts;
  dst.innerHTML = opts;
}

function showToast(msg, type = "info") {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.className = `toast-${type} show`;
  setTimeout(() => { toast.classList.remove("show"); }, 3000);
}

// ─────────────────────────────────────────────────────────────────────
// Add Node
// ─────────────────────────────────────────────────────────────────────
document.getElementById("btn-add-node").addEventListener("click", async () => {
  const input = document.getElementById("input-node-name");
  const name  = input.value.trim().toUpperCase();
  if (!name) { showToast("Enter a node name.", "error"); return; }

  const data = await apiPost("/add_node", { name });
  if (data.error) { showToast(data.error, "error"); return; }

  input.value = "";
  showToast(`Node '${name}' added.`, "success");
  await syncGraph();
});

document.getElementById("input-node-name").addEventListener("keydown", e => {
  if (e.key === "Enter") document.getElementById("btn-add-node").click();
});

// ─────────────────────────────────────────────────────────────────────
// Add Edge
// ─────────────────────────────────────────────────────────────────────
document.getElementById("btn-add-edge").addEventListener("click", async () => {
  const src = document.getElementById("input-edge-src").value.trim().toUpperCase();
  const dst = document.getElementById("input-edge-dst").value.trim().toUpperCase();
  const w   = parseFloat(document.getElementById("input-edge-weight").value);

  if (!src || !dst) { showToast("Enter source and target nodes.", "error"); return; }
  if (isNaN(w))     { showToast("Enter a valid weight.", "error"); return; }

  const data = await apiPost("/add_edge", { source: src, target: dst, weight: w });
  if (data.error) { showToast(data.error, "error"); return; }

  document.getElementById("input-edge-src").value    = "";
  document.getElementById("input-edge-dst").value    = "";
  document.getElementById("input-edge-weight").value = "";
  showToast(`Edge ${src}→${dst} (${w}) added.`, "success");
  await syncGraph();
});

// ─────────────────────────────────────────────────────────────────────
// Load Sample Graph
// ─────────────────────────────────────────────────────────────────────
document.getElementById("btn-sample").addEventListener("click", async () => {
  // Clear local positions first
  state.nodes = [];
  const data = await apiPost("/load_sample", {});
  showToast(data.message, "success");
  await syncGraph();
});

// ─────────────────────────────────────────────────────────────────────
// Reset Graph
// ─────────────────────────────────────────────────────────────────────
document.getElementById("btn-reset").addEventListener("click", async () => {
  if (!confirm("Clear the entire graph?")) return;
  await apiPost("/reset_graph", {});
  state.nodes = [];
  state.edges = [];
  state.highlightPath = [];
  updateNodeTagList([]);
  updateDropdowns([]);
  clearResultPanels();
  drawGraph();
  showToast("Graph cleared.", "info");
});

// ─────────────────────────────────────────────────────────────────────
// Run Algorithm
// ─────────────────────────────────────────────────────────────────────
document.getElementById("btn-run").addEventListener("click", async () => {
  const algo = document.getElementById("select-algo").value;
  const src  = document.getElementById("select-source").value;
  const dst  = document.getElementById("select-dest").value;

  if (!src || !dst) { showToast("Select source and destination.", "error"); return; }

  const url  = algo === "bellman_ford" ? "/run_bellman_ford" : "/run_floyd_warshall";
  const data = await apiPost(url, { source: src, destination: dst });

  if (data.error) { showToast(data.error, "error"); return; }

  state.highlightPath = data.path || [];
  drawGraph();
  displayResult(algo, data);
  showToast(`${algoLabel(algo)} complete.`, "success");
});

// ─────────────────────────────────────────────────────────────────────
// Run Comparison
// ─────────────────────────────────────────────────────────────────────
document.getElementById("btn-compare").addEventListener("click", async () => {
  const src = document.getElementById("select-source").value;
  const dst = document.getElementById("select-dest").value;

  if (!src || !dst) { showToast("Select source and destination.", "error"); return; }

  const data = await apiPost("/run_comparison", { source: src, destination: dst });
  if (data.error) { showToast(data.error, "error"); return; }

  // Show BF path on canvas
  state.highlightPath = data.bellman_ford.path || [];
  drawGraph();
  displayComparison(data);
  switchTab("tab-compare");
  showToast("Comparison complete.", "success");
});

// ─────────────────────────────────────────────────────────────────────
// Display Result
// ─────────────────────────────────────────────────────────────────────
function algoLabel(algo) {
  return algo === "bellman_ford" ? "Bellman-Ford" : "Floyd-Warshall";
}

function displayResult(algo, data) {
  // ---- Path panel ----
  const pathDiv = document.getElementById("result-path-display");
  if (data.path && data.path.length > 0) {
    pathDiv.innerHTML = data.path.map((n, i) =>
      i < data.path.length - 1
        ? `<span class="path-node">${n}</span><span class="path-arrow">→</span>`
        : `<span class="path-node">${n}</span>`
    ).join("");
  } else {
    pathDiv.innerHTML = `<span class="alert-badge alert-error">⚠ No path found</span>`;
  }

  // ---- Cost ----
  document.getElementById("result-cost").textContent =
    data.cost !== null && data.cost !== undefined ? data.cost : "—";
  document.getElementById("result-algo-label").textContent = algoLabel(algo);
  document.getElementById("result-time").textContent = `${data.time_ms} ms`;

  // ---- Negative cycle ----
  const ncDiv = document.getElementById("result-nc-status");
  if (data.has_negative_cycle) {
    ncDiv.innerHTML = `<span class="alert-badge alert-error">⚠ Negative cycle detected</span>`;
  } else {
    ncDiv.innerHTML = `<span class="alert-badge alert-success">✔ No negative cycle</span>`;
  }

  // ---- Steps log ----
  renderSteps(data.steps || []);

  switchTab("tab-result");
}

function renderSteps(steps) {
  const log = document.getElementById("steps-log");
  log.innerHTML = steps.map(s => {
    let cls = "";
    if (s.startsWith("Initialise") || s.startsWith("Initial")) cls = "step-init";
    else if (s.startsWith("Iteration") || s.startsWith("Intermediate")) cls = "step-iter";
    else if (s.includes("updated") || s.includes("→")) cls = "step-update";
    else if (s.includes("⚠")) cls = "step-warn";
    else if (s.includes("No negative") || s.includes("final")) cls = "step-ok";
    return `<div class="${cls}">${escHtml(s)}</div>`;
  }).join("");
  log.scrollTop = log.scrollHeight;
}

function displayComparison(data) {
  const bf = data.bellman_ford;
  const fw = data.floyd_warshall;

  document.getElementById("cmp-bf-path").textContent  = bf.path.join(" → ") || "—";
  document.getElementById("cmp-bf-cost").textContent  = bf.cost  ?? "—";
  document.getElementById("cmp-bf-time").textContent  = `${bf.time_ms} ms`;

  document.getElementById("cmp-fw-path").textContent  = fw.path.join(" → ") || "—";
  document.getElementById("cmp-fw-cost").textContent  = fw.cost  ?? "—";
  document.getElementById("cmp-fw-time").textContent  = `${fw.time_ms} ms`;

  // Match badges
  const matchDiv = document.getElementById("cmp-match");
  matchDiv.innerHTML = [
    data.paths_match
      ? `<span class="alert-badge alert-success">✔ Paths match</span>`
      : `<span class="alert-badge alert-error">✘ Paths differ</span>`,
    data.costs_match
      ? `<span class="alert-badge alert-success">✔ Costs match</span>`
      : `<span class="alert-badge alert-error">✘ Costs differ</span>`,
  ].join("");
}

function clearResultPanels() {
  document.getElementById("result-path-display").innerHTML = '<span class="empty-state">Run an algorithm to see results</span>';
  document.getElementById("result-cost").textContent = "—";
  document.getElementById("result-time").textContent = "—";
  document.getElementById("result-nc-status").innerHTML = "";
  document.getElementById("steps-log").innerHTML = "";
}

// ─────────────────────────────────────────────────────────────────────
// Tab Switching
// ─────────────────────────────────────────────────────────────────────
function switchTab(id) {
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
  document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
  document.getElementById(id + "-btn").classList.add("active");
  document.getElementById(id).classList.add("active");
}

document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

// ─────────────────────────────────────────────────────────────────────
// Utility
// ─────────────────────────────────────────────────────────────────────
function escHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// ─────────────────────────────────────────────────────────────────────
// Init
// ─────────────────────────────────────────────────────────────────────
(async function init() {
  await syncGraph();
  // Delay draw until canvas has real dimensions from flex layout
  setTimeout(() => {
    resizeCanvas();
    drawGraph();
  }, 250);
})();
