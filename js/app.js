/**
 * BRACKETEER - Main Application Orchestrator
 * Coordinates ViewportManager, BracketTree, ProgressionEngine, EdgeRenderer, NodePhysics & TournamentStore.
 */

class NodeTournamentApp {
  constructor() {
    this.config = window.BRACKET_CONFIG;
    this.defaultParticipantCount = this.config.PARTICIPANTS.DEFAULT;
    this.participantCount = this.defaultParticipantCount;
    this.tournamentTitle = this.config.STORAGE.DEFAULT_TITLE;
    this.nodes = [];
    this.numRounds = 3;
    this.champion = null;

    // Layout Orientation & Placement (LR, RL, TB, BT)
    this.direction = this.config.DIRECTIONS[0];
    this.flipV = false;
    this.champPos = { x: 0, y: 0 };

    // Node Dimensions driven by configuration registry
    this.nodeWidth = this.config.DIMENSIONS.DEFAULT_WIDTH;
    this.nodeHeight = this.config.DIMENSIONS.DEFAULT_HEIGHT;
    this.toastEl = null;
    this.toastTimeout = null;

    // Initialize Submodules
    this.viewportManager = new ViewportManager(this);
    this.progressionEngine = new ProgressionEngine();
    this.nodePhysics = new NodePhysics();
    this.noteManager = new NodeNotes();
    this.tournamentStore = new TournamentStore(this);

    this.initDOM();
    this.initEvents();
    this.initTournament(this.participantCount);
    this.tournamentStore.renderTabs();
  }

  // Dimension & Participant Getters referencing single source of truth
  get minWidth() { return this.config.DIMENSIONS.MIN_WIDTH; }
  get maxWidth() { return this.config.DIMENSIONS.MAX_WIDTH; }
  get minHeight() { return this.config.DIMENSIONS.MIN_HEIGHT; }
  get maxHeight() { return this.config.DIMENSIONS.MAX_HEIGHT; }
  get minParticipants() { return this.config.PARTICIPANTS.MIN; }
  get maxParticipants() { return this.config.PARTICIPANTS.MAX; }
  get MIN_NODE_WIDTH() { return this.minWidth; }
  get MAX_NODE_WIDTH() { return this.maxWidth; }
  get MIN_NODE_HEIGHT() { return this.minHeight; }
  get MAX_NODE_HEIGHT() { return this.maxHeight; }

  /* ==========================================================================
     DOM CACHE & EVENT BINDINGS
     ========================================================================== */

  initDOM() {
    this.nodesLayer = document.getElementById('nodesLayer');
    this.edgesSvgLayer = document.getElementById('edgesSvgLayer');

    // Stepper & Counter
    this.inputCount = document.getElementById('inputParticipantCount');
    this.btnInc = document.getElementById('btnIncCount');
    this.btnDec = document.getElementById('btnDecCount');
    this.flyingRoundsBadge = document.getElementById('flyingRoundsBadge');

    // Floating Configuration: Node Dimensions
    this.inputNodeWidth = document.getElementById('inputNodeWidth');
    this.inputNodeHeight = document.getElementById('inputNodeHeight');

    // Apply configuration constraints to input elements dynamically
    if (this.inputNodeWidth) {
      this.inputNodeWidth.min = this.minWidth;
      this.inputNodeWidth.max = this.maxWidth;
      this.inputNodeWidth.value = this.nodeWidth;
      this.inputNodeWidth.title = `Node Width in pixels (Min: ${this.minWidth}px)`;
    }
    if (this.inputNodeHeight) {
      this.inputNodeHeight.min = this.minHeight;
      this.inputNodeHeight.max = this.maxHeight;
      this.inputNodeHeight.value = this.nodeHeight;
      this.inputNodeHeight.title = `Node Height in pixels (Min: ${this.minHeight}px)`;
    }
    if (this.inputCount) {
      this.inputCount.min = this.minParticipants;
      this.inputCount.max = this.maxParticipants;
    }

    // Initialize CSS root variables from configuration
    document.documentElement.style.setProperty('--node-width', `${this.nodeWidth}px`);
    document.documentElement.style.setProperty('--node-height', `${this.nodeHeight}px`);

    // Header Action Buttons
    this.btnClear = document.getElementById('btnClearCanvas');
    this.btnSnapAlign = document.getElementById('btnAutoLayout');
    this.btnThemeToggle = document.getElementById('btnThemeToggle');
    this.btnScoreRuleToggle = document.getElementById('btnScoreRuleToggle');
  }

