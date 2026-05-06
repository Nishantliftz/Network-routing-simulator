"""
app.py — Network Routing Simulator (Flask Backend)
===================================================
Serves the frontend and exposes API endpoints for the simulator.

Run:
    pip install flask
    python app.py

Then open http://127.0.0.1:5000 in your browser.
"""

import time
from flask import Flask, request, jsonify, render_template

from algorithms.bellman_ford import bellman_ford, reconstruct_path
from algorithms.floyd_warshall import floyd_warshall, reconstruct_path_fw

app = Flask(__name__)

# ──────────────────────────────────────────────────────────────
# In-memory graph storage
# ──────────────────────────────────────────────────────────────
graph = {
    "nodes": [],   # list of node name strings
    "edges": [],   # list of [u, v, weight] lists
}


# ──────────────────────────────────────────────────────────────
# Helper
# ──────────────────────────────────────────────────────────────
def graph_is_valid():
    """Return True if graph has at least 1 node."""
    return len(graph["nodes"]) > 0


# ──────────────────────────────────────────────────────────────
# Serve Frontend
# ──────────────────────────────────────────────────────────────
@app.route("/")
def index():
    """Serve the main dashboard page."""
    return render_template("index.html")


# ──────────────────────────────────────────────────────────────
# API: Graph Management
# ──────────────────────────────────────────────────────────────

@app.route("/add_node", methods=["POST"])
def add_node():
    """
    Add a new router node to the graph.
    Body: { "name": "A" }
    """
    data = request.get_json()
    name = data.get("name", "").strip().upper()

    if not name:
        return jsonify({"error": "Node name cannot be empty."}), 400
    if name in graph["nodes"]:
        return jsonify({"error": f"Node '{name}' already exists."}), 400

    graph["nodes"].append(name)
    return jsonify({"message": f"Node '{name}' added.", "nodes": graph["nodes"]})


@app.route("/add_edge", methods=["POST"])
def add_edge():
    """
    Add a directed edge between two nodes.
    Body: { "source": "A", "target": "B", "weight": 4 }
    """
    data   = request.get_json()
    source = data.get("source", "").strip().upper()
    target = data.get("target", "").strip().upper()
    weight = data.get("weight", 0)

    if source not in graph["nodes"]:
        return jsonify({"error": f"Node '{source}' does not exist."}), 400
    if target not in graph["nodes"]:
        return jsonify({"error": f"Node '{target}' does not exist."}), 400

    try:
        weight = float(weight)
    except (TypeError, ValueError):
        return jsonify({"error": "Weight must be a number."}), 400

    # Prevent duplicate edges (same source-target pair)
    for e in graph["edges"]:
        if e[0] == source and e[1] == target:
            return jsonify({"error": f"Edge {source}→{target} already exists."}), 400

    graph["edges"].append([source, target, weight])
    return jsonify({
        "message": f"Edge {source}→{target} (weight={weight}) added.",
        "edges": graph["edges"],
    })


@app.route("/get_graph", methods=["GET"])
def get_graph():
    """Return the current graph state."""
    return jsonify(graph)


@app.route("/reset_graph", methods=["POST"])
def reset_graph():
    """Clear the entire graph."""
    graph["nodes"].clear()
    graph["edges"].clear()
    return jsonify({"message": "Graph cleared."})


@app.route("/load_sample", methods=["POST"])
def load_sample():
    """
    Load the sample graph from the project spec:
    Nodes: A, B, C, D
    Edges: A-B(4), A-C(2), C-B(1), B-D(5), C-D(8)
    """
    graph["nodes"] = ["A", "B", "C", "D"]
    graph["edges"] = [
        ["A", "B", 4],
        ["A", "C", 2],
        ["C", "B", 1],
        ["B", "D", 5],
        ["C", "D", 8],
    ]
    return jsonify({"message": "Sample graph loaded.", "graph": graph})


# ──────────────────────────────────────────────────────────────
# API: Algorithms
# ──────────────────────────────────────────────────────────────

