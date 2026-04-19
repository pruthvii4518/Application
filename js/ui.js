// ─── UI Controller ────────────────────────────────────────────────────────────

import { ALGORITHMS } from './algorithms.js';

export class UI {
  constructor(app) {
    this.app = app;

    // Cache DOM
    this.algorithmSelect = document.getElementById('algorithm-select');
    this.btnStart = document.getElementById('btn-start');
    this.btnPause = document.getElementById('btn-pause');
    this.btnStep = document.getElementById('btn-step');
    this.btnReset = document.getElementById('btn-reset');
    this.speedSlider = document.getElementById('speed-slider');
    this.speedValue = document.getElementById('speed-value');
    this.toggleDirected = document.getElementById('toggle-directed');
    this.toggleWeighted = document.getElementById('toggle-weighted');
    this.btnClear = document.getElementById('btn-clear');
    this.pseudocodeEl = document.getElementById('pseudocode-lines');
    this.stepMsgEl = document.getElementById('step-message');
    this.dsNameEl = document.getElementById('ds-name');
    this.dsItemsEl = document.getElementById('ds-items');
    this.algoNameEl = document.getElementById('algo-info-name');
    this.algoCategoryEl = document.getElementById('algo-info-category');
    this.algoDescEl = document.getElementById('algo-info-desc');
    this.algoTimeEl = document.getElementById('algo-time');
    this.algoSpaceEl = document.getElementById('algo-space');
    this.statusBadge = document.getElementById('status-badge');
    this.nodeCountEl = document.getElementById('node-count');
    this.edgeCountEl = document.getElementById('edge-count');
    this.weightModal = document.getElementById('weight-modal');
    this.weightInput = document.getElementById('weight-input');
    this.weightConfirm = document.getElementById('weight-confirm');
    this.weightCancel = document.getElementById('weight-cancel');
    this.labelModal = document.getElementById('label-modal');
    this.labelInput = document.getElementById('label-input');
    this.labelConfirm = document.getElementById('label-confirm');
    this.labelCancel = document.getElementById('label-cancel');
    this.instructionEl = document.getElementById('canvas-instruction');

    this.bindEvents();
    this.updateAlgoInfo();
    this.updateStatus('idle');
  }

