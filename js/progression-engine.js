/**
 * PROGRESSION ENGINE - Rules, Validation, Branch Pre-fill & Winner Promotion
 * Validates match feeder lineages, prevents round 1 overwrites, handles scores & champion crowning.
 */

class ProgressionEngine {
  constructor() {
    this.scoreMode = 'higher'; // 'higher' or 'lower'
  }

  isCanvasBlank(app) {
    return !app.nodes.some(n => n.name && n.name.trim().length > 0);
  }

  isNameInBranch(app, nodeId, searchName) {
    if (!nodeId || !searchName) return false;
    const node = app.nodes.find(n => n.id === nodeId);
    if (!node) return false;
    if (node.name && node.name.trim().toLowerCase() === searchName.trim().toLowerCase()) {
      return true;
    }
    return this.isNameInBranch(app, node.feederTopId, searchName) ||
           this.isNameInBranch(app, node.feederBottomId, searchName);
  }

  isNodeIdInBranch(app, rootNodeId, targetNodeId) {
    if (!rootNodeId || !targetNodeId) return false;
    if (rootNodeId === targetNodeId) return true;
    const node = app.nodes.find(n => n.id === rootNodeId);
    if (!node) return false;
    return this.isNodeIdInBranch(app, node.feederTopId, targetNodeId) ||
           this.isNodeIdInBranch(app, node.feederBottomId, targetNodeId);
  }

  hasEmptyStartingSlotInBranch(app, nodeId) {
    if (!nodeId) return false;
    const node = app.nodes.find(n => n.id === nodeId);
    if (!node) return false;
    if (node.round === 0 || (node.round === 1 && node.hasBye)) {
      return !node.name || !node.name.trim();
    }
    return this.hasEmptyStartingSlotInBranch(app, node.feederTopId) ||
           this.hasEmptyStartingSlotInBranch(app, node.feederBottomId);
  }

  advanceBranchToNode(app, node, name) {
    if (!node || node.round === 0) return;

    let targetFeeder = null;
    const fTop = app.nodes.find(n => n.id === node.feederTopId);
    const fBottom = app.nodes.find(n => n.id === node.feederBottomId);

    // Prefer feeder branch that has empty starting slots to prevent overwriting
    if (fTop && this.hasEmptyStartingSlotInBranch(app, fTop.id)) {
      targetFeeder = fTop;
    } else if (fBottom && this.hasEmptyStartingSlotInBranch(app, fBottom.id)) {
      targetFeeder = fBottom;
    } else if (fTop && (!fTop.name || fTop.name.trim() === '')) {
      targetFeeder = fTop;
    } else if (fBottom && (!fBottom.name || fBottom.name.trim() === '')) {
      targetFeeder = fBottom;
    } else if (fTop) {
      targetFeeder = fTop;
    }

    if (targetFeeder) {
      targetFeeder.name = name;
      targetFeeder.isWinner = true;
      if (targetFeeder.pairedNodeId) {
        const pNode = app.nodes.find(n => n.id === targetFeeder.pairedNodeId);
        if (pNode) pNode.isWinner = false;
      }
      this.advanceBranchToNode(app, targetFeeder, name);
    }
  }

