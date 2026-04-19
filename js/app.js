// ─── Main Application ─────────────────────────────────────────────────────────

import { Graph, Node } from './graph.js';
import { Renderer } from './renderer.js';
import { ALGORITHMS } from './algorithms.js';
import { UI } from './ui.js';

class App {
  constructor() {
    this.canvas = document.getElementById('graph-canvas');
    this.graph = new Graph();
    this.renderer = new Renderer(this.canvas);
    this.ui = new UI(this);

    // Algorithm state
    this.generator = null;
    this.isRunning = false;
    this.isPaused = false;
    this.speed = parseInt(document.getElementById('speed-slider').value);
    this.lastStepTime = 0;
    this.startNode = null;
    this.mode = 'idle';

    // Interaction state
    this.draggingNode = null;
    this.edgeFromNode = null;
    this.mouseX = 0;
    this.mouseY = 0;
    this.isCreatingEdge = false;

    // Touch state
    this.isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.touchStartTime = 0;
    this.touchStartPos = null;
    this.touchMoved = false;
    this.longPressTimer = null;
    this.tapNodeForEdge = null;

    this.initTheme();
    this.bindCanvasEvents();
    this.bindMobileControls();
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);

    // Load default preset
    this.loadPreset('tree');
  }

  // ─── Theme ──────────────────────────────────────────────────────

  initTheme() {
    const saved = localStorage.getItem('graphviz-theme') || 'dark';
    this.setTheme(saved);

    // Bind both desktop and mobile toggle buttons
    const desktopBtn = document.getElementById('btn-theme-desktop');
    const mobileBtn = document.getElementById('btn-theme-mobile');

    const handler = () => this.toggleTheme();
    if (desktopBtn) desktopBtn.addEventListener('click', handler);
    if (mobileBtn) mobileBtn.addEventListener('click', handler);
  }

  setTheme(theme) {
    this.currentTheme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('graphviz-theme', theme);

    // Update meta theme color
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'light' ? '#f1f5f9' : '#06090f';

    // Update toggle button icons
    const icon = theme === 'light' ? '🌙' : '☀';
    const desktopBtn = document.getElementById('btn-theme-desktop');
    const mobileBtn = document.getElementById('btn-theme-mobile');
    if (desktopBtn) desktopBtn.textContent = icon;
    if (mobileBtn) mobileBtn.textContent = icon;

    // Refresh canvas renderer colors
    if (this.renderer) {
      this.renderer.refreshTheme();
    }
  }

  toggleTheme() {
    this.setTheme(this.currentTheme === 'dark' ? 'light' : 'dark');
  }

  // ─── Canvas Events ──────────────────────────────────────────────

  bindCanvasEvents() {
    // Mouse events (desktop)
    this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
    this.canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
    this.canvas.addEventListener('mouseup', (e) => this.onMouseUp(e));
    this.canvas.addEventListener('contextmenu', (e) => this.onContextMenu(e));
    this.canvas.addEventListener('dblclick', (e) => this.onDblClick(e));

    // Touch events (mobile)
    this.canvas.addEventListener('touchstart', (e) => this.onTouchStart(e), { passive: false });
    this.canvas.addEventListener('touchmove', (e) => this.onTouchMove(e), { passive: false });
    this.canvas.addEventListener('touchend', (e) => this.onTouchEnd(e), { passive: false });
    this.canvas.addEventListener('touchcancel', () => this.onTouchCancel());
  }

  bindMobileControls() {
    // Panel toggle
    const toggleBtn = document.getElementById('btn-panel-toggle');
    const sidebar = document.getElementById('sidebar');

    // Create backdrop
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'sheet-backdrop';
    document.body.appendChild(this.backdrop);

    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => this.togglePanel());
    }

    this.backdrop.addEventListener('click', () => this.closePanel());

    // Mobile FAB buttons
    const fabStart = document.getElementById('btn-start-fab');
    const fabPause = document.getElementById('btn-pause-fab');
    const fabStep = document.getElementById('btn-step-fab');
    const fabReset = document.getElementById('btn-reset-fab');

    if (fabStart) fabStart.addEventListener('click', () => this.startAlgorithm());
    if (fabPause) fabPause.addEventListener('click', () => this.togglePause());
    if (fabStep) fabStep.addEventListener('click', () => this.stepAlgorithm());
    if (fabReset) fabReset.addEventListener('click', () => this.resetAlgorithm());

    // Mobile speed slider sync
    const speedMobile = document.getElementById('speed-slider-mobile');
    const speedValMobile = document.getElementById('speed-value-mobile');
    if (speedMobile) {
      speedMobile.addEventListener('input', () => {
        const val = parseInt(speedMobile.value);
        speedValMobile.textContent = `${val}ms`;
        this.speed = val;
        // Sync desktop slider
        const desktopSlider = document.getElementById('speed-slider');
        if (desktopSlider) desktopSlider.value = val;
        const desktopVal = document.getElementById('speed-value');
        if (desktopVal) desktopVal.textContent = `${val}ms`;
      });
    }
  }

  togglePanel() {
    const sidebar = document.getElementById('sidebar');
    const isOpen = sidebar.classList.contains('open');
    if (isOpen) {
      this.closePanel();
    } else {
      sidebar.classList.add('open');
      this.backdrop.classList.add('visible');
    }
  }

  closePanel() {
    document.getElementById('sidebar').classList.remove('open');
    this.backdrop.classList.remove('visible');
  }

  getCanvasPos(e) {
    const rect = this.canvas.getBoundingClientRect();
    if (e.touches) {
      return { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top };
    }
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  getCanvasPosFromTouch(touch) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
  }

  // ─── Mouse Events (Desktop) ─────────────────────────────────────

  onMouseDown(e) {
    if (e.button !== 0) return;
    const { x, y } = this.getCanvasPos(e);
    const node = this.graph.getNodeAt(x, y);

    if (this.mode === 'select-start' && node) {
      this.selectStartNode(node);
      return;
    }

    if (this.isRunning || this.isPaused) return;

    if (node) {
      if (e.shiftKey) {
        this.isCreatingEdge = true;
        this.edgeFromNode = node;
      } else {
        this.draggingNode = node;
      }
    } else {
      this.graph.addNode(x, y);
      this.updateCounts();
    }
  }

  onMouseMove(e) {
    const { x, y } = this.getCanvasPos(e);
    this.mouseX = x;
    this.mouseY = y;

    if (this.draggingNode) {
      this.draggingNode.x = x;
      this.draggingNode.y = y;
    }

    const node = this.graph.getNodeAt(x, y);
    if (node) {
      this.canvas.style.cursor = this.mode === 'select-start' ? 'crosshair' :
        (e.shiftKey ? 'crosshair' : 'grab');
    } else {
      this.canvas.style.cursor = this.mode === 'select-start' ? 'crosshair' : 'default';
    }
  }

  onMouseUp(e) {
    if (this.isCreatingEdge && this.edgeFromNode) {
      const { x, y } = this.getCanvasPos(e);
      const targetNode = this.graph.getNodeAt(x, y);
      if (targetNode && targetNode !== this.edgeFromNode) {
        this.createEdge(this.edgeFromNode, targetNode);
      }
    }
    this.draggingNode = null;
    this.isCreatingEdge = false;
    this.edgeFromNode = null;
  }

  onContextMenu(e) {
    e.preventDefault();
    if (this.isRunning || this.isPaused) return;
    const { x, y } = this.getCanvasPos(e);
    const node = this.graph.getNodeAt(x, y);
    if (node) {
      if (this.startNode === node) this.startNode = null;
      this.graph.removeNode(node);
      this.updateCounts();
      return;
    }
    const edge = this.graph.getEdgeAt(x, y);
    if (edge) { this.graph.removeEdge(edge); this.updateCounts(); }
  }

  onDblClick(e) {
    if (this.isRunning || this.isPaused) return;
    const { x, y } = this.getCanvasPos(e);
    
    // Check node first (drawn on top)
    const node = this.graph.getNodeAt(x, y);
    if (node) {
      this.editNodeLabel(node);
      return;
    }

    const edge = this.graph.getEdgeAt(x, y);
    if (edge) this.editEdgeWeight(edge);
  }

  // ─── Touch Events (Mobile) ──────────────────────────────────────

  onTouchStart(e) {
    e.preventDefault();
    if (e.touches.length !== 1) return;

    const touch = e.touches[0];
    const pos = this.getCanvasPosFromTouch(touch);
    this.touchStartPos = pos;
    this.touchStartTime = Date.now();
    this.touchMoved = false;
    this.mouseX = pos.x;
    this.mouseY = pos.y;

    const node = this.graph.getNodeAt(pos.x, pos.y);

    // Start long press timer for deletion
    this.longPressTimer = setTimeout(() => {
      if (!this.touchMoved && !this.isRunning && !this.isPaused) {
        this.handleLongPress(pos);
      }
    }, 500);

    if (this.mode === 'select-start' && node) {
      clearTimeout(this.longPressTimer);
      this.selectStartNode(node);
      return;
    }

    if (this.isRunning || this.isPaused) return;

    if (node) {
      this.draggingNode = node;
    }
  }

  onTouchMove(e) {
    e.preventDefault();
    if (e.touches.length !== 1) return;

    const pos = this.getCanvasPosFromTouch(e.touches[0]);
    this.mouseX = pos.x;
    this.mouseY = pos.y;

    const dx = pos.x - this.touchStartPos.x;
    const dy = pos.y - this.touchStartPos.y;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
      this.touchMoved = true;
      clearTimeout(this.longPressTimer);
    }

    if (this.draggingNode && this.touchMoved) {
      this.draggingNode.x = pos.x;
      this.draggingNode.y = pos.y;
    }
  }

  onTouchEnd(e) {
    e.preventDefault();
    clearTimeout(this.longPressTimer);

    const elapsed = Date.now() - this.touchStartTime;
    const pos = this.touchStartPos;
    if (!pos) return;

    // Only process taps (not drags)
    if (!this.touchMoved && elapsed < 400) {
      const now = Date.now();
      let isDoubleTap = false;
      if (this.lastTapTime && (now - this.lastTapTime < 300) && this.lastTapPos) {
        const dist = Math.hypot(pos.x - this.lastTapPos.x, pos.y - this.lastTapPos.y);
        if (dist < 30) {
          isDoubleTap = true;
        }
      }
      this.lastTapTime = now;
      this.lastTapPos = pos;

      const node = this.graph.getNodeAt(pos.x, pos.y);
      const edge = this.graph.getEdgeAt(pos.x, pos.y);

      if (this.isRunning || this.isPaused) {
        // Do nothing during algorithm run
      } else if (isDoubleTap) {
        this.lastTapTime = 0; // consume double tap
        if (node) {
          this.editNodeLabel(node);
          // Clean up any edge creation state triggered by the first tap
          if (this.tapNodeForEdge) {
            this.tapNodeForEdge.state = 'default';
            this.tapNodeForEdge = null;
            this.isCreatingEdge = false;
            this.edgeFromNode = null;
          }
        } else if (edge) {
          this.editEdgeWeight(edge);
        }
      } else if (this.tapNodeForEdge) {
        // Second tap: complete edge creation
        if (node && node !== this.tapNodeForEdge) {
          this.createEdge(this.tapNodeForEdge, node);
          this.tapNodeForEdge.state = 'default';
        } else {
          // Cancelled — tapped empty space or same node
          this.tapNodeForEdge.state = 'default';
        }
        this.tapNodeForEdge = null;
        this.isCreatingEdge = false;
        this.edgeFromNode = null;
      } else if (node) {
        // First tap on a node — start edge creation mode
        this.tapNodeForEdge = node;
        this.edgeFromNode = node;
        this.isCreatingEdge = true;
        node.state = 'current'; // visual feedback
        this.ui.updateStepMessage(`Tap another node to create edge from ${node.label}`);
      } else {
        // Tap on empty space — add node
        this.graph.addNode(pos.x, pos.y);
        this.updateCounts();
      }
    }

    this.draggingNode = null;
    this.touchStartPos = null;
  }

  onTouchCancel() {
    clearTimeout(this.longPressTimer);
    this.draggingNode = null;
    this.isCreatingEdge = false;
    this.edgeFromNode = null;
    this.tapNodeForEdge = null;
    this.touchStartPos = null;
  }

  handleLongPress(pos) {
    // Vibrate for haptic feedback (if supported)
    if (navigator.vibrate) navigator.vibrate(30);

    const node = this.graph.getNodeAt(pos.x, pos.y);
    if (node) {
      if (this.startNode === node) this.startNode = null;
      this.graph.removeNode(node);
      this.updateCounts();
      this.ui.updateStepMessage(`Deleted node ${node.label}`);
      return;
    }
    const edge = this.graph.getEdgeAt(pos.x, pos.y);
    if (edge) {
      this.graph.removeEdge(edge);
      this.updateCounts();
      this.ui.updateStepMessage('Deleted edge');
    }
  }

  // ─── Shared Helpers ─────────────────────────────────────────────

  selectStartNode(node) {
    this.startNode = node;
    this.graph.resetStates();
    node.state = 'start';
    this.mode = 'idle';
    this.ui.updateStatus('idle');
    this.ui.instructionEl.textContent = `Start: ${node.label} — Press Play`;
  }

  async createEdge(from, to) {
    let weight = 1;
    if (this.graph.weighted) {
      weight = await this.ui.showWeightModal();
      if (weight === null) return;
    }
    this.graph.addEdge(from, to, weight);
    this.updateCounts();
  }

  async editEdgeWeight(edge) {
    const weight = await this.ui.showWeightModal();
    if (weight !== null) edge.weight = weight;
  }

  async editNodeLabel(node) {
    const label = await this.ui.showLabelModal(node.label);
    if (label !== null) {
      node.label = label;
      this.renderer.render(this.graph, performance.now() / 1000);
    }
  }

  updateCounts() {
    this.ui.updateCounts(this.graph.nodes.length, this.graph.edges.length);
  }

  // ─── Algorithm Control ──────────────────────────────────────────

  startAlgorithm() {
    const algoKey = this.ui.getSelectedAlgorithm();
    const algo = ALGORITHMS[algoKey];
    if (!algo) return;

    if (algo.needsDirected && !this.graph.directed) {
      this.graph.directed = true;
      this.ui.toggleDirected.checked = true;
    }

    if (algo.needsStart && !this.startNode) {
      this.mode = 'select-start';
      this.ui.updateStatus('select-start');
      this.closePanel();
      return;
    }

    if (this.graph.nodes.length === 0) {
      this.ui.updateStepMessage('⚠ Add some nodes first!');
      return;
    }

    this.graph.resetStates();
    if (this.startNode) this.startNode.state = 'start';

    const gen = algo.run(this.graph, this.startNode);
    this.steps = [];
    for (const step of gen) {
      this.steps.push(step);
    }
    this.currentStepIndex = 0;

    this.isRunning = true;
    this.isPaused = false;
    this.mode = 'running';
    this.lastStepTime = performance.now();
    this.ui.updateStatus('running');
    this.updateMobileFabs();
    this.closePanel();
  }

  togglePause() {
    if (this.isRunning) {
      this.isRunning = false;
      this.isPaused = true;
      this.mode = 'paused';
      this.ui.updateStatus('paused');
    } else if (this.isPaused) {
      this.isRunning = true;
      this.isPaused = false;
      this.mode = 'running';
      this.lastStepTime = performance.now();
      this.ui.updateStatus('running');
    }
    this.updateMobileFabs();
  }

  stepAlgorithm() {
    if (!this.steps) {
      this.startAlgorithm();
      if (this.steps) {
        this.isRunning = false;
        this.isPaused = true;
        this.mode = 'paused';
        this.ui.updateStatus('paused');
        this.executeStep();
      }
      return;
    }
    if (this.isPaused) this.executeStep();
    this.updateMobileFabs();
  }

  resetAlgorithm() {
    this.steps = null;
    this.currentStepIndex = 0;
    this.generator = null;
    this.isRunning = false;
    this.isPaused = false;
    this.mode = 'idle';
    this.graph.resetStates();
    this.tapNodeForEdge = null;
    this.isCreatingEdge = false;
    this.edgeFromNode = null;
    this.ui.updateStatus('idle');
    this.ui.updateStepMessage('Ready');
    this.ui.updateDataStructure(null);
    this.ui.updatePseudocodeLine(-1);
    this.ui.updateAlgoInfo();
    this.updateMobileFabs();
  }

  clearGraph() {
    this.resetAlgorithm();
    this.graph.clear();
    this.startNode = null;
    this.updateCounts();
  }

  loadPreset(type) {
    this.resetAlgorithm();
    const cx = this.renderer.width / 2;
    const cy = this.renderer.height / 2;
    const preset = Graph.createPreset(type, cx, cy);

    this.graph.nodes = preset.nodes;
    this.graph.edges = preset.edges;
    this.graph.directed = preset.directed;
    this.ui.toggleDirected.checked = this.graph.directed;
    Node.nextId = this.graph.nodes.length;
    this.startNode = null;
    this.updateCounts();
  }

  updateMobileFabs() {
    const startFab = document.getElementById('btn-start-fab');
    const pauseFab = document.getElementById('btn-pause-fab');
    const stepFab = document.getElementById('btn-step-fab');
    const resetFab = document.getElementById('btn-reset-fab');
    if (!startFab) return;

    const isRunning = this.isRunning;
    const isPaused = this.isPaused;
    const isIdle = this.mode === 'idle';

    startFab.disabled = isRunning || isPaused;
    pauseFab.disabled = !isRunning && !isPaused;
    stepFab.disabled = !isPaused && !isIdle;
    resetFab.disabled = isIdle;
    pauseFab.textContent = isPaused ? '▶' : '⏸';
  }

  executeStep() {
    if (!this.steps || this.currentStepIndex >= this.steps.length) {
      this.isRunning = false;
      this.isPaused = false;
      this.mode = 'complete';
      this.ui.updateStatus('complete');
      this.updateMobileFabs();
      return;
    }

    const step = this.steps[this.currentStepIndex++];

    if (step.nodeStates) {
      for (const [id, state] of Object.entries(step.nodeStates)) {
        const node = this.graph.nodes.find(n => n.id === parseInt(id));
        if (node) {
          node.state = state;
          node.targetGlowIntensity = state === 'current' ? 1 : 0.6;
        }
      }
    }

    if (step.edgeStates) {
      for (const [, state] of Object.entries(step.edgeStates)) {
        if (step.edge) {
          step.edge.state = state;
          step.edge.targetGlowIntensity = state === 'path' ? 1 : 0.5;
        }
      }
    }

    if (step.distanceLabels) {
      for (const [id, label] of Object.entries(step.distanceLabels)) {
        const node = this.graph.nodes.find(n => n.id === parseInt(id));
        if (node) node.distanceLabel = label;
      }
    }

    if (step.message) {
      const msgHtml = `<strong style="color:var(--accent)">[${this.currentStepIndex}/${this.steps.length}]</strong> ${step.message}`;
      this.ui.updateStepMessage(msgHtml, true);
    }
    
    if (step.dataStructure) this.ui.updateDataStructure(step.dataStructure);
    if (step.line !== undefined) this.ui.updatePseudocodeLine(step.line);
  }

  // ─── Animation Loop ─────────────────────────────────────────────

  animate(time) {
    const t = time / 1000;

    if (this.isRunning && this.steps) {
      if (time - this.lastStepTime >= this.speed) {
        this.executeStep();
        this.lastStepTime = time;
      }
    }

    let edgePreview = null;
    if (this.isCreatingEdge && this.edgeFromNode) {
      edgePreview = { from: this.edgeFromNode, x: this.mouseX, y: this.mouseY };
    }

    this.renderer.render(this.graph, t, edgePreview);
    requestAnimationFrame(this.animate);
  }
}

// ─── Boot ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  window.app = new App();
});
