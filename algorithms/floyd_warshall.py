"""
Floyd-Warshall Algorithm
========================
Purpose  : All-pairs shortest path — finds shortest paths between EVERY pair
           of nodes in the graph simultaneously.
Supports : Negative weight edges (but NOT negative weight cycles).
Detects  : Negative weight cycles (main diagonal becomes negative).

Time Complexity  : O(V³)
  - V = number of vertices
  - Triple nested loop: for each intermediate vertex k, for each pair (i, j).

Space Complexity : O(V²)
  - We maintain a V×V distance matrix.
"""

import math


def floyd_warshall(nodes, edges):
    """
    Run Floyd-Warshall algorithm.

    Parameters
    ----------
    nodes : list of node names, e.g. ["A", "B", "C"]
    edges : list of (u, v, weight) tuples

    Returns
    -------
    dict with keys:
        dist    : 2-D dict  dist[i][j] = shortest cost from i to j
        next    : 2-D dict  next[i][j] = first step from i toward j
        has_negative_cycle : bool
        steps   : list of human-readable step descriptions
    """

    steps = []
    n = len(nodes)
    node_idx = {node: idx for idx, node in enumerate(nodes)}

    # ------------------------------------------------------------------ #
    # STEP 1: Initialise distance matrix                                   #
    # dist[i][i] = 0  (zero cost to stay at same node)                    #
    # dist[i][j] = edge weight if edge exists, else ∞                     #
    # ------------------------------------------------------------------ #
    INF = math.inf
    dist = {i: {j: (0 if i == j else INF) for j in nodes} for i in nodes}
    nxt  = {i: {j: None for j in nodes} for i in nodes}   # path reconstruction

    for u, v, w in edges:
        dist[u][v] = w
        nxt[u][v]  = v                # next hop from u toward v is v itself

    steps.append(
        "Initialise distance matrix: diagonal = 0, known edges = weight, rest = ∞"
    )

    # ------------------------------------------------------------------ #
    # STEP 2: Triple-loop relaxation                                       #
    # For each intermediate node k, check if going through k gives a      #
    # shorter path for every pair (i, j).                                  #
    # ------------------------------------------------------------------ #
    for k in nodes:                             # O(V) — intermediate node
        k_updates = []
        for i in nodes:                         # O(V) — source node
            for j in nodes:                     # O(V) — destination node

                if dist[i][k] == INF or dist[k][j] == INF:
                    continue   # can't improve if either segment is unreachable

                new_dist = dist[i][k] + dist[k][j]

                if new_dist < dist[i][j]:
                    old = dist[i][j]
                    dist[i][j] = new_dist
                    nxt[i][j]  = nxt[i][k]     # route through k
                    k_updates.append(
                        f"  dist[{i}][{j}] via {k}: "
                        f"{old if old != INF else '∞'} → {new_dist}"
                    )

        if k_updates:
            steps.append(f"Intermediate node = {k}:")
            steps.extend(k_updates)
        else:
            steps.append(f"Intermediate node = {k}: no improvements.")

    # ------------------------------------------------------------------ #
    # STEP 3: Negative-cycle detection                                     #
    # If any diagonal dist[i][i] < 0, a negative cycle passes through i.  #
    # ------------------------------------------------------------------ #
    has_negative_cycle = any(dist[i][i] < 0 for i in nodes)

    if has_negative_cycle:
        steps.append("⚠ Negative weight cycle detected! Some paths are undefined.")
    else:
        steps.append("No negative weight cycle found. All-pairs distances are final.")

    # Serialise infinities to None for JSON transport
    serialised_dist = {
        i: {j: (dist[i][j] if dist[i][j] != INF else None) for j in nodes}
        for i in nodes
    }

    return {
        "dist": serialised_dist,
        "next": {i: {j: nxt[i][j] for j in nodes} for i in nodes},
        "has_negative_cycle": has_negative_cycle,
        "steps": steps,
    }


def reconstruct_path_fw(nxt, source, destination):
    """
    Reconstruct the shortest path from source to destination using the
    'next' matrix produced by Floyd-Warshall.

    Parameters
    ----------
    nxt         : 2-D dict produced by floyd_warshall()
    source      : start node
    destination : end node

    Returns
    -------
    list of node names, or [] if no path exists.
    """
    if nxt[source][destination] is None:
        return []   # no path exists

    path = [source]
    current = source

    while current != destination:
        current = nxt[current][destination]
        if current is None:
            return []   # broken path (shouldn't happen without negative cycle)
        path.append(current)

    return path
