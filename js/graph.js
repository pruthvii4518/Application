// ─── Graph Data Structure ─────────────────────────────────────────────────────

export class Node {
  static nextId = 0;

  constructor(x, y, label = null) {
    this.id = Node.nextId++;
    this.x = x;
    this.y = y;
    this.label = label !== null ? label : String(this.id);
    this.radius = 24;

    // Visual state
    this.state = 'default'; // default | visiting | visited | current | path | start | end
    this.pulsePhase = 0;
    this.glowIntensity = 0;
    this.targetGlowIntensity = 0;
    this.distanceLabel = null; // for Dijkstra
  }

  distanceTo(x, y) {
    return Math.hypot(this.x - x, this.y - y);
  }

  containsPoint(x, y) {
    return this.distanceTo(x, y) <= this.radius + 4;
  }
}

export class Edge {
  constructor(source, target, weight = 1) {
    this.source = source;
    this.target = target;
    this.weight = weight;
    this.state = 'default'; // default | considering | visited | path | rejected
    this.glowIntensity = 0;
    this.targetGlowIntensity = 0;
  }

  containsPoint(x, y, directed = false) {
    const sx = this.source.x, sy = this.source.y;
    const tx = this.target.x, ty = this.target.y;
    const len = Math.hypot(tx - sx, ty - sy);
    if (len === 0) return false;

    const dx = (tx - sx) / len;
    const dy = (ty - sy) / len;

    const t = ((x - sx) * dx + (y - sy) * dy);
    if (t < 0 || t > len) return false;

    const projX = sx + t * dx;
    const projY = sy + t * dy;
    const dist = Math.hypot(x - projX, y - projY);
    return dist <= 8;
  }
}

export class Graph {
  constructor() {
    this.nodes = [];
    this.edges = [];
    this.directed = false;
    this.weighted = true;
  }

  addNode(x, y, label = null) {
    const node = new Node(x, y, label);
    this.nodes.push(node);
    return node;
  }

  removeNode(node) {
    this.edges = this.edges.filter(e => e.source !== node && e.target !== node);
    this.nodes = this.nodes.filter(n => n !== node);
  }

  addEdge(source, target, weight = 1) {
    // Prevent duplicate edges
    const existing = this.edges.find(e =>
      (e.source === source && e.target === target) ||
      (!this.directed && e.source === target && e.target === source)
    );
    if (existing) return existing;
    if (source === target) return null; // no self-loops

    const edge = new Edge(source, target, weight);
    this.edges.push(edge);
    return edge;
  }

  removeEdge(edge) {
    this.edges = this.edges.filter(e => e !== edge);
  }

  getNeighbors(node) {
    const neighbors = [];
    for (const edge of this.edges) {
      if (edge.source === node) {
        neighbors.push({ node: edge.target, edge, weight: edge.weight });
      } else if (!this.directed && edge.target === node) {
        neighbors.push({ node: edge.source, edge, weight: edge.weight });
      }
    }
    return neighbors;
  }

  getEdgeBetween(a, b) {
    return this.edges.find(e =>
      (e.source === a && e.target === b) ||
      (!this.directed && e.source === b && e.target === a)
    );
  }

  getNodeAt(x, y) {
    // Check in reverse so top-drawn nodes are picked first
    for (let i = this.nodes.length - 1; i >= 0; i--) {
      if (this.nodes[i].containsPoint(x, y)) return this.nodes[i];
    }
    return null;
  }

  getEdgeAt(x, y) {
    for (let i = this.edges.length - 1; i >= 0; i--) {
      if (this.edges[i].containsPoint(x, y, this.directed)) return this.edges[i];
    }
    return null;
  }

  resetStates() {
    for (const node of this.nodes) {
      node.state = 'default';
      node.glowIntensity = 0;
      node.targetGlowIntensity = 0;
      node.distanceLabel = null;
    }
    for (const edge of this.edges) {
      edge.state = 'default';
      edge.glowIntensity = 0;
      edge.targetGlowIntensity = 0;
    }
  }

  clear() {
    this.nodes = [];
    this.edges = [];
    Node.nextId = 0;
  }

  hasNegativeWeights() {
    return this.edges.some(e => e.weight < 0);
  }

  // ─── Preset Graphs ────────────────────────────────────────────────

