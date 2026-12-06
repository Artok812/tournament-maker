/**
 * TOURNAMENT STORE - Multi-Tab IDE Management, JSON Import/Export & PNG Exporter
 * Tracks multiple simultaneous tournaments, clipboard sync, validation, and snapshot rasterization.
 */

class TournamentStore {
  constructor(app) {
    this.app = app;
    this.tournaments = [
      {
        id: 'tourney_1',
        title: 'Championship 2026',
        participantCount: app.defaultParticipantCount,
        scoreMode: 'higher',
        champion: null,
        panX: 80,
        panY: 100,
        scale: 1.0,
        direction: 'LR',
        flipV: false,
        nodes: []
      }
    ];
    this.activeTournamentId = 'tourney_1';
    this.tourneyCounter = 1;

    this.copyFeedbackTimeout = null;
    this.pasteFeedbackTimeout = null;

    this.initDOM();
  }

  initDOM() {
    this.appHeader = document.getElementById('appHeader');
    this.navbarTabsArea = document.getElementById('navbarTabsArea');
    this.tourneyTabsContainer = document.getElementById('tourneyTabsContainer');
    this.btnNewTourneyTab = document.getElementById('btnNewTourneyTab');

    this.btnCopyJson = document.getElementById('btnCopyTournamentJson');
    this.btnPasteJson = document.getElementById('btnPasteTournamentJson');
    this.btnExportPng = document.getElementById('btnExportPng');

    this.initEvents();
  }

  initEvents() {
    if (this.btnNewTourneyTab) {
      this.btnNewTourneyTab.addEventListener('click', (e) => {
        e.stopPropagation();
        this.createNew();
      });
    }

    if (this.appHeader) {
      this.appHeader.addEventListener('dblclick', (e) => {
        if (e.target.closest('button, input, .tourney-tab, .brand, .node-dropdown-menu, .flying-box, .canvas-controls')) return;
        this.createNew();
      });
    }

    if (this.navbarTabsArea) {
      this.navbarTabsArea.addEventListener('dblclick', (e) => {
        if (e.target.closest('button, .tourney-tab')) return;
        this.createNew();
      });
    }

    if (this.btnCopyJson) {
      this.btnCopyJson.addEventListener('click', (e) => {
        e.stopPropagation();
        this.copyJson();
      });
    }

    if (this.btnPasteJson) {
      this.btnPasteJson.addEventListener('click', (e) => {
        e.stopPropagation();
        this.pasteJson();
      });
    }

    if (this.btnExportPng) {
      this.btnExportPng.addEventListener('click', () => this.exportPng());
    }
  }

