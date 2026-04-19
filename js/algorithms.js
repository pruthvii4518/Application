// ─── Algorithm Implementations as Generators ─────────────────────────────────
// Each generator yields step objects: { type, node?, edge?, message, dataStructure? }

export const ALGORITHMS = {
  bfs: {
    name: 'Breadth-First Search',
    category: 'Traversal',
    needsStart: true,
    needsWeights: false,
    needsDirected: false,
    description: 'Explores all neighbors at the present depth before moving to nodes at the next depth level.',
    timeComplexity: 'O(V + E)',
    spaceComplexity: 'O(V)',
    pseudocode: [
      'BFS(G, start):',
      '  queue ← [start]',
      '  visited ← {start}',
      '  while queue is not empty:',
      '    v ← queue.dequeue()',
      '    for each neighbor u of v:',
      '      if u not in visited:',
      '        visited.add(u)',
      '        queue.enqueue(u)',
    ],
    *run(graph, startNode) {
      const visited = new Set();
      const queue = [startNode];
      visited.add(startNode.id);

      yield {
        type: 'init',
        message: `Starting BFS from node ${startNode.label}`,
        highlights: { [startNode.id]: 'start' },
        dataStructure: { name: 'Queue', items: [startNode.label] },
        line: 1,
      };

      while (queue.length > 0) {
        const current = queue.shift();

        yield {
          type: 'visit',
          node: current,
          message: `Dequeue node ${current.label} — exploring its neighbors`,
          nodeStates: { [current.id]: 'current' },
          dataStructure: { name: 'Queue', items: queue.map(n => n.label) },
          line: 4,
        };

        const neighbors = graph.getNeighbors(current);
        for (const { node: neighbor, edge } of neighbors) {
          if (!visited.has(neighbor.id)) {
            visited.add(neighbor.id);
            queue.push(neighbor);

            yield {
              type: 'discover',
              node: neighbor,
              edge: edge,
              message: `Discovered node ${neighbor.label} via edge (${current.label}→${neighbor.label}), enqueued`,
              nodeStates: { [neighbor.id]: 'visiting' },
              edgeStates: { edge: 'visited' },
              dataStructure: { name: 'Queue', items: queue.map(n => n.label) },
              line: 7,
            };
          } else {
            yield {
              type: 'skip',
              edge: edge,
              message: `Node ${neighbor.label} already visited — skipping`,
              edgeStates: { edge: 'rejected' },
              dataStructure: { name: 'Queue', items: queue.map(n => n.label) },
              line: 6,
            };
          }
        }

        yield {
          type: 'done-node',
          node: current,
          message: `Finished exploring node ${current.label}`,
          nodeStates: { [current.id]: 'visited' },
          dataStructure: { name: 'Queue', items: queue.map(n => n.label) },
          line: 3,
        };
      }

      yield { type: 'complete', message: 'BFS traversal complete!', line: -1 };
    }
  },

  dfs: {
    name: 'Depth-First Search',
    category: 'Traversal',
    needsStart: true,
    needsWeights: false,
    needsDirected: false,
    description: 'Explores as far as possible along each branch before backtracking.',
    timeComplexity: 'O(V + E)',
    spaceComplexity: 'O(V)',
    pseudocode: [
      'DFS(G, start):',
      '  stack ← [start]',
      '  visited ← {}',
      '  while stack is not empty:',
      '    v ← stack.pop()',
      '    if v not in visited:',
      '      visited.add(v)',
      '      for each neighbor u of v:',
      '        stack.push(u)',
    ],
    *run(graph, startNode) {
      const visited = new Set();
      const stack = [startNode];

      yield {
        type: 'init',
        message: `Starting DFS from node ${startNode.label}`,
        highlights: { [startNode.id]: 'start' },
        dataStructure: { name: 'Stack', items: [startNode.label] },
        line: 1,
      };

      while (stack.length > 0) {
        const current = stack.pop();

        if (visited.has(current.id)) {
          yield {
            type: 'skip',
            message: `Node ${current.label} already visited — skipping`,
            dataStructure: { name: 'Stack', items: stack.map(n => n.label) },
            line: 5,
          };
          continue;
        }

        visited.add(current.id);

        yield {
          type: 'visit',
          node: current,
          message: `Pop node ${current.label} — marking as visited`,
          nodeStates: { [current.id]: 'current' },
          dataStructure: { name: 'Stack', items: stack.map(n => n.label) },
          line: 6,
        };

        const neighbors = graph.getNeighbors(current);
        for (const { node: neighbor, edge } of neighbors) {
          if (!visited.has(neighbor.id)) {
            stack.push(neighbor);
            yield {
              type: 'discover',
              node: neighbor,
              edge: edge,
              message: `Push node ${neighbor.label} onto stack`,
              nodeStates: { [neighbor.id]: 'visiting' },
              edgeStates: { edge: 'visited' },
              dataStructure: { name: 'Stack', items: stack.map(n => n.label) },
              line: 8,
            };
          }
        }

        yield {
          type: 'done-node',
          node: current,
          message: `Finished exploring node ${current.label}`,
          nodeStates: { [current.id]: 'visited' },
          dataStructure: { name: 'Stack', items: stack.map(n => n.label) },
          line: 3,
        };
      }

      yield { type: 'complete', message: 'DFS traversal complete!', line: -1 };
    }
  },

  dijkstra: {
    name: "Dijkstra's Algorithm",
    category: 'Shortest Path',
    needsStart: true,
    needsWeights: true,
    needsDirected: false,
    description: 'Finds the shortest path from a source vertex to all other vertices in a weighted graph with non-negative weights.',
    timeComplexity: 'O(E + V log V)',
    spaceComplexity: 'O(V)',
    pseudocode: [
      "Dijkstra(G, start):",
      "  dist[v] ← ∞ for all v",
      "  dist[start] ← 0",
      "  PQ ← {(0, start)}",
      "  while PQ is not empty:",
      "    (d, u) ← PQ.extractMin()",
      "    if d > dist[u]: continue",
      "    for each neighbor v of u:",
      "      alt ← dist[u] + w(u,v)",
      "      if alt < dist[v]:",
      "        dist[v] ← alt",
      "        PQ.insert((alt, v))",
    ],
    *run(graph, startNode) {
      const dist = new Map();
      const prev = new Map();
      const pq = []; // [{node, dist}]

      const initialLabels = {};
      for (const node of graph.nodes) {
        dist.set(node.id, Infinity);
        initialLabels[node.id] = Infinity;
      }
      dist.set(startNode.id, 0);
      initialLabels[startNode.id] = 0;
      pq.push({ node: startNode, dist: 0 });

      yield {
        type: 'init',
        message: `Initializing Dijkstra from node ${startNode.label}. All distances set to ∞ except start = 0`,
        highlights: { [startNode.id]: 'start' },
        distanceLabels: initialLabels,
        dataStructure: { name: 'Priority Queue', items: [`(${startNode.label}, 0)`] },
        line: 3,
      };

      while (pq.length > 0) {
        // Sort to simulate min-priority queue
        pq.sort((a, b) => a.dist - b.dist);
        const { node: u, dist: d } = pq.shift();

        if (d > dist.get(u.id)) {
          yield {
            type: 'skip',
            message: `Skipping stale entry for node ${u.label} (d=${d} > dist=${dist.get(u.id)})`,
            dataStructure: { name: 'Priority Queue', items: pq.map(e => `(${e.node.label}, ${e.dist})`) },
            line: 6,
          };
          continue;
        }

        yield {
          type: 'visit',
          node: u,
          message: `Extract min: node ${u.label} with distance ${d}`,
          nodeStates: { [u.id]: 'current' },
          dataStructure: { name: 'Priority Queue', items: pq.map(e => `(${e.node.label}, ${e.dist})`) },
          line: 5,
        };

        const neighbors = graph.getNeighbors(u);
        for (const { node: v, edge, weight } of neighbors) {
          const alt = dist.get(u.id) + weight;

          yield {
            type: 'consider',
            edge: edge,
            message: `Considering edge (${u.label}→${v.label}): ${dist.get(u.id)} + ${weight} = ${alt} vs current dist[${v.label}] = ${dist.get(v.id) === Infinity ? '∞' : dist.get(v.id)}`,
            edgeStates: { edge: 'considering' },
            dataStructure: { name: 'Priority Queue', items: pq.map(e => `(${e.node.label}, ${e.dist})`) },
            line: 8,
          };

          if (alt < dist.get(v.id)) {
            dist.set(v.id, alt);
            prev.set(v.id, u);
            pq.push({ node: v, dist: alt });

            yield {
              type: 'relax',
              node: v,
              edge: edge,
              message: `Relaxed! dist[${v.label}] updated to ${alt}`,
              nodeStates: { [v.id]: 'visiting' },
              edgeStates: { edge: 'visited' },
              distanceLabels: { [v.id]: alt },
              dataStructure: { name: 'Priority Queue', items: pq.map(e => `(${e.node.label}, ${e.dist})`) },
              line: 10,
            };
          } else {
            yield {
              type: 'no-relax',
              edge: edge,
              message: `No improvement for ${v.label} — keeping dist = ${dist.get(v.id)}`,
              edgeStates: { edge: 'rejected' },
              line: 9,
            };
          }
        }

        yield {
          type: 'done-node',
          node: u,
          message: `Finalized node ${u.label} with shortest distance ${dist.get(u.id)}`,
          nodeStates: { [u.id]: 'visited' },
          line: 4,
        };
      }

      // Highlight shortest path tree
      yield { type: 'complete', message: `Dijkstra complete! All shortest distances found.`, line: -1 };
    }
  },

  kruskal: {
    name: "Kruskal's Algorithm",
    category: 'Minimum Spanning Tree',
    needsStart: false,
    needsWeights: true,
    needsDirected: false,
    description: 'Builds a MST by sorting all edges and adding them if they do not form a cycle.',
    timeComplexity: 'O(E log E)',
    spaceComplexity: 'O(V + E)',
    pseudocode: [
      "Kruskal(G):",
      "  MST ← {}",
      "  Sort edges by weight",
      "  for each edge (u,v) in sorted:",
      "    if Find(u) ≠ Find(v):",
      "      Union(u, v)",
      "      MST ← MST ∪ {(u,v)}",
      "  return MST",
    ],
    *run(graph) {
      // Union-Find
      const parent = new Map();
      const rank = new Map();
      for (const node of graph.nodes) {
        parent.set(node.id, node.id);
        rank.set(node.id, 0);
      }
      function find(x) {
        if (parent.get(x) !== x) parent.set(x, find(parent.get(x)));
        return parent.get(x);
      }
      function union(x, y) {
        const px = find(x), py = find(y);
        if (px === py) return false;
        if (rank.get(px) < rank.get(py)) parent.set(px, py);
        else if (rank.get(px) > rank.get(py)) parent.set(py, px);
        else { parent.set(py, px); rank.set(px, rank.get(px) + 1); }
        return true;
      }

      const sorted = [...graph.edges].sort((a, b) => a.weight - b.weight);
      const mstEdges = [];
      let totalWeight = 0;

      yield {
        type: 'init',
        message: `Kruskal's: Sorted ${sorted.length} edges by weight. Processing...`,
        dataStructure: { name: 'Sorted Edges', items: sorted.map(e => `(${e.source.label}-${e.target.label}: ${e.weight})`) },
        line: 2,
      };

      for (const edge of sorted) {
        yield {
          type: 'consider',
          edge: edge,
          message: `Considering edge (${edge.source.label}—${edge.target.label}), weight = ${edge.weight}`,
          edgeStates: { edge: 'considering' },
          nodeStates: { [edge.source.id]: 'current', [edge.target.id]: 'current' },
          dataStructure: { name: 'MST Edges', items: mstEdges.map(e => `(${e.source.label}-${e.target.label}: ${e.weight})`) },
          line: 3,
        };

        if (union(edge.source.id, edge.target.id)) {
          mstEdges.push(edge);
          totalWeight += edge.weight;

          yield {
            type: 'accept',
            edge: edge,
            message: `Added edge (${edge.source.label}—${edge.target.label}) to MST. Total weight: ${totalWeight}`,
            edgeStates: { edge: 'path' },
            nodeStates: { [edge.source.id]: 'path', [edge.target.id]: 'path' },
            dataStructure: { name: 'MST Edges', items: mstEdges.map(e => `(${e.source.label}-${e.target.label}: ${e.weight})`) },
            line: 6,
          };
        } else {
          yield {
            type: 'reject',
            edge: edge,
            message: `Rejected edge (${edge.source.label}—${edge.target.label}) — would form a cycle`,
            edgeStates: { edge: 'rejected' },
            nodeStates: { [edge.source.id]: 'visited', [edge.target.id]: 'visited' },
            line: 4,
          };
        }
      }

      yield { type: 'complete', message: `Kruskal's complete! MST weight = ${totalWeight}`, line: -1 };
    }
  },

  prim: {
    name: "Prim's Algorithm",
    category: 'Minimum Spanning Tree',
    needsStart: true,
    needsWeights: true,
    needsDirected: false,
    description: 'Grows a MST by always adding the cheapest edge connecting the tree to a non-tree vertex.',
    timeComplexity: 'O(E + V log V)',
    spaceComplexity: 'O(V)',
    pseudocode: [
      "Prim(G, start):",
      "  inMST ← {start}",
      "  PQ ← edges from start",
      "  while PQ not empty:",
      "    (w, u, v) ← PQ.extractMin()",
      "    if v in inMST: continue",
      "    inMST.add(v)",
      "    MST ← MST ∪ {(u,v)}",
      "    add edges from v to PQ",
    ],
    *run(graph, startNode) {
      const inMST = new Set();
      const pq = []; // {weight, from, to, edge}
      const mstEdges = [];
      let totalWeight = 0;

      inMST.add(startNode.id);
      for (const { node, edge, weight } of graph.getNeighbors(startNode)) {
        pq.push({ weight, from: startNode, to: node, edge });
      }

      yield {
        type: 'init',
        message: `Starting Prim's from node ${startNode.label}`,
        highlights: { [startNode.id]: 'start' },
        nodeStates: { [startNode.id]: 'path' },
        dataStructure: { name: 'Priority Queue', items: pq.map(e => `(${e.from.label}-${e.to.label}: ${e.weight})`) },
        line: 1,
      };

      while (pq.length > 0) {
        pq.sort((a, b) => a.weight - b.weight);
        const { weight, from, to, edge } = pq.shift();

        if (inMST.has(to.id)) {
          yield {
            type: 'skip',
            edge: edge,
            message: `Node ${to.label} already in MST — skipping`,
            edgeStates: { edge: 'rejected' },
            dataStructure: { name: 'Priority Queue', items: pq.map(e => `(${e.from.label}-${e.to.label}: ${e.weight})`) },
            line: 5,
          };
          continue;
        }

        yield {
          type: 'consider',
          edge: edge,
          node: to,
          message: `Adding edge (${from.label}—${to.label}), weight ${weight}`,
          edgeStates: { edge: 'considering' },
          nodeStates: { [to.id]: 'current' },
          dataStructure: { name: 'Priority Queue', items: pq.map(e => `(${e.from.label}-${e.to.label}: ${e.weight})`) },
          line: 4,
        };

        inMST.add(to.id);
        mstEdges.push(edge);
        totalWeight += weight;

        yield {
          type: 'accept',
          edge: edge,
          node: to,
          message: `Node ${to.label} added to MST. Total weight: ${totalWeight}`,
          edgeStates: { edge: 'path' },
          nodeStates: { [to.id]: 'path' },
          dataStructure: { name: 'MST Edges', items: mstEdges.map(e => `(${e.source.label}-${e.target.label}: ${e.weight})`) },
          line: 7,
        };

        // Add new edges from `to`
        for (const { node: neighbor, edge: e, weight: w } of graph.getNeighbors(to)) {
          if (!inMST.has(neighbor.id)) {
            pq.push({ weight: w, from: to, to: neighbor, edge: e });
          }
        }
      }

      yield { type: 'complete', message: `Prim's complete! MST weight = ${totalWeight}`, line: -1 };
    }
  },

  topological: {
    name: 'Topological Sort',
    category: 'DAG',
    needsStart: false,
    needsWeights: false,
    needsDirected: true,
    description: 'Produces a linear ordering of vertices such that for every directed edge (u,v), u comes before v.',
    timeComplexity: 'O(V + E)',
    spaceComplexity: 'O(V)',
    pseudocode: [
      "TopologicalSort(G):",
      "  inDegree[v] ← 0 for all v",
      "  compute inDegree for all v",
      "  queue ← {v : inDegree[v] = 0}",
      "  order ← []",
      "  while queue not empty:",
      "    u ← queue.dequeue()",
      "    order.append(u)",
      "    for each neighbor v of u:",
      "      inDegree[v] -= 1",
      "      if inDegree[v] = 0:",
      "        queue.enqueue(v)",
    ],
    *run(graph) {
      const inDegree = new Map();
      for (const node of graph.nodes) inDegree.set(node.id, 0);
      for (const edge of graph.edges) {
        inDegree.set(edge.target.id, inDegree.get(edge.target.id) + 1);
      }

      const queue = [];
      for (const node of graph.nodes) {
        if (inDegree.get(node.id) === 0) queue.push(node);
      }

      const order = [];

      yield {
        type: 'init',
        message: `Topological Sort: Found ${queue.length} nodes with in-degree 0`,
        dataStructure: { name: 'Queue', items: queue.map(n => n.label) },
        line: 3,
      };

      let position = 0;
      while (queue.length > 0) {
        const u = queue.shift();
        order.push(u);
        position++;

        yield {
          type: 'visit',
          node: u,
          message: `Dequeue node ${u.label} → position ${position} in topological order`,
          nodeStates: { [u.id]: 'current' },
          dataStructure: { name: 'Order', items: order.map(n => n.label) },
          line: 6,
        };

        const neighbors = graph.getNeighbors(u);
        for (const { node: v, edge } of neighbors) {
          inDegree.set(v.id, inDegree.get(v.id) - 1);

          yield {
            type: 'relax',
            edge: edge,
            node: v,
            message: `Decrement in-degree of ${v.label} to ${inDegree.get(v.id)}`,
            edgeStates: { edge: 'visited' },
            line: 9,
          };

          if (inDegree.get(v.id) === 0) {
            queue.push(v);

            yield {
              type: 'discover',
              node: v,
              message: `Node ${v.label} now has in-degree 0 — enqueued`,
              nodeStates: { [v.id]: 'visiting' },
              dataStructure: { name: 'Queue', items: queue.map(n => n.label) },
              line: 11,
            };
          }
        }

        yield {
          type: 'done-node',
          node: u,
          message: `Finalized node ${u.label}`,
          nodeStates: { [u.id]: 'path' },
          line: 7,
        };
      }

      const resultMsg = order.length === graph.nodes.length
        ? `Topological Sort complete! Order: ${order.map(n => n.label).join(' → ')}`
        : `Cycle detected! Could only order ${order.length}/${graph.nodes.length} nodes.`;

      yield { type: 'complete', message: resultMsg, line: -1 };
    }
  },
};