  bindEvents() {
    this.algorithmSelect.addEventListener('change', () => this.updateAlgoInfo());

    this.btnStart.addEventListener('click', () => this.app.startAlgorithm());
    this.btnPause.addEventListener('click', () => this.app.togglePause());
    this.btnStep.addEventListener('click', () => this.app.stepAlgorithm());
    this.btnReset.addEventListener('click', () => this.app.resetAlgorithm());
    this.btnClear.addEventListener('click', () => this.app.clearGraph());

    this.speedSlider.addEventListener('input', () => {
      const val = parseInt(this.speedSlider.value);
      this.speedValue.textContent = `${val}ms`;
      this.app.speed = val;
    });

    this.toggleDirected.addEventListener('change', () => {
      this.app.graph.directed = this.toggleDirected.checked;
    });

    this.toggleWeighted.addEventListener('change', () => {
      this.app.graph.weighted = this.toggleWeighted.checked;
    });

    // Preset tags
    document.querySelectorAll('[data-preset]').forEach(btn => {
      btn.addEventListener('click', () => this.app.loadPreset(btn.dataset.preset));
    });

    // Weight modal
    this.weightConfirm.addEventListener('click', () => this.confirmWeight());
    this.weightCancel.addEventListener('click', () => this.cancelWeight());
    this.weightInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.confirmWeight();
      if (e.key === 'Escape') this.cancelWeight();
    });

    // Label modal
    this.labelConfirm.addEventListener('click', () => this.confirmLabel());
    this.labelCancel.addEventListener('click', () => this.cancelLabel());
    this.labelInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.confirmLabel();
      if (e.key === 'Escape') this.cancelLabel();
    });
  }

  getSelectedAlgorithm() {
    return this.algorithmSelect.value;
  }

  getAlgorithm() {
    return ALGORITHMS[this.getSelectedAlgorithm()];
  }

  updateAlgoInfo() {
    const algo = this.getAlgorithm();
    if (!algo) return;

    if (this.algoNameEl) this.algoNameEl.textContent = algo.name;
    if (this.algoCategoryEl) this.algoCategoryEl.textContent = algo.category;
    if (this.algoDescEl) this.algoDescEl.textContent = algo.description;
    if (this.algoTimeEl) this.algoTimeEl.textContent = algo.timeComplexity || '';
    if (this.algoSpaceEl) this.algoSpaceEl.textContent = algo.spaceComplexity || '';

    // Pseudocode
    this.pseudocodeEl.innerHTML = '';
    algo.pseudocode.forEach((line, i) => {
      const div = document.createElement('div');
      div.className = 'pseudo-line';
      div.dataset.line = i;
      div.textContent = line;
      this.pseudocodeEl.appendChild(div);
    });

    // Instruction hint
    if (this.instructionEl) {
      this.instructionEl.textContent = algo.needsStart
        ? 'Select a start node, then press Play'
        : 'Press Play to run the algorithm';
    }

    // Auto-toggle directed for topo sort
    if (algo.needsDirected) {
      this.toggleDirected.checked = true;
      this.app.graph.directed = true;
    }
  }

  updatePseudocodeLine(lineIdx) {
    document.querySelectorAll('.pseudo-line').forEach(el => el.classList.remove('active'));
    if (lineIdx >= 0) {
      const el = document.querySelector(`.pseudo-line[data-line="${lineIdx}"]`);
      if (el) {
        el.classList.add('active');
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }

  updateStepMessage(msg) {
    this.stepMsgEl.textContent = msg;
    this.stepMsgEl.classList.add('flash');
    setTimeout(() => this.stepMsgEl.classList.remove('flash'), 300);
  }

  updateDataStructure(ds) {
    if (!ds) {
      this.dsNameEl.textContent = '—';
      this.dsItemsEl.innerHTML = '<span class="ds-empty">Empty</span>';
      return;
    }
    this.dsNameEl.textContent = ds.name;
    this.dsItemsEl.innerHTML = ds.items.length === 0
      ? '<span class="ds-empty">Empty</span>'
      : ds.items.map(item => `<span class="ds-item">${item}</span>`).join('');
  }

  updateStatus(status) {
    this.statusBadge.textContent = status === 'select-start' ? 'Pick Start' :
      status.charAt(0).toUpperCase() + status.slice(1);
    this.statusBadge.className = 'status-badge status-' + status;

    const isRunning = status === 'running';
    const isPaused = status === 'paused';
    const isIdle = status === 'idle';

    this.btnStart.disabled = isRunning || isPaused;
    this.btnPause.disabled = !isRunning && !isPaused;
    this.btnStep.disabled = !isPaused && !isIdle;
    this.btnReset.disabled = isIdle;
    this.btnPause.textContent = isPaused ? '▶ Resume' : '⏸ Pause';
    this.algorithmSelect.disabled = isRunning || isPaused;

    if (status === 'select-start') {
      this.instructionEl.textContent = '👆 Click a node to select the start vertex';
      this.instructionEl.classList.add('highlight');
    } else {
      this.instructionEl.classList.remove('highlight');
    }
  }

  updateCounts(nodeCount, edgeCount) {
    this.nodeCountEl.textContent = nodeCount;
    this.edgeCountEl.textContent = edgeCount;
  }

  // ─── Weight Modal ───────────────────────────────────────────────

  _weightResolve = null;

  showWeightModal() {
    this.weightModal.classList.add('visible');
    this.weightInput.value = '1';
    this.weightInput.focus();
    this.weightInput.select();
    return new Promise(resolve => { this._weightResolve = resolve; });
  }

  confirmWeight() {
    const val = parseInt(this.weightInput.value);
    this.weightModal.classList.remove('visible');
    if (this._weightResolve) { this._weightResolve(isNaN(val) ? 1 : val); this._weightResolve = null; }
  }

  cancelWeight() {
    this.weightModal.classList.remove('visible');
    if (this._weightResolve) { this._weightResolve(null); this._weightResolve = null; }
  }

  // ─── Label Modal ───────────────────────────────────────────────

  _labelResolve = null;

  showLabelModal(currentLabel) {
    this.labelModal.classList.add('visible');
    this.labelInput.value = currentLabel || '';
    this.labelInput.focus();
    this.labelInput.select();
    return new Promise(resolve => { this._labelResolve = resolve; });
  }

  confirmLabel() {
    const val = this.labelInput.value.trim();
    this.labelModal.classList.remove('visible');
    if (this._labelResolve) { this._labelResolve(val === '' ? null : val); this._labelResolve = null; }
  }

  cancelLabel() {
    this.labelModal.classList.remove('visible');
    if (this._labelResolve) { this._labelResolve(null); this._labelResolve = null; }
  }
}