  handleNodeNameChange(app, node, newName, inputEl, inputWrapper) {
    const trimmed = (newName || '').trim();

    if (!trimmed) {
      node.name = '';
      node.isWinner = false;
      if (node.pairedNodeId) {
        const paired = app.nodes.find(n => n.id === node.pairedNodeId);
        if (paired) paired.isWinner = false;
      }
      if (node.feedsToId) {
        let currId = node.feedsToId;
        while (currId) {
          const nextNode = app.nodes.find(n => n.id === currId);
          if (nextNode && nextNode.name && nextNode.name.toLowerCase() === trimmed.toLowerCase()) {
            nextNode.name = '';
            nextNode.isWinner = false;
            currId = nextNode.feedsToId;
          } else {
            break;
          }
        }
      }
      this.syncAllNodeInputs(app);
      this.updateNodeWinnerUI(app);
      EdgeRenderer.render(app);
      this.updateChampionState(app);
      return;
    }

    const nameLower = trimmed.toLowerCase();

    // 0. UNIQUE PARTICIPANT NAME VALIDATION (Starting leaf nodes)
    const isStartingSlot = node.round === 0 || (node.round === 1 && node.hasBye);
    if (isStartingSlot) {
      const duplicateNode = app.nodes.find(n =>
        n.id !== node.id &&
        (n.round === 0 || (n.round === 1 && n.hasBye)) &&
        n.name &&
        n.name.trim().toLowerCase() === nameLower
      );

      if (duplicateNode) {
        const nodeEl = document.getElementById(node.id);
        if (nodeEl) {
          nodeEl.classList.add('is-invalid-shake');
          setTimeout(() => nodeEl.classList.remove('is-invalid-shake'), 450);
        }
        if (inputEl) {
          inputEl.value = node.name || '';
          inputEl.classList.add('is-duplicate-name-error');
          setTimeout(() => inputEl.classList.remove('is-duplicate-name-error'), 1200);
        }
        if (app.showToast) {
          app.showToast(`Participant "${trimmed}" already exists! Names must be unique.`, 'error');
        }
        return;
      }
    }

    // Validation and progression for later rounds (round > 0)
    if (node.round > 0) {
      // 1. Check if name already exists in this node's feeder branch
      const topHasIt = this.isNameInBranch(app, node.feederTopId, trimmed);
      const bottomHasIt = this.isNameInBranch(app, node.feederBottomId, trimmed);

      if (topHasIt || bottomHasIt) {
        const winningFeederId = topHasIt ? node.feederTopId : node.feederBottomId;
        const losingFeederId = topHasIt ? node.feederBottomId : node.feederTopId;

        const wFeeder = app.nodes.find(n => n.id === winningFeederId);
        const lFeeder = app.nodes.find(n => n.id === losingFeederId);

        if (wFeeder) wFeeder.isWinner = true;
        if (lFeeder) lFeeder.isWinner = false;

        node.name = trimmed;

        // If this node already feeds forward, propagate forward
        if (node.isWinner && node.feedsToId) {
          const nextNode = app.nodes.find(n => n.id === node.feedsToId);
          if (nextNode) nextNode.name = trimmed;
        }

        this.crownWinnerByScore(app, node);
        this.syncAllNodeInputs(app);
        this.updateNodeWinnerUI(app);
        EdgeRenderer.render(app);
        this.updateChampionState(app);
        if (app.tournamentStore) app.tournamentStore.markModified();
        return;
      }

      // 2. Prevent exact duplicate participant if already playing in the opposing match branch
      if (node.pairedNodeId) {
        const pairedNode = app.nodes.find(n => n.id === node.pairedNodeId);
        const isOpponentName = pairedNode && pairedNode.name && pairedNode.name.trim().toLowerCase() === nameLower;
        const isOpponentBranch = pairedNode && (
          this.isNameInBranch(app, pairedNode.feederTopId, trimmed) ||
          this.isNameInBranch(app, pairedNode.feederBottomId, trimmed)
        );

        if (isOpponentName || isOpponentBranch) {
          const nodeEl = document.getElementById(node.id);
          if (nodeEl) {
            nodeEl.classList.add('is-invalid-shake');
            setTimeout(() => nodeEl.classList.remove('is-invalid-shake'), 450);
          }
          if (inputEl) {
            inputEl.value = node.name || '';
            inputEl.classList.add('is-duplicate-name-error');
            setTimeout(() => inputEl.classList.remove('is-duplicate-name-error'), 1200);
          }
          if (app.showToast) {
            app.showToast(`Participant "${trimmed}" cannot play against themselves!`, 'error');
          }
          return;
        }
      }

      // 2b. Prevent participant name if already in an unrelated tournament branch!
      const duplicateInOtherBranch = app.nodes.find(n =>
        n.id !== node.id &&
        (n.round === 0 || (n.round === 1 && n.hasBye)) &&
        n.name &&
        n.name.trim().toLowerCase() === nameLower &&
        !this.isNodeIdInBranch(app, node.id, n.id)
      );

      if (duplicateInOtherBranch) {
        const nodeEl = document.getElementById(node.id);
        if (nodeEl) {
          nodeEl.classList.add('is-invalid-shake');
          setTimeout(() => nodeEl.classList.remove('is-invalid-shake'), 450);
        }
        if (inputEl) {
          inputEl.value = node.name || '';
          inputEl.classList.add('is-duplicate-name-error');
          setTimeout(() => inputEl.classList.remove('is-duplicate-name-error'), 1200);
        }
        if (app.showToast) {
          app.showToast(`Participant "${trimmed}" is already playing in another bracket branch!`, 'error');
        }
        return;
      }

      // 3. New entry: allowed if the branch feeding this node has empty starting slots, or canvas is blank
      const hasEmptySlots = this.hasEmptyStartingSlotInBranch(app, node.id);

      if (hasEmptySlots || this.isCanvasBlank(app)) {
        node.name = trimmed;
        this.advanceBranchToNode(app, node, trimmed);

        if (node.isWinner && node.feedsToId) {
          const nextNode = app.nodes.find(n => n.id === node.feedsToId);
          if (nextNode) nextNode.name = trimmed;
        }

        this.crownWinnerByScore(app, node);
        this.syncAllNodeInputs(app);
        this.updateNodeWinnerUI(app);
        EdgeRenderer.render(app);
        this.updateChampionState(app);
        if (app.tournamentStore) app.tournamentStore.markModified();
        return;
      }

      // 4. Branch is already 100% full with other participants: reject to protect Round 1
      const nodeEl = document.getElementById(node.id);
      if (nodeEl) {
        nodeEl.classList.add('is-invalid-shake');
        setTimeout(() => nodeEl.classList.remove('is-invalid-shake'), 450);
      }
      if (inputEl) {
        inputEl.value = node.name || '';
        inputEl.classList.add('is-duplicate-name-error');
        setTimeout(() => inputEl.classList.remove('is-duplicate-name-error'), 1200);
      }
      if (app.showToast) {
        app.showToast(`Cannot replace participant: branch is already filled.`, 'error');
      }
      return;
    }

    // Round 0 (or round 1 with BYE)
    node.name = trimmed;
    if (node.isWinner && node.feedsToId) {
      const nextNode = app.nodes.find(n => n.id === node.feedsToId);
      if (nextNode) nextNode.name = trimmed;
    }

    this.syncAllNodeInputs(app);
    this.updateNodeWinnerUI(app);
    EdgeRenderer.render(app);
    this.updateChampionState(app);
  }