  static createPreset(type, cx, cy) {
    const g = new Graph();
    const R = 160;

    switch (type) {
      case 'complete': {
        const n = 6;
        for (let i = 0; i < n; i++) {
          const angle = (2 * Math.PI * i) / n - Math.PI / 2;
          g.addNode(cx + R * Math.cos(angle), cy + R * Math.sin(angle));
        }
        for (let i = 0; i < n; i++)
          for (let j = i + 1; j < n; j++)
            g.addEdge(g.nodes[i], g.nodes[j], Math.floor(Math.random() * 9) + 1);
        break;
      }

      case 'tree': {
        const root = g.addNode(cx, cy - 140);
        const l = g.addNode(cx - 120, cy - 40);
        const r = g.addNode(cx + 120, cy - 40);
        const ll = g.addNode(cx - 180, cy + 60);
        const lr = g.addNode(cx - 60, cy + 60);
        const rl = g.addNode(cx + 60, cy + 60);
        const rr = g.addNode(cx + 180, cy + 60);
        const lll = g.addNode(cx - 210, cy + 150);
        const llr = g.addNode(cx - 150, cy + 150);
        g.addEdge(root, l, 3); g.addEdge(root, r, 7);
        g.addEdge(l, ll, 2); g.addEdge(l, lr, 5);
        g.addEdge(r, rl, 1); g.addEdge(r, rr, 4);
        g.addEdge(ll, lll, 6); g.addEdge(ll, llr, 8);
        break;
      }

      case 'grid': {
        const cols = 4, rows = 3, spacing = 100;
        const ox = cx - (cols - 1) * spacing / 2;
        const oy = cy - (rows - 1) * spacing / 2;
        const grid = [];
        for (let r = 0; r < rows; r++) {
          grid[r] = [];
          for (let c = 0; c < cols; c++) {
            grid[r][c] = g.addNode(ox + c * spacing, oy + r * spacing);
          }
        }
        for (let r = 0; r < rows; r++)
          for (let c = 0; c < cols; c++) {
            if (c + 1 < cols) g.addEdge(grid[r][c], grid[r][c + 1], Math.floor(Math.random() * 9) + 1);
            if (r + 1 < rows) g.addEdge(grid[r][c], grid[r + 1][c], Math.floor(Math.random() * 9) + 1);
          }
        break;
      }

      case 'cycle': {
        const n = 8;
        for (let i = 0; i < n; i++) {
          const angle = (2 * Math.PI * i) / n - Math.PI / 2;
          g.addNode(cx + R * Math.cos(angle), cy + R * Math.sin(angle));
        }
        for (let i = 0; i < n; i++)
          g.addEdge(g.nodes[i], g.nodes[(i + 1) % n], Math.floor(Math.random() * 9) + 1);
        break;
      }

      case 'bipartite': {
        const left = [], right = [];
        for (let i = 0; i < 4; i++) left.push(g.addNode(cx - 140, cy - 120 + i * 80));
        for (let i = 0; i < 4; i++) right.push(g.addNode(cx + 140, cy - 120 + i * 80));
        // Random bipartite edges
        for (const l of left)
          for (const r of right)
            if (Math.random() > 0.45)
              g.addEdge(l, r, Math.floor(Math.random() * 9) + 1);
        break;
      }

      case 'star': {
        const n = 8;
        const center = g.addNode(cx, cy);
        for (let i = 0; i < n - 1; i++) {
          const angle = (2 * Math.PI * i) / (n - 1) - Math.PI / 2;
          const node = g.addNode(cx + R * Math.cos(angle), cy + R * Math.sin(angle));
          g.addEdge(center, node, Math.floor(Math.random() * 9) + 1);
        }
        break;
      }

      case 'wheel': {
        const n = 8;
        const center = g.addNode(cx, cy);
        const outer = [];
        for (let i = 0; i < n - 1; i++) {
          const angle = (2 * Math.PI * i) / (n - 1) - Math.PI / 2;
          const node = g.addNode(cx + R * Math.cos(angle), cy + R * Math.sin(angle));
          outer.push(node);
          g.addEdge(center, node, Math.floor(Math.random() * 9) + 1);
        }
        for (let i = 0; i < outer.length; i++) {
          g.addEdge(outer[i], outer[(i + 1) % outer.length], Math.floor(Math.random() * 9) + 1);
        }
        break;
      }

      case 'sparse': {
        const n = 8;
        for (let i = 0; i < n; i++) {
          g.addNode(
            cx + (Math.random() - 0.5) * R * 2.2,
            cy + (Math.random() - 0.5) * R * 2.2
          );
        }
        // Ensure connected (tree)
        for (let i = 1; i < n; i++) {
          const j = Math.floor(Math.random() * i);
          g.addEdge(g.nodes[i], g.nodes[j], Math.floor(Math.random() * 9) + 1);
        }
        // Add just a couple of extra edges
        for (let k = 0; k < 2; k++) {
          const i = Math.floor(Math.random() * n);
          const j = Math.floor(Math.random() * n);
          if (i !== j) g.addEdge(g.nodes[i], g.nodes[j], Math.floor(Math.random() * 9) + 1);
        }
        break;
      }

      case 'random': {
        const n = 8;
        for (let i = 0; i < n; i++) {
          g.addNode(
            cx + (Math.random() - 0.5) * R * 2.2,
            cy + (Math.random() - 0.5) * R * 2.2
          );
        }
        // Ensure connected
        for (let i = 1; i < n; i++) {
          const j = Math.floor(Math.random() * i);
          g.addEdge(g.nodes[i], g.nodes[j], Math.floor(Math.random() * 9) + 1);
        }
        // Add some extra edges
        for (let k = 0; k < n; k++) {
          const i = Math.floor(Math.random() * n);
          const j = Math.floor(Math.random() * n);
          if (i !== j) g.addEdge(g.nodes[i], g.nodes[j], Math.floor(Math.random() * 9) + 1);
        }
        break;
      }

      case 'dag': {
        g.directed = true;
        const a = g.addNode(cx, cy - 150);
        const b = g.addNode(cx - 120, cy - 60);
        const c = g.addNode(cx + 120, cy - 60);
        const d = g.addNode(cx - 180, cy + 40);
        const e = g.addNode(cx - 40, cy + 40);
        const f = g.addNode(cx + 100, cy + 40);
        const h = g.addNode(cx - 60, cy + 140);
        const i = g.addNode(cx + 80, cy + 140);
        g.addEdge(a, b, 3); g.addEdge(a, c, 2);
        g.addEdge(b, d, 5); g.addEdge(b, e, 4);
        g.addEdge(c, e, 1); g.addEdge(c, f, 6);
        g.addEdge(d, h, 7); g.addEdge(e, h, 2);
        g.addEdge(e, i, 3); g.addEdge(f, i, 8);
        break;
      }
    }
    return g;
  }
}