  initEvents() {
    // Stepper buttons
    if (this.btnInc) {
      this.btnInc.addEventListener('click', () => {
        if (this.participantCount >= this.maxParticipants) return;
        if (confirm(`Are you sure you want to add a participant? (New total: ${this.participantCount + 1})`)) {
          this.setParticipantCount(this.participantCount + 1);
        }
      });
    }

    if (this.btnDec) {
      this.btnDec.addEventListener('click', () => {
        if (this.participantCount <= this.minParticipants) return;
        if (confirm(`Are you sure you want to remove a participant and reset the canvas? (New total: ${this.participantCount - 1})`)) {
          this.setParticipantCount(this.participantCount - 1);
        }
      });
    }

    if (this.inputCount) {
      this.inputCount.addEventListener('focus', () => this.inputCount.select());
      this.inputCount.addEventListener('change', () => this.commitCountFromInput());
      this.inputCount.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.inputCount.blur();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (this.participantCount < this.maxParticipants && confirm(`Add a participant? (New total: ${this.participantCount + 1})`)) {
            this.setParticipantCount(this.participantCount + 1);
          }
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (this.participantCount > this.minParticipants && confirm(`Remove a participant and reset canvas? (New total: ${this.participantCount - 1})`)) {
            this.setParticipantCount(this.participantCount - 1);
          }
        }
      });
    }

    // Node Dimensions (Width & Height) Live Resizing for all nodes with strict min/max validation
    if (this.inputNodeWidth) {
      const wrap = this.inputNodeWidth.closest('.flying-dim-input-wrap');
      this.inputNodeWidth.addEventListener('input', () => {
        const val = parseInt(this.inputNodeWidth.value, 10);
        if (isNaN(val) || val < this.minWidth) {
          if (wrap) wrap.classList.add('has-dim-error');
        } else {
          if (wrap) wrap.classList.remove('has-dim-error');
          const clamped = Math.min(this.maxWidth, val);
          this.setAllNodesDimensions(clamped, this.nodeHeight);
        }
      });
      this.inputNodeWidth.addEventListener('change', () => {
        let val = parseInt(this.inputNodeWidth.value, 10);
        if (wrap) wrap.classList.remove('has-dim-error');
        if (isNaN(val) || val < this.minWidth) {
          val = this.minWidth;
          this.showToast(`Minimum node width is ${this.minWidth}px`, 'warning');
        } else if (val > this.maxWidth) {
          val = this.maxWidth;
          this.showToast(`Maximum node width is ${this.maxWidth}px`, 'warning');
        }
        this.inputNodeWidth.value = val;
        this.setAllNodesDimensions(val, this.nodeHeight);
      });
    }

    if (this.inputNodeHeight) {
      const wrap = this.inputNodeHeight.closest('.flying-dim-input-wrap');
      this.inputNodeHeight.addEventListener('input', () => {
        const val = parseInt(this.inputNodeHeight.value, 10);
        if (isNaN(val) || val < this.minHeight) {
          if (wrap) wrap.classList.add('has-dim-error');
        } else {
          if (wrap) wrap.classList.remove('has-dim-error');
          const clamped = Math.min(this.maxHeight, val);
          this.setAllNodesDimensions(this.nodeWidth, clamped);
        }
      });
      this.inputNodeHeight.addEventListener('change', () => {
        let val = parseInt(this.inputNodeHeight.value, 10);
        if (wrap) wrap.classList.remove('has-dim-error');
        if (isNaN(val) || val < this.minHeight) {
          val = this.minHeight;
          this.showToast(`Minimum node height is ${this.minHeight}px`, 'warning');
        } else if (val > this.maxHeight) {
          val = this.maxHeight;
          this.showToast(`Maximum node height is ${this.maxHeight}px`, 'warning');
        }
        this.inputNodeHeight.value = val;
        this.setAllNodesDimensions(this.nodeWidth, val);
      });
    }

    // Window arrow keys when not typing
    window.addEventListener('keydown', (e) => {
      const active = document.activeElement;
      const isInput = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable);
      if (!isInput) {
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (this.participantCount < 64 && confirm(`Add a participant? (New total: ${this.participantCount + 1})`)) {
            this.setParticipantCount(this.participantCount + 1);
          }
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (this.participantCount > 2 && confirm(`Remove a participant and reset canvas? (New total: ${this.participantCount - 1})`)) {
            this.setParticipantCount(this.participantCount - 1);
          }
        }
      }
    });

    // Window mouse drag release for nodes
    window.addEventListener('mousemove', (e) => {
      if (this.nodePhysics.draggedNode) {
        this.nodePhysics.handleNodeDragMove(this, e);
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (this.nodePhysics.draggedNode) {
        this.nodePhysics.handleNodeDragEnd(this);
      }
    });

    // Header buttons
    if (this.btnClear) {
      this.btnClear.addEventListener('click', () => {
        if (confirm('Clear all participant names and reset canvas?')) {
          this.clearAllNames();
        }
      });
    }

    if (this.btnSnapAlign) {
      this.btnSnapAlign.addEventListener('click', () => {
        this.autoAlignNodes();
      });
    }

    if (this.btnThemeToggle) {
      this.btnThemeToggle.addEventListener('click', () => this.toggleTheme());
    }

    if (this.btnScoreRuleToggle) {
      this.btnScoreRuleToggle.addEventListener('click', () => {
        this.progressionEngine.toggleScoreMode(this);
      });
    }

    // Close open node dropdown menus on click outside
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.node-input-wrapper')) {
        this.progressionEngine.closeAllDropdowns();
      }
    });
  }

  commitCountFromInput() {
    let raw = this.inputCount.value.trim();
    let val = parseInt(raw, 10);
    if (isNaN(val) || val < 2) val = 2;
    if (val > 64) val = 64;

    if (val === this.participantCount) {
      this.inputCount.value = this.participantCount;
      return;
    }

    const isAdding = val > this.participantCount;
    const diff = Math.abs(val - this.participantCount);
    const promptMsg = isAdding
      ? `Are you sure you want to add ${diff} participant${diff > 1 ? 's' : ''}? (New total: ${val})`
      : `Are you sure you want to remove ${diff} participant${diff > 1 ? 's' : ''} and reset the canvas? (New total: ${val})`;

    if (confirm(promptMsg)) {
      this.setParticipantCount(val);
    } else {
      this.inputCount.value = this.participantCount;
    }
  }

  /* ==========================================================================
     LAYOUT ORIENTATIONS & NODE PLACEMENT (NO CSS ROTATE/FLIP OF CONTAINER)
     ========================================================================== */

  rotateBracket(deltaDeg) {
    const cycle = ['LR', 'TB', 'RL', 'BT'];
    let idx = cycle.indexOf(this.direction);
    if (idx === -1) idx = 0;

    const step = deltaDeg > 0 ? 1 : -1;
    this.direction = cycle[(idx + step + cycle.length) % cycle.length];

    this.reorientLayout();
  }

  toggleFlipH() {
    if (this.direction === 'LR') this.direction = 'RL';
    else if (this.direction === 'RL') this.direction = 'LR';
    else if (this.direction === 'TB') this.direction = 'BT';
    else if (this.direction === 'BT') this.direction = 'TB';

    this.reorientLayout();
  }

  toggleFlipV() {
    this.flipV = !this.flipV;
    this.reorientLayout();
  }

  reorientLayout() {
    this.champPos = BracketTree.autoAlignNodes(
      this.nodes,
      this.participantCount,
      this.numRounds,
      this.direction,
      this.flipV
    );

    EdgeRenderer.render(this);
    this.viewportManager.updateTransformButtonsUI();
    this.viewportManager.fitToScreen();
    this.tournamentStore.markModified();
  }

  /* ==========================================================================
     TOURNAMENT TREE LIFECYCLE
     ========================================================================== */

  initTournament(count) {
    if (count < 2) count = 2;
    this.participantCount = count;
    if (this.inputCount) this.inputCount.value = count;

    const { nodes, numRounds, champPos } = BracketTree.buildSingleElimTree(count, this.direction, this.flipV);
    this.nodes = nodes;
    this.numRounds = numRounds;
    this.champPos = champPos;
    this.champion = null;

    if (this.flyingRoundsBadge) {
      this.flyingRoundsBadge.textContent = `${this.numRounds} Round${this.numRounds > 1 ? 's' : ''}`;
    }

    this.progressionEngine.closeAllDropdowns();
    this.progressionEngine.updateChampionState(this);
    this.renderCanvas();
    EdgeRenderer.render(this);
  }

  setParticipantCount(newCount) {
    this.initTournament(newCount);
    const curr = this.tournamentStore.tournaments.find(t => t.id === this.tournamentStore.activeTournamentId);
    if (curr) {
      curr.participantCount = newCount;
      curr.nodes = JSON.parse(JSON.stringify(this.nodes));
      curr.direction = this.direction;
      curr.flipV = this.flipV;
    }
  }

  removeSpecificParticipantNode(node) {
    if (this.participantCount <= 2) return;

    const preserved = BracketTree.captureState(this.nodes, node.id);
    this.participantCount = this.participantCount - 1;
    if (this.inputCount) this.inputCount.value = this.participantCount;

    this.initTournament(this.participantCount);
    BracketTree.restorePreservedState(this.nodes, preserved);

    const curr = this.tournamentStore.tournaments.find(t => t.id === this.tournamentStore.activeTournamentId);
    if (curr) {
      curr.participantCount = this.participantCount;
      curr.nodes = JSON.parse(JSON.stringify(this.nodes));
      curr.direction = this.direction;
      curr.flipV = this.flipV;
    }
  }

  autoAlignNodes() {
    this.champPos = BracketTree.autoAlignNodes(
      this.nodes,
      this.participantCount,
      this.numRounds,
      this.direction,
      this.flipV
    );
    EdgeRenderer.render(this);
    this.tournamentStore.markModified();
  }

  clearAllNames() {
    this.tournamentStore.markModified();
    BracketTree.clearAllNames(this.nodes);
    this.progressionEngine.updateNodeWinnerUI(this);
    EdgeRenderer.render(this);
    this.progressionEngine.updateChampionState(this);
  }

  /* ==========================================================================
     DOM RENDERING (NODES & CHAMPION PODIUM)
     ========================================================================== */

  renderCanvas() {
    if (this.noteManager) this.noteManager.closeAllNotes();
    if (!this.nodesLayer) return;
    this.nodesLayer.innerHTML = '';

    // Render draggable bracket nodes
    this.nodes.forEach(node => {
      const el = this.createNodeElement(node);
      this.nodesLayer.appendChild(el);
    });

    // Render Champion Stage Box if finals round exists
    if (this.numRounds >= 1) {
      const finalsNodes = this.nodes.filter(n => n.round === this.numRounds - 1);
      if (finalsNodes.length === 2) {
        const champBox = document.createElement('div');
        champBox.className = 'champion-node-box';
        champBox.id = 'championStageBox';
        champBox.style.left = `${this.champPos.x}px`;
        champBox.style.top = `${this.champPos.y}px`;

        const winnerNode = finalsNodes.find(n => n.isWinner);
        const champName = winnerNode && winnerNode.name ? winnerNode.name : '';

        champBox.innerHTML = `
          <div class="champ-trophy">🏆</div>
          <div class="champ-lbl">Champion</div>
          <input type="text" 
                 class="champ-title-input" 
                 id="champTitleInput" 
                 placeholder="TBD" 
                 value="${this.escapeHtml(champName)}" 
                 title="Click or type champion name to set winner & reverse fill all rounds"
                 autocomplete="off"
                 spellcheck="false">
        `;
        this.nodesLayer.appendChild(champBox);

        const champInput = champBox.querySelector('#champTitleInput');
        if (champInput) {
          champInput.addEventListener('mousedown', (e) => e.stopPropagation());
          champInput.addEventListener('click', (e) => {
            e.stopPropagation();
            champInput.select();
          });
          champInput.addEventListener('input', () => this.tournamentStore.resetCopyButton());
          champInput.addEventListener('change', () => {
            this.progressionEngine.handleChampionNameChange(this, champInput.value.trim(), champBox, champInput);
          });
          champInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') champInput.blur();
            else if (e.key === 'Escape') {
              champInput.value = this.champion && this.champion.name ? this.champion.name : '';
              champInput.blur();
            }
          });
        }
      }
    }
  }

  createNodeElement(node) {
    const el = document.createElement('div');
    const classes = ['participant-node'];
    if (node.isWinner) classes.push('is-winner');
    el.className = classes.join(' ');
    el.id = node.id;
    el.style.left = `${node.x}px`;
    el.style.top = `${node.y}px`;
    if (node.width) el.style.width = `${node.width}px`;
    if (node.height) el.style.height = `${node.height}px`;

    const isStartingSlot = node.round === 0 || (node.round === 1 && node.hasBye);
    const seedHtml = node.seed ? `<span class="node-seed-pill ${node.isWinner ? 'is-winner-seed' : ''}">#${node.seed}</span>` : '';
    const hasDropdown = node.round > 0;
    const canDelete = isStartingSlot && this.participantCount > 2;

    el.innerHTML = `
      <div class="node-main-row">
        <div class="node-drag-handle" title="Drag to reposition anywhere on canvas">⠿</div>
        ${seedHtml}
        <div class="node-input-wrapper">
          <input type="text" 
                 class="node-name-input" 
                 placeholder="TBD" 
                 value="${this.escapeHtml(node.name || '')}"
                 autocomplete="off" 
                 spellcheck="false">
          ${hasDropdown ? `<button class="node-dropdown-toggle-btn" title="Choose from previous round winners">▾</button>` : ''}
          <div class="node-dropdown-menu hidden"></div>
        </div>
      </div>
      <div class="node-controls-row">
        <input type="number" 
               class="node-score-input" 
               value="${node.score || 0}" 
               min="0" 
               title="Match Score">
        <button class="node-note-btn ${node.noteText ? 'has-note' : ''}" title="${node.noteText ? 'View or edit match note' : 'Add match note'}">
          <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2.2" fill="none">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
            <line x1="16" y1="13" x2="8" y2="13"></line>
            <line x1="16" y1="17" x2="8" y2="17"></line>
          </svg>
          ${node.noteText ? '<span class="note-indicator-dot"></span>' : ''}
        </button>
        <div class="winner-dot ${node.isWinner ? 'active' : ''}" title="Click to crown as match winner"></div>
        ${canDelete ? `<button class="node-remove-btn" title="Remove participant and shift bracket">&times;</button>` : ''}
      </div>
    `;

    const inputWrapper = el.querySelector('.node-input-wrapper');
    const input = el.querySelector('.node-name-input');
    const scoreInput = el.querySelector('.node-score-input');
    const winnerDot = el.querySelector('.winner-dot');
    const dropBtn = el.querySelector('.node-dropdown-toggle-btn');
    const removeBtn = el.querySelector('.node-remove-btn');
    const seedPill = el.querySelector('.node-seed-pill');
    const noteBtn = el.querySelector('.node-note-btn');

    // Note button click & hover
    if (noteBtn) {
      noteBtn.addEventListener('mousedown', (e) => e.stopPropagation());
      noteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.noteManager.toggleNote(this, node, el);
      });
      noteBtn.addEventListener('mouseenter', () => {
        this.noteManager.handleNodeMouseEnter(this, node, el);
      });
    }

    // Hover over node card to show note if added
    el.addEventListener('mouseenter', () => {
      this.noteManager.handleNodeMouseEnter(this, node, el);
    });
    el.addEventListener('mouseleave', () => {
      this.noteManager.handleNodeMouseLeave(this, node, el);
    });

    // Winner dot click
    if (winnerDot) {
      winnerDot.addEventListener('mousedown', (e) => e.stopPropagation());
      winnerDot.addEventListener('click', (e) => {
        e.stopPropagation();
        this.progressionEngine.crownNodeWinner(this, node);
      });
    }

    // Seed pill click
    if (seedPill) {
      seedPill.addEventListener('mousedown', (e) => e.stopPropagation());
      seedPill.addEventListener('click', (e) => {
        e.stopPropagation();
        this.progressionEngine.crownNodeWinner(this, node);
      });
    }

    // Remove button click
    if (removeBtn) {
      removeBtn.addEventListener('mousedown', (e) => e.stopPropagation());
      removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const nameDesc = node.name ? ` "${node.name}"` : (node.seed ? ` #${node.seed}` : '');
        if (confirm(`Are you sure you want to remove participant${nameDesc}? Existing entries will be preserved.`)) {
          this.removeSpecificParticipantNode(node);
        }
      });
    }

    // Score input
    if (scoreInput) {
      scoreInput.addEventListener('mousedown', (e) => e.stopPropagation());
      scoreInput.addEventListener('click', (e) => e.stopPropagation());
      scoreInput.addEventListener('focus', () => scoreInput.select());
      scoreInput.addEventListener('input', () => {
        this.tournamentStore.resetCopyButton();
        this.progressionEngine.handleNodeScoreChange(this, node, scoreInput.value);
      });
      scoreInput.addEventListener('change', () => {
        this.tournamentStore.resetCopyButton();
        this.progressionEngine.handleNodeScoreChange(this, node, scoreInput.value);
      });
      scoreInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') scoreInput.blur();
      });
    }

    // Name input
    if (input) {
      input.addEventListener('mousedown', (e) => e.stopPropagation());
      if (node.round > 0) {
        input.addEventListener('click', (e) => {
          e.stopPropagation();
          this.progressionEngine.toggleNodeDropdown(this, node, inputWrapper);
        });
        input.addEventListener('focus', () => {
          this.progressionEngine.toggleNodeDropdown(this, node, inputWrapper);
        });
        if (dropBtn) {
          dropBtn.addEventListener('mousedown', (e) => e.stopPropagation());
          dropBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.progressionEngine.toggleNodeDropdown(this, node, inputWrapper);
          });
        }
      }

      input.addEventListener('input', () => this.tournamentStore.resetCopyButton());
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') input.blur();
      });
      input.addEventListener('change', () => {
        this.tournamentStore.resetCopyButton();
        this.progressionEngine.handleNodeNameChange(this, node, input.value.trim(), input, inputWrapper);
      });
    }

    // Drag start
    const dragHandle = el.querySelector('.node-drag-handle');
    const handleDragStart = (e) => {
      if (
        e.target === input || 
        e.target === scoreInput || 
        (dropBtn && e.target === dropBtn) || 
        (removeBtn && e.target === removeBtn) || 
        (seedPill && (e.target === seedPill || seedPill.contains(e.target))) ||
        (noteBtn && (e.target === noteBtn || noteBtn.contains(e.target))) ||
        (winnerDot && (e.target === winnerDot || winnerDot.contains(e.target)))
      ) return;
      this.nodePhysics.startNodeDrag(this, node, el, e);
    };

    if (dragHandle) dragHandle.addEventListener('mousedown', handleDragStart);
    el.addEventListener('mousedown', handleDragStart);

    return el;
  }

  /* ==========================================================================
     GLOBAL NODE RESIZING (Controlled exclusively via Floating Toolbar)
     ========================================================================== */

  setAllNodesDimensions(newWidth, newHeight) {
    const validatedWidth = Math.max(this.minWidth, Math.min(this.maxWidth, parseInt(newWidth, 10) || this.minWidth));
    const validatedHeight = Math.max(this.minHeight, Math.min(this.maxHeight, parseInt(newHeight, 10) || this.minHeight));

    this.nodeWidth = validatedWidth;
    this.nodeHeight = validatedHeight;

    // Update CSS variables for root
    document.documentElement.style.setProperty('--node-width', `${validatedWidth}px`);
    document.documentElement.style.setProperty('--node-height', `${validatedHeight}px`);

    // Synchronize input fields if not focused
    if (this.inputNodeWidth && document.activeElement !== this.inputNodeWidth) {
      this.inputNodeWidth.value = validatedWidth;
    }
    if (this.inputNodeHeight && document.activeElement !== this.inputNodeHeight) {
      this.inputNodeHeight.value = validatedHeight;
    }

    // Apply dimensions uniformly to all node objects and DOM elements
    this.nodes.forEach(node => {
      node.width = validatedWidth;
      node.height = validatedHeight;
      const el = document.getElementById(node.id);
      if (el) {
        el.style.width = `${validatedWidth}px`;
        el.style.height = `${validatedHeight}px`;
      }
    });

    // Re-align nodes on canvas and update edge curves
    this.autoAlignNodes();
  }

  showToast(message, type = 'error') {
    if (!this.toastEl) {
      this.toastEl = document.getElementById('appToast');
    }
    if (!this.toastEl) return;
    const msgEl = this.toastEl.querySelector('.app-toast-msg');
    const iconEl = this.toastEl.querySelector('.app-toast-icon');
    if (msgEl) msgEl.textContent = message;
    if (iconEl) {
      iconEl.textContent = type === 'warning' ? '⚠️' : '⛔';
    }
    this.toastEl.className = `app-toast-alert type-${type}`;
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    const duration = (this.config && this.config.TOAST && this.config.TOAST.DURATION_MS) || 2800;
    this.toastTimeout = setTimeout(() => {
      if (this.toastEl) this.toastEl.classList.add('hidden');
    }, duration);
  }

  toggleTheme() {
    const isDark = document.body.classList.contains('theme-dark');
    document.body.className = isDark ? 'theme-light' : 'theme-dark';
    const sun = document.getElementById('themeIconSun');
    const moon = document.getElementById('themeIconMoon');
    if (sun && moon) {
      sun.classList.toggle('hidden', isDark);
      moon.classList.toggle('hidden', !isDark);
    }
    EdgeRenderer.render(this);
  }

  escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}

// Bootstrap app on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  window.bracketeerApp = new NodeTournamentApp();
  window.app = window.bracketeerApp;
});