  handleChampionNameChange(app, championName, champBox, champInput) {
    const trimmed = (championName || '').trim();

    if (!trimmed) {
      if (app.numRounds >= 1) {
        const finalsNodes = app.nodes.filter(n => n.round === app.numRounds - 1);
        finalsNodes.forEach(n => { n.isWinner = false; });
      }
      app.champion = null;
      this.syncAllNodeInputs(app);
      this.updateNodeWinnerUI(app);
      EdgeRenderer.render(app);
      this.updateChampionState(app);
      return;
    }

    const nameLower = trimmed.toLowerCase();

    // 1. Check if participant already exists in tournament
    let candidateNode = app.nodes.find(n => n.name && n.name.trim().toLowerCase() === nameLower && (n.round === 0 || (n.round === 1 && n.hasBye)));
    if (!candidateNode) {
      candidateNode = app.nodes.find(n => n.name && n.name.trim().toLowerCase() === nameLower);
    }

    if (candidateNode) {
      this.advanceNodeForwardToFinals(app, candidateNode, trimmed);
      this.syncAllNodeInputs(app);
      this.updateNodeWinnerUI(app);
      EdgeRenderer.render(app);
      this.updateChampionState(app);
      if (window.Confetti) window.Confetti.celebrate();
      return;
    }

    // 2. If participant doesn't exist yet, ONLY allow if canvas is completely blank!
    if (this.isCanvasBlank(app)) {
      const startingNodes = app.nodes
        .filter(n => n.round === 0 || (n.round === 1 && n.hasBye))
        .sort((a, b) => a.round - b.round || a.matchIndex - b.matchIndex || a.slot - b.slot);

      if (startingNodes.length > 0) {
        const startNode = startingNodes[0];
        startNode.name = trimmed;
        this.advanceNodeForwardToFinals(app, startNode, trimmed);
        this.syncAllNodeInputs(app);
        this.updateNodeWinnerUI(app);
        EdgeRenderer.render(app);
        this.updateChampionState(app);
        if (window.Confetti) window.Confetti.celebrate();
        return;
      }
    }

    // 3. Otherwise: 1st round already has participants! Reject and preserve Round 1
    if (champBox) {
      champBox.classList.add('is-invalid-shake');
      setTimeout(() => champBox.classList.remove('is-invalid-shake'), 450);
    }
    if (champInput) {
      champInput.value = app.champion ? app.champion.name : '';
    }
    if (app.showToast) {
      app.showToast(`"${trimmed}" is not in this tournament! Crown a winner from the bracket.`, 'error');
    }
  }