@app.route("/run_bellman_ford", methods=["POST"])
def run_bellman_ford():
    """
    Run Bellman-Ford from a given source to a destination.
    Body: { "source": "A", "destination": "D" }

    Returns JSON:
    {
        "path": [...],
        "cost": <number or null>,
        "has_negative_cycle": <bool>,
        "steps": [...],
        "time_ms": <float>
    }
    """
    data = request.get_json()
    src  = data.get("source", "").strip().upper()
    dst  = data.get("destination", "").strip().upper()

    if not graph_is_valid():
        return jsonify({"error": "Graph is empty. Add nodes first."}), 400
    if src not in graph["nodes"]:
        return jsonify({"error": f"Source node '{src}' not found."}), 400
    if dst not in graph["nodes"]:
        return jsonify({"error": f"Destination node '{dst}' not found."}), 400

    # ---- Run algorithm and measure time ----
    start_time = time.perf_counter()

    result = bellman_ford(
        nodes=graph["nodes"],
        edges=[(e[0], e[1], e[2]) for e in graph["edges"]],
        source=src,
    )

    elapsed_ms = (time.perf_counter() - start_time) * 1000

    # Reconstruct path src → dst
    path = reconstruct_path(result["predecessors"], src, dst)
    cost = result["cost"].get(dst)

    return jsonify({
        "path": path,
        "cost": cost,
        "has_negative_cycle": result["has_negative_cycle"],
        "steps": result["steps"],
        "time_ms": round(elapsed_ms, 4),
        "all_costs": result["cost"],
    })


@app.route("/run_floyd_warshall", methods=["POST"])
def run_floyd_warshall():
    """
    Run Floyd-Warshall (all-pairs) and return path for source→destination.
    Body: { "source": "A", "destination": "D" }

    Returns JSON:
    {
        "path": [...],
        "cost": <number or null>,
        "has_negative_cycle": <bool>,
        "steps": [...],
        "time_ms": <float>,
        "all_pairs": { ... }   <- full distance matrix
    }
    """
    data = request.get_json()
    src  = data.get("source", "").strip().upper()
    dst  = data.get("destination", "").strip().upper()

    if not graph_is_valid():
        return jsonify({"error": "Graph is empty. Add nodes first."}), 400
    if src not in graph["nodes"]:
        return jsonify({"error": f"Source node '{src}' not found."}), 400
    if dst not in graph["nodes"]:
        return jsonify({"error": f"Destination node '{dst}' not found."}), 400

    # ---- Run algorithm and measure time ----
    start_time = time.perf_counter()

    result = floyd_warshall(
        nodes=graph["nodes"],
        edges=[(e[0], e[1], e[2]) for e in graph["edges"]],
    )

    elapsed_ms = (time.perf_counter() - start_time) * 1000

    path = reconstruct_path_fw(result["next"], src, dst)
    cost = result["dist"].get(src, {}).get(dst)

    return jsonify({
        "path": path,
        "cost": cost,
        "has_negative_cycle": result["has_negative_cycle"],
        "steps": result["steps"],
        "time_ms": round(elapsed_ms, 4),
        "all_pairs": result["dist"],
    })


@app.route("/run_comparison", methods=["POST"])
def run_comparison():
    """
    Run BOTH algorithms and return a side-by-side comparison.
    Body: { "source": "A", "destination": "D" }
    """
    data = request.get_json()
    src  = data.get("source", "").strip().upper()
    dst  = data.get("destination", "").strip().upper()

    if not graph_is_valid():
        return jsonify({"error": "Graph is empty."}), 400

    edges_tuple = [(e[0], e[1], e[2]) for e in graph["edges"]]

    # --- Bellman-Ford ---
    t0 = time.perf_counter()
    bf = bellman_ford(nodes=graph["nodes"], edges=edges_tuple, source=src)
    bf_time = (time.perf_counter() - t0) * 1000
    bf_path = reconstruct_path(bf["predecessors"], src, dst)
    bf_cost = bf["cost"].get(dst)

    # --- Floyd-Warshall ---
    t0 = time.perf_counter()
    fw = floyd_warshall(nodes=graph["nodes"], edges=edges_tuple)
    fw_time = (time.perf_counter() - t0) * 1000
    fw_path = reconstruct_path_fw(fw["next"], src, dst)
    fw_cost = fw["dist"].get(src, {}).get(dst)

    return jsonify({
        "bellman_ford": {
            "path": bf_path,
            "cost": bf_cost,
            "time_ms": round(bf_time, 4),
            "has_negative_cycle": bf["has_negative_cycle"],
        },
        "floyd_warshall": {
            "path": fw_path,
            "cost": fw_cost,
            "time_ms": round(fw_time, 4),
            "has_negative_cycle": fw["has_negative_cycle"],
        },
        "paths_match": bf_path == fw_path,
        "costs_match": bf_cost == fw_cost,
    })


# ──────────────────────────────────────────────────────────────
# Entry Point
# ──────────────────────────────────────────────────────────────
if __name__ == "__main__":
    print("=" * 50)
    print("  Network Routing Simulator")
    print("  Open http://127.0.0.1:5000")
    print("=" * 50)
    app.run(debug=True, port=5000)