  renderTabs() {
    if (!this.tourneyTabsContainer) return;
    this.tourneyTabsContainer.innerHTML = '';

    this.tournaments.forEach((tourney) => {
      const tab = document.createElement('div');
      tab.className = `tourney-tab ${tourney.id === this.activeTournamentId ? 'active' : ''}`;
      tab.dataset.id = tourney.id;

      const icon = document.createElement('span');
      icon.className = 'tab-icon';
      icon.textContent = '🏆';

      const title = document.createElement('span');
      title.className = 'tab-title';
      title.textContent = tourney.title;
      title.title = 'Double-click tab title to rename';

      title.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        title.contentEditable = 'true';
        title.focus();
        document.execCommand('selectAll', false, null);
      });

      const commitRename = () => {
        title.contentEditable = 'false';
        const val = title.textContent.trim();
        if (val) {
          tourney.title = val;
          if (tourney.id === this.activeTournamentId) {
            this.app.tournamentTitle = val;
          }
        } else {
          title.textContent = tourney.title;
        }
      };

      title.addEventListener('blur', commitRename);
      title.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          title.blur();
        } else if (e.key === 'Escape') {
          title.textContent = tourney.title;
          title.blur();
        }
      });

      const closeBtn = document.createElement('button');
      closeBtn.className = 'tab-close-btn';
      closeBtn.innerHTML = '&times;';
      closeBtn.title = 'Close tournament tab';
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.close(tourney.id);
      });

      tab.addEventListener('click', (e) => {
        if (e.target === closeBtn || title.isContentEditable) return;
        this.switch(tourney.id);
      });

      tab.appendChild(icon);
      tab.appendChild(title);
      tab.appendChild(closeBtn);
      this.tourneyTabsContainer.appendChild(tab);
    });
  }

  saveCurrent() {
    const current = this.tournaments.find(t => t.id === this.activeTournamentId);
    if (!current) return;

    current.title = this.app.tournamentTitle;
    current.participantCount = this.app.participantCount;
    current.scoreMode = this.app.progressionEngine.scoreMode;
    current.scale = this.app.viewportManager.scale;
    current.panX = this.app.viewportManager.panX;
    current.panY = this.app.viewportManager.panY;
    current.direction = this.app.direction || 'LR';
    current.flipV = !!this.app.flipV;
    current.nodeWidth = this.app.nodeWidth;
    current.nodeHeight = this.app.nodeHeight;
    current.champion = this.app.champion;
    current.nodes = JSON.parse(JSON.stringify(this.app.nodes));
  }

  createNew(customTitle) {
    this.saveCurrent();
    this.tourneyCounter++;
    const newId = 'tourney_' + Date.now();
    const title = customTitle || `Tournament ${this.tournaments.length + 1}`;

    const newTourney = {
      id: newId,
      title: title,
      participantCount: this.app.defaultParticipantCount,
      scoreMode: 'higher',
      scale: 1.0,
      panX: 80,
      panY: 100,
      direction: 'LR',
      flipV: false,
      champion: null,
      nodes: []
    };

    this.tournaments.push(newTourney);
    this.switch(newId, true);
  }

  switch(id, isBrandNew = false) {
    if (this.activeTournamentId === id && !isBrandNew) return;

    this.saveCurrent();

    const target = this.tournaments.find(t => t.id === id);
    if (!target) return;

    this.activeTournamentId = target.id;
    this.app.tournamentTitle = target.title;
    this.app.participantCount = target.participantCount || this.app.defaultParticipantCount;
    this.app.progressionEngine.scoreMode = target.scoreMode || 'higher';
    this.app.champion = target.champion || null;

    this.app.direction = target.direction || 'LR';
    this.app.flipV = !!target.flipV;

    this.app.viewportManager.scale = target.scale || 1.0;
    this.app.viewportManager.panX = target.panX ?? 80;
    this.app.viewportManager.panY = target.panY ?? 100;

    // Update UI elements
    const minW = (this.app && this.app.MIN_NODE_WIDTH) || 150;
    const maxW = (this.app && this.app.MAX_NODE_WIDTH) || 400;
    const minH = (this.app && this.app.MIN_NODE_HEIGHT) || 100;
    const maxH = (this.app && this.app.MAX_NODE_HEIGHT) || 250;

    const rawTabW = target.nodeWidth || (target.nodes && target.nodes[0] && target.nodes[0].width) || 150;
    const rawTabH = target.nodeHeight || (target.nodes && target.nodes[0] && target.nodes[0].height) || 100;

    this.app.nodeWidth = Math.max(minW, Math.min(maxW, rawTabW));
    this.app.nodeHeight = Math.max(minH, Math.min(maxH, rawTabH));
    if (this.app.inputNodeWidth) this.app.inputNodeWidth.value = this.app.nodeWidth;
    if (this.app.inputNodeHeight) this.app.inputNodeHeight.value = this.app.nodeHeight;
    document.documentElement.style.setProperty('--node-width', `${this.app.nodeWidth}px`);
    document.documentElement.style.setProperty('--node-height', `${this.app.nodeHeight}px`);

    if (this.app.inputCount) this.app.inputCount.value = this.app.participantCount;
    this.app.viewportManager.updateCanvasTransform();
    this.app.progressionEngine.updateScoreRuleUI(this.app);
    this.resetCopyButton();
    this.resetPasteButton();

    if (target.nodes && target.nodes.length > 0) {
      this.app.nodes = JSON.parse(JSON.stringify(target.nodes));
      const P = Math.pow(2, Math.ceil(Math.log2(this.app.participantCount)));
      this.app.numRounds = Math.log2(P);
      if (this.app.flyingRoundsBadge) {
        this.app.flyingRoundsBadge.textContent = `${this.app.numRounds} Round${this.app.numRounds > 1 ? 's' : ''}`;
      }
      this.app.champPos = BracketTree.calculateLayout(
        this.app.nodes,
        this.app.participantCount,
        this.app.numRounds,
        this.app.direction,
        this.app.flipV
      );
      this.app.renderCanvas();
      this.app.progressionEngine.updateNodeWinnerUI(this.app);
      EdgeRenderer.render(this.app);
      this.app.progressionEngine.updateChampionState(this.app);
    } else {
      this.app.initTournament(this.app.participantCount);
    }

    this.renderTabs();
  }

  close(id) {
    const idx = this.tournaments.findIndex(t => t.id === id);
    if (idx === -1) return;
    const target = this.tournaments[idx];

    if (this.tournaments.length <= 1) {
      if (confirm(`Reset "${target.title}" and clear the canvas?`)) {
        target.title = 'Championship 2026';
        target.participantCount = this.app.defaultParticipantCount;
        target.scoreMode = 'higher';
        target.nodes = [];
        target.direction = 'LR';
        target.flipV = false;
        this.app.tournamentTitle = target.title;
        this.app.progressionEngine.scoreMode = 'higher';
        this.app.direction = 'LR';
        this.app.flipV = false;
        this.app.initTournament(this.app.defaultParticipantCount);
        this.renderTabs();
      }
      return;
    }

    if (confirm(`Are you sure you want to close "${target.title}"?`)) {
      this.tournaments.splice(idx, 1);
      if (this.activeTournamentId === id) {
        const nextTarget = this.tournaments[Math.max(0, idx - 1)];
        this.switch(nextTarget.id);
      } else {
        this.renderTabs();
      }
    }
  }

  markModified() {
    this.resetCopyButton();
    this.resetPasteButton();
    this.saveCurrent();
  }

  resetCopyButton() {
    if (this.copyFeedbackTimeout) {
      clearTimeout(this.copyFeedbackTimeout);
      this.copyFeedbackTimeout = null;
    }
    if (this.btnCopyJson) {
      this.btnCopyJson.innerHTML = `
        <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
        <span>Copy</span>
      `;
      this.btnCopyJson.style.color = '';
      this.btnCopyJson.style.borderColor = '';
    }
  }

  resetPasteButton() {
    if (this.pasteFeedbackTimeout) {
      clearTimeout(this.pasteFeedbackTimeout);
      this.pasteFeedbackTimeout = null;
    }
    if (this.btnPasteJson) {
      this.btnPasteJson.innerHTML = `
        <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect></svg>
        <span>Paste</span>
      `;
      this.btnPasteJson.style.color = '';
      this.btnPasteJson.style.borderColor = '';
    }
  }

  async copyJson() {
    this.saveCurrent();

    const exportPayload = {
      app: 'bracketeer',
      version: 1,
      exportedAt: new Date().toISOString(),
      tournament: {
        title: this.app.tournamentTitle,
        participantCount: this.app.participantCount,
        scoreMode: this.app.progressionEngine.scoreMode,
        champion: this.app.champion,
        scale: this.app.viewportManager.scale,
        panX: this.app.viewportManager.panX,
        panY: this.app.viewportManager.panY,
        direction: this.app.direction || 'LR',
        flipV: !!this.app.flipV,
        nodeWidth: this.app.nodeWidth,
        nodeHeight: this.app.nodeHeight,
        nodes: this.app.nodes.map(n => ({
          id: n.id,
          round: n.round,
          matchIndex: n.matchIndex,
          slot: n.slot,
          seed: n.seed ?? null,
          hasBye: !!n.hasBye,
          name: n.name || '',
          score: Number(n.score) || 0,
          x: n.x,
          y: n.y,
          initialX: n.initialX,
          initialY: n.initialY,
          pairedNodeId: n.pairedNodeId,
          feedsToId: n.feedsToId,
          feederTopId: n.feederTopId,
          feederBottomId: n.feederBottomId,
          isWinner: !!n.isWinner,
          isLoser: !!n.isLoser,
          noteText: n.noteText || '',
          noteWidth: n.noteWidth || null,
          noteHeight: n.noteHeight || null,
          noteLeft: n.noteLeft || null,
          noteTop: n.noteTop || null
        }))
      }
    };

    const jsonStr = JSON.stringify(exportPayload, null, 2);

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(jsonStr);
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = jsonStr;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }

    if (this.btnCopyJson) {
      if (this.copyFeedbackTimeout) clearTimeout(this.copyFeedbackTimeout);
      this.btnCopyJson.innerHTML = `
        <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="20 6 9 17 4 12"></polyline></svg>
        <span>Copied!</span>
      `;
      this.btnCopyJson.style.color = 'var(--accent-cyan)';
      this.btnCopyJson.style.borderColor = 'var(--accent-cyan)';
      this.copyFeedbackTimeout = setTimeout(() => this.resetCopyButton(), 1800);
    }
  }

  async pasteJson() {
    let rawText = '';
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        rawText = await navigator.clipboard.readText();
      }
    } catch (clipboardErr) {
      console.warn('Clipboard read access unavailable, prompting user:', clipboardErr);
    }

    if (!rawText || !rawText.trim()) {
      rawText = prompt('Paste the Bracketeer Tournament JSON below:');
    }

    if (rawText === null) return;

    try {
      const tourney = this.validateJson(rawText);
      this.applyImported(tourney);
    } catch (err) {
      alert(`Invalid Tournament JSON!\n\nError: ${err.message}`);
      throw err;
    }
  }

  validateJson(rawText) {
    if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
      throw new Error('Input is empty or not a valid text string.');
    }

    let parsed;
    try {
      parsed = JSON.parse(rawText.trim());
    } catch (parseErr) {
      throw new Error(`JSON Syntax Error: ${parseErr.message}`);
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Root structure must be a JSON object.');
    }

    if (parsed.app !== 'bracketeer' && !parsed.tournament && !parsed.nodes) {
      throw new Error('Pasted content is not a Bracketeer tournament JSON (missing app or tournament signature).');
    }

    const tourney = parsed.tournament || parsed;

    if (typeof tourney.participantCount !== 'number' || !Number.isInteger(tourney.participantCount) || tourney.participantCount < 2 || tourney.participantCount > 64) {
      throw new Error(`Invalid participantCount: Expected an integer between 2 and 64, got ${tourney.participantCount}.`);
    }

    if (!Array.isArray(tourney.nodes) || tourney.nodes.length === 0) {
      throw new Error('Invalid nodes data: Expected non-empty array of bracket nodes.');
    }

    for (let i = 0; i < tourney.nodes.length; i++) {
      const n = tourney.nodes[i];
      if (!n || typeof n !== 'object' || Array.isArray(n)) {
        throw new Error(`Invalid node at index ${i}: Node must be an object.`);
      }
      if (typeof n.id !== 'string' || !n.id.startsWith('node_')) {
        throw new Error(`Invalid node id at index ${i}: "${n.id}". Must follow "node_r_m_s" pattern.`);
      }
      if (typeof n.round !== 'number' || typeof n.matchIndex !== 'number' || typeof n.slot !== 'number') {
        throw new Error(`Invalid node structure at "${n.id}": missing numeric round, matchIndex, or slot.`);
      }
      if (typeof n.x !== 'number' || typeof n.y !== 'number' || isNaN(n.x) || isNaN(n.y)) {
        throw new Error(`Invalid coordinates at node "${n.id}": x and y must be finite numbers.`);
      }
    }

    // Validate unique participant names in starting slots
    const startingNames = new Set();
    for (let i = 0; i < tourney.nodes.length; i++) {
      const n = tourney.nodes[i];
      const isStart = n.round === 0 || (n.round === 1 && n.hasBye);
      if (isStart && n.name && n.name.trim()) {
        const cleanName = n.name.trim().toLowerCase();
        if (startingNames.has(cleanName)) {
          throw new Error(`Duplicate participant name: "${n.name.trim()}". All participants must have unique names.`);
        }
        startingNames.add(cleanName);
      }
    }

    return tourney;
  }

  applyImported(tourney) {
    this.app.tournamentTitle = tourney.title || 'Imported Tournament';
    this.app.participantCount = tourney.participantCount;
    this.app.progressionEngine.scoreMode = tourney.scoreMode === 'lower' ? 'lower' : 'higher';
    this.app.champion = tourney.champion || null;

    this.app.direction = tourney.direction || 'LR';
    this.app.flipV = !!tourney.flipV;

    const minW = (this.app && this.app.MIN_NODE_WIDTH) || 150;
    const maxW = (this.app && this.app.MAX_NODE_WIDTH) || 400;
    const minH = (this.app && this.app.MIN_NODE_HEIGHT) || 100;
    const maxH = (this.app && this.app.MAX_NODE_HEIGHT) || 250;

    const rawW = tourney.nodeWidth || (tourney.nodes && tourney.nodes[0] && tourney.nodes[0].width) || 150;
    const rawH = tourney.nodeHeight || (tourney.nodes && tourney.nodes[0] && tourney.nodes[0].height) || 100;

    this.app.nodeWidth = Math.max(minW, Math.min(maxW, rawW));
    this.app.nodeHeight = Math.max(minH, Math.min(maxH, rawH));
    if (this.app.inputNodeWidth) this.app.inputNodeWidth.value = this.app.nodeWidth;
    if (this.app.inputNodeHeight) this.app.inputNodeHeight.value = this.app.nodeHeight;
    document.documentElement.style.setProperty('--node-width', `${this.app.nodeWidth}px`);
    document.documentElement.style.setProperty('--node-height', `${this.app.nodeHeight}px`);

    this.app.viewportManager.scale = typeof tourney.scale === 'number' ? tourney.scale : 1.0;
    this.app.viewportManager.panX = typeof tourney.panX === 'number' ? tourney.panX : 80;
    this.app.viewportManager.panY = typeof tourney.panY === 'number' ? tourney.panY : 100;

    this.app.nodes = JSON.parse(JSON.stringify(tourney.nodes));

    const P = Math.pow(2, Math.ceil(Math.log2(this.app.participantCount)));
    this.app.numRounds = Math.log2(P);
    if (this.app.flyingRoundsBadge) {
      this.app.flyingRoundsBadge.textContent = `${this.app.numRounds} Round${this.app.numRounds > 1 ? 's' : ''}`;
    }

    this.app.champPos = BracketTree.calculateLayout(
      this.app.nodes,
      this.app.participantCount,
      this.app.numRounds,
      this.app.direction,
      this.app.flipV
    );

    if (this.app.inputCount) this.app.inputCount.value = this.app.participantCount;
    this.app.viewportManager.updateCanvasTransform();
    this.app.progressionEngine.updateScoreRuleUI(this.app);
    this.app.renderCanvas();
    this.app.progressionEngine.updateNodeWinnerUI(this.app);
    EdgeRenderer.render(this.app);
    this.app.progressionEngine.updateChampionState(this.app);

    const curr = this.tournaments.find(t => t.id === this.activeTournamentId);
    if (curr) {
      curr.title = this.app.tournamentTitle;
      curr.participantCount = this.app.participantCount;
      curr.scoreMode = this.app.progressionEngine.scoreMode;
      curr.champion = this.app.champion;
      curr.scale = this.app.viewportManager.scale;
      curr.panX = this.app.viewportManager.panX;
      curr.panY = this.app.viewportManager.panY;
      curr.direction = this.app.direction;
      curr.flipV = this.app.flipV;
      curr.nodes = JSON.parse(JSON.stringify(this.app.nodes));
    }
    this.renderTabs();

    if (this.btnPasteJson) {
      if (this.pasteFeedbackTimeout) clearTimeout(this.pasteFeedbackTimeout);
      this.btnPasteJson.innerHTML = `
        <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="20 6 9 17 4 12"></polyline></svg>
        <span>Pasted!</span>
      `;
      this.btnPasteJson.style.color = 'var(--accent-emerald)';
      this.btnPasteJson.style.borderColor = 'var(--accent-emerald)';
    }
  }

  exportPng() {
    if (window.CanvasExporter) {
      window.CanvasExporter.exportPoster(this.app);
    }
  }
}

window.TournamentStore = TournamentStore;