  advanceNodeForwardToFinals(app, node, name) {
    let curr = node;
    curr.name = name;
    curr.isWinner = true;
    if (curr.pairedNodeId) {
      const paired = app.nodes.find(n => n.id === curr.pairedNodeId);
      if (paired) paired.isWinner = false;
    }

    while (curr.feedsToId) {
      const nextNode = app.nodes.find(n => n.id === curr.feedsToId);
      if (!nextNode) break;

      nextNode.name = name;
      nextNode.isWinner = true;
      if (nextNode.pairedNodeId) {
        const paired = app.nodes.find(n => n.id === nextNode.pairedNodeId);
        if (paired) paired.isWinner = false;
      }
      curr = nextNode;
    }
  }

  crownNodeWinner(app, node) {
    if (!node.name || !node.name.trim()) return;

    node.isWinner = true;
    if (node.pairedNodeId) {
      const paired = app.nodes.find(n => n.id === node.pairedNodeId);
      if (paired) paired.isWinner = false;
    }

    if (node.feedsToId) {
      const nextNode = app.nodes.find(n => n.id === node.feedsToId);
      if (nextNode) {
        nextNode.name = node.name;
        this.crownWinnerByScore(app, nextNode);
      }
    }

    // Finals node crowns Champion
    if (node.round === app.numRounds - 1) {
      app.champion = {
        name: node.name,
        seed: node.seed,
        score: node.score
      };
      if (window.Confetti) window.Confetti.celebrate();
    }

    this.syncAllNodeInputs(app);
    this.updateNodeWinnerUI(app);
    EdgeRenderer.render(app);
    this.updateChampionState(app);
    if (app.tournamentStore) app.tournamentStore.markModified();
  }

  crownWinnerByScore(app, node) {
    if (!node.pairedNodeId) return;
    const paired = app.nodes.find(n => n.id === node.pairedNodeId);
    if (!paired) return;

    const s1 = Number(node.score) || 0;
    const s2 = Number(paired.score) || 0;

    if (s1 === 0 && s2 === 0) return;

    if (this.scoreMode === 'lower') {
      if (s1 < s2 && node.name) this.crownNodeWinner(app, node);
      else if (s2 < s1 && paired.name) this.crownNodeWinner(app, paired);
    } else {
      if (s1 > s2 && node.name) this.crownNodeWinner(app, node);
      else if (s2 > s1 && paired.name) this.crownNodeWinner(app, paired);
    }
  }

  handleNodeScoreChange(app, node, scoreVal) {
    node.score = scoreVal === '' ? 0 : Number(scoreVal);
    this.crownWinnerByScore(app, node);
    EdgeRenderer.render(app);
    if (app.tournamentStore) app.tournamentStore.markModified();
  }

  toggleScoreMode(app) {
    this.scoreMode = this.scoreMode === 'higher' ? 'lower' : 'higher';
    this.updateScoreRuleUI(app);

    // Re-evaluate matches
    app.nodes.forEach(n => {
      if (n.slot === 0 && n.pairedNodeId) {
        this.crownWinnerByScore(app, n);
      }
    });

    if (app.tournamentStore) app.tournamentStore.markModified();
  }

  updateScoreRuleUI(app) {
    const btn = document.getElementById('btnScoreRuleToggle');
    const icon = document.getElementById('scoreRuleIcon');
    const label = document.getElementById('scoreRuleLabel');
    if (!btn || !icon || !label) return;

    if (this.scoreMode === 'lower') {
      btn.className = 'btn btn-secondary mode-lower';
      icon.textContent = '⏱️';
      label.textContent = 'Low Score Wins';
      btn.title = 'Current Rule: Lowest Score/Time/Strokes Wins (Click to switch to Higher Points)';
    } else {
      btn.className = 'btn btn-secondary';
      icon.textContent = '🎯';
      label.textContent = 'High Score Wins';
      btn.title = 'Current Rule: Highest Points Wins (Click to switch to Lowest Score/Time)';
    }
  }

  updateChampionState(app) {
    const champBox = document.getElementById('championStageBox');
    if (!champBox) return;

    const champInput = champBox.querySelector('#champTitleInput');
    const finalsNodes = app.nodes.filter(n => n.round === app.numRounds - 1);
    const winnerNode = finalsNodes.find(n => n.isWinner);

    if (winnerNode && winnerNode.name && winnerNode.name.trim()) {
      app.champion = {
        name: winnerNode.name,
        seed: winnerNode.seed,
        score: winnerNode.score
      };
      if (champInput) champInput.value = winnerNode.name;
      champBox.classList.add('has-champion');
    } else {
      app.champion = null;
      if (champInput) champInput.value = '';
      champBox.classList.remove('has-champion');
    }
  }

