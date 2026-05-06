"""
Bellman-Ford Algorithm
======================
Purpose  : Single-source shortest path — finds shortest path from one source
           node to ALL other nodes.
Supports : Negative weight edges (unlike Dijkstra).
Detects  : Negative weight cycles.

Time Complexity  : O(V * E)
  - V = number of vertices (nodes)
  - E = number of edges
  We relax every edge V-1 times (inner loop = E, outer loop = V-1).

Space Complexity : O(V)
  - We store one distance value per node.
"""

import math


def bellman_ford(nodes, edges, source):
    """
    Run Bellman-Ford algorithm.

    Parameters
    ----------
    nodes  : list of node names, e.g. ["A", "B", "C"]
    edges  : list of (u, v, weight) tuples
    source : starting node name

    Returns
    -------
    dict with keys:
        path            : list of nodes representing shortest path to dest
                          (populated separately by the caller using 'predecessors')
        cost            : dict {node: shortest distance from source}
        predecessors    : dict {node: previous node on shortest path}
        has_negative_cycle : bool
        steps           : list of human-readable step descriptions
    """

    steps = []

    # ------------------------------------------------------------------ #
    # STEP 1: Initialisation                                               #
    # Set distance to source = 0, every other node = infinity             #
    # ------------------------------------------------------------------ #
    dist = {node: math.inf for node in nodes}
    dist[source] = 0
    pred = {node: None for node in nodes}   # predecessor map

    steps.append(
        f"Initialise: distance[{source}] = 0, all others = ∞"
    )

    # ------------------------------------------------------------------ #
    # STEP 2: Relaxation — repeat (V - 1) times                           #
    # For each edge (u → v, w): if dist[u] + w < dist[v], update dist[v] #
    # ------------------------------------------------------------------ #
    V = len(nodes)

    for iteration in range(V - 1):           # outer loop: V-1 times  → O(V)
        updated = False
        iter_log = []

        for u, v, w in edges:               # inner loop: all edges  → O(E)
            if dist[u] != math.inf and dist[u] + w < dist[v]:
                old_dist = dist[v]
                dist[v] = dist[u] + w
                pred[v] = u
                updated = True
                iter_log.append(
                    f"  Relax edge {u}→{v} (w={w}): "
                    f"dist[{v}] updated {old_dist if old_dist != math.inf else '∞'} → {dist[v]}"
                )

        if iter_log:
            steps.append(f"Iteration {iteration + 1}:")
            steps.extend(iter_log)
        else:
            steps.append(f"Iteration {iteration + 1}: No updates (converged early).")

        # Early termination: if no relaxation happened, we are done
        if not updated:
            break

    # ------------------------------------------------------------------ #
    # STEP 3: Negative-cycle detection                                     #
    # Run one more pass — if any distance can still be reduced,            #
    # a negative-weight cycle exists.                                      #
    # ------------------------------------------------------------------ #
    has_negative_cycle = False
    for u, v, w in edges:
        if dist[u] != math.inf and dist[u] + w < dist[v]:
            has_negative_cycle = True
            break

    if has_negative_cycle:
        steps.append("⚠ Negative weight cycle detected! Shortest path is undefined.")
    else:
        steps.append("No negative weight cycle found. Distances are final.")

    return {
        "cost": {k: (v if v != math.inf else None) for k, v in dist.items()},
        "predecessors": pred,
        "has_negative_cycle": has_negative_cycle,
        "steps": steps,
    }


def reconstruct_path(predecessors, source, destination):
    """
    Trace back through the predecessor map to rebuild the shortest path.

    Parameters
    ----------
    predecessors : dict {node: previous node}
    source       : start node
    destination  : end node

    Returns
    -------
    list of node names from source to destination, or [] if no path exists.
    """
    path = []
    current = destination

    while current is not None:
        path.append(current)
        if current == source:
            path.reverse()
            return path
        current = predecessors.get(current)

    return []   # no path found
