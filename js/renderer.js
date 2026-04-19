// ─── Canvas Rendering Engine ──────────────────────────────────────────────────

// State colors (same in both themes — visually distinct)
const STATE_COLORS = {
  nodeCurrent: '#f472b6',    // pink
  nodeVisiting: '#38bdf8',    // cyan
  nodeVisited: '#6366f1',    // indigo
  nodePath: '#34d399',    // green
  nodeStart: '#fbbf24',    // amber

  edgeConsidering: '#fbbf24',
  edgeVisited: '#6366f1',
  edgePath: '#34d399',
  edgeRejected: '#ef4444',

  distLabel: '#fbbf24',

  glowCyan: 'rgba(56, 189, 248, ',
  glowMagenta: 'rgba(244, 114, 182, ',
  glowGreen: 'rgba(52, 211, 153, ',
  glowIndigo: 'rgba(99, 102, 241, ',
  glowAmber: 'rgba(251, 191, 36, ',
};

function getThemeColors() {
  const s = getComputedStyle(document.documentElement);
  const v = (name) => s.getPropertyValue(name).trim();
  return {
    bg: v('--canvas-bg') || '#0a0e1a',
    gridLine: v('--canvas-grid-line') || 'rgba(56,189,248,0.035)',
    gridDot: v('--canvas-grid-dot') || 'rgba(56,189,248,0.12)',
    gridDotMajor: v('--canvas-grid-dot-major') || 'rgba(56,189,248,0.22)',
    nodeDefault: v('--canvas-node') || '#1e293b',
    nodeGrad: v('--canvas-node-grad') || '#283348',
    nodeStroke: v('--canvas-stroke') || '#334155',
    edgeDefault: v('--canvas-edge') || '#334155',
    text: v('--canvas-text') || '#e2e8f0',
    textDim: v('--canvas-text-dim') || '#64748b',
    weight: v('--canvas-weight') || '#94a3b8',
    pillBg: v('--canvas-pill-bg') || 'rgba(10,14,26,0.85)',
    labelOnState: v('--canvas-label-on-state') || '#fff',
  };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = window.devicePixelRatio || 1;
    this.animTime = 0;
    this.themeColors = getThemeColors();
    this.resize();

    window.addEventListener('resize', () => this.resize());
  }

  refreshTheme() {
    this.themeColors = getThemeColors();
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = this.width * this.dpr;
    this.canvas.height = this.height * this.dpr;
    this.canvas.style.width = this.width + 'px';
    this.canvas.style.height = this.height + 'px';
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  clear() {
    this.ctx.fillStyle = this.themeColors.bg;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  drawGrid() {
    const ctx = this.ctx;
    const TC = this.themeColors;
    const spacing = 28;
    const majorEvery = 5; // every 5th line is "major"

    // ── Layer 1: Grid lines ──
    ctx.strokeStyle = TC.gridLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = spacing; x < this.width; x += spacing) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
    }
    for (let y = spacing; y < this.height; y += spacing) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
    }
    ctx.stroke();

    // ── Layer 2: Intersection dots ──
    let ix = 0;
    for (let x = spacing; x < this.width; x += spacing) {
      ix++;
      let iy = 0;
      for (let y = spacing; y < this.height; y += spacing) {
        iy++;
        const isMajor = (ix % majorEvery === 0) && (iy % majorEvery === 0);
        ctx.beginPath();
        ctx.arc(x, y, isMajor ? 1.8 : 1, 0, Math.PI * 2);
        ctx.fillStyle = isMajor ? TC.gridDotMajor : TC.gridDot;
        ctx.fill();
      }
    }
  }

  drawEdge(edge, directed, time) {
    const ctx = this.ctx;
    const TC = this.themeColors;
    const SC = STATE_COLORS;
    const { source, target, state, weight } = edge;

    edge.glowIntensity += (edge.targetGlowIntensity - edge.glowIntensity) * 0.1;

    const sx = source.x, sy = source.y;
    const tx = target.x, ty = target.y;
    const angle = Math.atan2(ty - sy, tx - sx);

    const endX = tx - Math.cos(angle) * target.radius;
    const endY = ty - Math.sin(angle) * target.radius;
    const startX = sx + Math.cos(angle) * source.radius;
    const startY = sy + Math.sin(angle) * source.radius;

    let color = TC.edgeDefault;
    let lineWidth = 2;
    let glowColor = null;

    switch (state) {
      case 'considering':
        color = SC.edgeConsidering; lineWidth = 3;
        glowColor = SC.glowAmber; edge.targetGlowIntensity = 0.6;
        break;
      case 'visited':
        color = SC.edgeVisited; lineWidth = 2.5;
        glowColor = SC.glowIndigo; edge.targetGlowIntensity = 0.4;
        break;
      case 'path':
        color = SC.edgePath; lineWidth = 3.5;
        glowColor = SC.glowGreen; edge.targetGlowIntensity = 0.7;
        break;
      case 'rejected':
        color = SC.edgeRejected; lineWidth = 2;
        edge.targetGlowIntensity = 0;
        break;
      default:
        edge.targetGlowIntensity = 0;
    }

    // Glow effect
    if (glowColor && edge.glowIntensity > 0.01) {
      ctx.save();
      ctx.shadowColor = glowColor + '0.8)';
      ctx.shadowBlur = 16 * edge.glowIntensity;
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth + 2;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.restore();
    }

    // Main line
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Arrow head
    if (directed) {
      const arrowLen = 12, arrowAngle = 0.4;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(endX, endY);
      ctx.lineTo(endX - arrowLen * Math.cos(angle - arrowAngle), endY - arrowLen * Math.sin(angle - arrowAngle));
      ctx.lineTo(endX - arrowLen * Math.cos(angle + arrowAngle), endY - arrowLen * Math.sin(angle + arrowAngle));
      ctx.closePath();
      ctx.fill();
    }

    // Weight label
    if (weight !== 1 || true) {
      const mx = (sx + tx) / 2;
      const my = (sy + ty) / 2;
      const perpX = -Math.sin(angle) * 16;
      const perpY = Math.cos(angle) * 16;

      ctx.font = '600 12px Inter, sans-serif';
      const text = String(weight);
      const tw = ctx.measureText(text).width + 10;

      // Pill background
      ctx.fillStyle = TC.pillBg;
      roundRect(ctx, mx + perpX - tw / 2, my + perpY - 9, tw, 18, 9);
      ctx.fill();

      ctx.fillStyle = state === 'default' ? TC.weight : color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, mx + perpX, my + perpY);
    }
  }

  drawNode(node, time) {
    const ctx = this.ctx;
    const TC = this.themeColors;
    const SC = STATE_COLORS;
    const { x, y, radius, label, state } = node;

    node.glowIntensity += (node.targetGlowIntensity - node.glowIntensity) * 0.1;

    let fillColor = TC.nodeDefault;
    let strokeColor = TC.nodeStroke;
    let glowColor = null;
    let pulseScale = 1;

    switch (state) {
      case 'current':
        fillColor = SC.nodeCurrent; strokeColor = SC.nodeCurrent;
        glowColor = SC.glowMagenta; node.targetGlowIntensity = 1;
        pulseScale = 1 + Math.sin(time * 4) * 0.06;
        break;
      case 'visiting':
        fillColor = SC.nodeVisiting; strokeColor = SC.nodeVisiting;
        glowColor = SC.glowCyan; node.targetGlowIntensity = 0.7;
        break;
      case 'visited':
        fillColor = SC.nodeVisited; strokeColor = SC.nodeVisited;
        glowColor = SC.glowIndigo; node.targetGlowIntensity = 0.4;
        break;
      case 'path':
        fillColor = SC.nodePath; strokeColor = SC.nodePath;
        glowColor = SC.glowGreen; node.targetGlowIntensity = 0.8;
        pulseScale = 1 + Math.sin(time * 3) * 0.04;
        break;
      case 'start':
        fillColor = SC.nodeStart; strokeColor = SC.nodeStart;
        glowColor = SC.glowAmber; node.targetGlowIntensity = 0.6;
        break;
      default:
        node.targetGlowIntensity = 0;
    }

    const r = radius * pulseScale;

    // Outer glow
    if (glowColor && node.glowIntensity > 0.01) {
      ctx.save();
      ctx.shadowColor = glowColor + '0.7)';
      ctx.shadowBlur = 24 * node.glowIntensity;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = glowColor + '0.15)';
      ctx.fill();
      ctx.restore();
    }

    // Node body
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    if (state === 'default') {
      grad.addColorStop(0, TC.nodeGrad);
      grad.addColorStop(1, TC.nodeDefault);
    } else {
      grad.addColorStop(0, fillColor);
      grad.addColorStop(1, shadeColor(fillColor, -30));
    }
    ctx.fillStyle = grad;
    ctx.fill();

    // Stroke
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = state === 'default' ? 2 : 2.5;
    ctx.stroke();

    // Label
    ctx.font = '700 13px Inter, sans-serif';
    ctx.fillStyle = state === 'default' ? TC.text : TC.labelOnState;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y);

    // Distance label
    if (node.distanceLabel !== null) {
      ctx.font = '600 10px JetBrains Mono, monospace';
      ctx.fillStyle = SC.distLabel;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const dlText = node.distanceLabel === Infinity ? '∞' : String(node.distanceLabel);
      ctx.fillText(`d=${dlText}`, x, y + radius + 14);
    }
  }

  drawEdgePreview(from, toX, toY) {
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(toX, toY);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  render(graph, time, edgePreview = null) {
    this.animTime = time;
    this.clear();
    this.drawGrid();

    for (const edge of graph.edges) {
      this.drawEdge(edge, graph.directed, time);
    }

    if (edgePreview) {
      this.drawEdgePreview(edgePreview.from, edgePreview.x, edgePreview.y);
    }

    for (const node of graph.nodes) {
      this.drawNode(node, time);
    }
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function shadeColor(color, percent) {
  const num = parseInt(color.replace('#', ''), 16);
  const amt = Math.round(2.55 * percent);
  const R = Math.max(0, Math.min(255, (num >> 16) + amt));
  const G = Math.max(0, Math.min(255, ((num >> 8) & 0x00FF) + amt));
  const B = Math.max(0, Math.min(255, (num & 0x0000FF) + amt));
  return `rgb(${R},${G},${B})`;
}