  updateNodeWinnerUI(app) {
    app.nodes.forEach(n => {
      const el = document.getElementById(n.id);
      if (!el) return;
      el.classList.toggle('is-winner', !!n.isWinner);
      el.classList.toggle('is-bye-node', !!n.isBye);

      const winDot = el.querySelector('.winner-dot');
      if (winDot) {
        winDot.classList.toggle('active', !!n.isWinner);
      }

      const seedBadge = el.querySelector('.node-seed-pill');
      if (seedBadge) {
        seedBadge.classList.toggle('is-winner-seed', !!n.isWinner);
      }
    });
  }

  syncAllNodeInputs(app) {
    app.nodes.forEach(n => {
      const input = document.querySelector(`#${n.id} .node-name-input`);
      if (input && input !== document.activeElement) {
        input.value = n.name || '';
      }
      const scoreInput = document.querySelector(`#${n.id} .node-score-input`);
      if (scoreInput && scoreInput !== document.activeElement) {
        scoreInput.value = n.score || 0;
      }
    });
  }

  closeAllDropdowns() {
    document.querySelectorAll('.node-dropdown-menu').forEach(menu => {
      menu.classList.add('hidden');
      menu.innerHTML = '';
    });
    document.querySelectorAll('.participant-node').forEach(nodeEl => {
      nodeEl.classList.remove('has-dropdown-open');
    });
  }

  toggleNodeDropdown(app, node, wrapperEl) {
    if (node.round === 0 || node.isBye) return;

    const menu = wrapperEl.querySelector('.node-dropdown-menu');
    if (!menu) return;

    const isCurrentlyOpen = !menu.classList.contains('hidden');
    this.closeAllDropdowns();
    if (isCurrentlyOpen) return;

    const nodeEl = wrapperEl.closest('.participant-node');
    if (nodeEl) nodeEl.classList.add('has-dropdown-open');

    const feederTop = app.nodes.find(n => n.id === node.feederTopId);
    const feederBottom = app.nodes.find(n => n.id === node.feederBottomId);

    // Recursively collect all named candidate entries from the feeder subtrees
    const collectBranchCandidates = (startNodeId) => {
      if (!startNodeId) return [];
      const n = app.nodes.find(x => x.id === startNodeId);
      if (!n) return [];
      if (n.name && n.name.trim() && !n.isBye) {
        return [{ name: n.name.trim(), feeder: n }];
      }
      return [
        ...collectBranchCandidates(n.feederTopId),
        ...collectBranchCandidates(n.feederBottomId)
      ];
    };

    const topCandidates = (feederTop && feederTop.name && !feederTop.isBye) 
      ? [{ name: feederTop.name.trim(), feeder: feederTop }] 
      : collectBranchCandidates(node.feederTopId);

    const bottomCandidates = (feederBottom && feederBottom.name && !feederBottom.isBye)
      ? [{ name: feederBottom.name.trim(), feeder: feederBottom }]
      : collectBranchCandidates(node.feederBottomId);

    const seen = new Set();
    const candidates = [];
    [...topCandidates, ...bottomCandidates].forEach(c => {
      const key = c.name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        candidates.push(c);
      }
    });

    if (candidates.length === 0) return;

    menu.innerHTML = `<div class="node-dropdown-header">Previous Round Entries</div>`;

    candidates.forEach(c => {
      const opt = document.createElement('div');
      const isCurrent = node.name && node.name.toLowerCase() === c.name.toLowerCase();
      opt.className = `node-dropdown-option ${isCurrent ? 'is-current' : ''}`;
      opt.innerHTML = `
        <div style="display:flex;align-items:center;gap:6px;">
          <span class="dropdown-opt-crown">👑</span>
          <span>${c.name}</span>
        </div>
        <span class="dropdown-opt-tag">Advance</span>
      `;

      opt.addEventListener('mousedown', (e) => e.stopPropagation());
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectWinnerFromDropdown(app, node, c.name, wrapperEl);
      });

      menu.appendChild(opt);
    });

    menu.classList.remove('hidden');
  }

  selectWinnerFromDropdown(app, node, winnerName, wrapperEl) {
    const input = wrapperEl.querySelector('.node-name-input');
    if (input) input.value = winnerName;
    this.handleNodeNameChange(app, node, winnerName, input, wrapperEl);
    this.closeAllDropdowns();
    if (app.tournamentStore) app.tournamentStore.markModified();
  }
}

window.ProgressionEngine = ProgressionEngine;
