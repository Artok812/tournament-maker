/**
 * BRACKET TREE - Generation, Seeding Math, Geometry & Layout Orientations
 * Supports LR (Left-to-Right), RL (Right-to-Left), TB (Top-to-Bottom), BT (Bottom-to-Top), and vertical flips.
 * Adjusts node positions and initial layout without rotating or inverting text/inputs.
 */

class BracketTree {
  static getBracketSeeds(totalSlots) {
    let list = [1, 2];
    const rounds = Math.round(Math.log2(totalSlots));
    for (let r = 1; r < rounds; r++) {
      const nextList = [];
      const sum = Math.pow(2, r + 1) + 1;
      for (let i = 0; i < list.length; i++) {
        nextList.push(list[i]);
        nextList.push(sum - list[i]);
      }
      list = nextList;
    }
    return list;
  }

  static buildSingleElimTree(count, direction = 'LR', flipV = false) {
    const config = window.BRACKET_CONFIG || {
      DIMENSIONS: { DEFAULT_WIDTH: 150, DEFAULT_HEIGHT: 100 },
      PARTICIPANTS: { MIN: 2, MAX: 64 }
    };
    if (count < config.PARTICIPANTS.MIN) count = config.PARTICIPANTS.MIN;
    const P = Math.pow(2, Math.ceil(Math.log2(count)));
    const numRounds = Math.log2(P);
    const fullSeeds = this.getBracketSeeds(P);
    const defaultWidth = config.DIMENSIONS.DEFAULT_WIDTH;
    const defaultHeight = config.DIMENSIONS.DEFAULT_HEIGHT;

    const nodes = [];

    // 1. Generate Round 0 (Play-in / Leaf round)
    for (let m = 0; m < P / 2; m++) {
      const s0 = fullSeeds[m * 2];
      const s1 = fullSeeds[m * 2 + 1];

      if (s1 <= count) {
        const topNode = {
          id: `node_0_${m}_0`,
          round: 0,
          matchIndex: m,
          slot: 0,
          seed: s0,
          name: '',
          score: 0,
          width: defaultWidth,
          height: defaultHeight,
          x: 0,
          y: 0,
          initialX: 0,
          initialY: 0,
          pairedNodeId: `node_0_${m}_1`,
          feedsToId: numRounds > 1 ? `node_1_${Math.floor(m / 2)}_${m % 2}` : null,
          feederTopId: null,
          feederBottomId: null
        };

        const bottomNode = {
          id: `node_0_${m}_1`,
          round: 0,
          matchIndex: m,
          slot: 1,
          seed: s1,
          name: '',
          score: 0,
          width: defaultWidth,
          height: defaultHeight,
          x: 0,
          y: 0,
          initialX: 0,
          initialY: 0,
          pairedNodeId: `node_0_${m}_0`,
          feedsToId: numRounds > 1 ? `node_1_${Math.floor(m / 2)}_${m % 2}` : null,
          feederTopId: null,
          feederBottomId: null
        };

        nodes.push(topNode, bottomNode);
      }
    }

    // 2. Generate Subsequent Rounds (r = 1 to numRounds - 1)
    for (let r = 1; r < numRounds; r++) {
      const matchCount = P / Math.pow(2, r + 1);

      for (let m = 0; m < matchCount; m++) {
        for (let s = 0; s < 2; s++) {
          const feederMatchIndex = m * 2 + s;

          let seedVal = '';
          let feederTopId = null;
          let feederBottomId = null;
          let hasBye = false;

          if (r === 1) {
            const feederTopNode = nodes.find(n => n.id === `node_0_${feederMatchIndex}_0`);
            const feederBottomNode = nodes.find(n => n.id === `node_0_${feederMatchIndex}_1`);

            if (feederTopNode && feederBottomNode) {
              feederTopId = feederTopNode.id;
              feederBottomId = feederBottomNode.id;
            } else {
              const origS0 = fullSeeds[feederMatchIndex * 2];
              seedVal = origS0 <= count ? origS0 : '';
              hasBye = true;
            }
          } else {
            feederTopId = `node_${r - 1}_${feederMatchIndex}_0`;
            feederBottomId = `node_${r - 1}_${feederMatchIndex}_1`;
          }

          const node = {
            id: `node_${r}_${m}_${s}`,
            round: r,
            matchIndex: m,
            slot: s,
            seed: seedVal,
            hasBye: hasBye,
            name: '',
            score: 0,
            width: defaultWidth,
            height: defaultHeight,
            x: 0,
            y: 0,
            initialX: 0,
            initialY: 0,
            pairedNodeId: `node_${r}_${m}_${1 - s}`,
            feedsToId: r < numRounds - 1 ? `node_${r + 1}_${Math.floor(m / 2)}_${m % 2}` : null,
            feederTopId: feederTopId,
            feederBottomId: feederBottomId
          };

          nodes.push(node);
        }
      }
    }

    const champPos = this.calculateLayout(nodes, count, numRounds, direction, flipV);

    return { nodes, numRounds, champPos };
  }

  static calculateLayout(nodes, count, numRounds, direction = 'LR', flipV = false) {
    const config = window.BRACKET_CONFIG || {
      DIMENSIONS: { DEFAULT_WIDTH: 150, DEFAULT_HEIGHT: 100 },
      LAYOUT: {
        ROUND_GAP_X: 80,
        PAIR_GAP_Y: 12,
        MATCH_GAP_Y: 32,
        ROUND_GAP_Y: 70,
        PAIR_GAP_X: 14,
        MATCH_GAP_X: 28,
        CHAMPION_OFFSET_Y: 50,
      }
    };
    const P = Math.pow(2, Math.ceil(Math.log2(count)));
    const nodeWidth = (nodes && nodes[0] && nodes[0].width) ? nodes[0].width : config.DIMENSIONS.DEFAULT_WIDTH;
    const nodeHeight = (nodes && nodes[0] && nodes[0].height) ? nodes[0].height : config.DIMENSIONS.DEFAULT_HEIGHT;

    let champPos = { x: 0, y: 0 };

    if (direction === 'LR' || direction === 'RL') {
      const colWidth = nodeWidth;
      const roundGap = config.LAYOUT.ROUND_GAP_X;
      const colStride = colWidth + roundGap;
      const pairGap = config.LAYOUT.PAIR_GAP_Y;
      const matchGap = config.LAYOUT.MATCH_GAP_Y;
      const baseMatchHeight = nodeHeight * 2 + pairGap;
      const matchStride = baseMatchHeight + matchGap;

      const getMatchCenterY = (r, m) => {
        if (r === 0) {
          let center = 40 + m * matchStride + baseMatchHeight / 2;
          if (flipV) {
            const totalMatches = P / 2;
            const flippedM = totalMatches - 1 - m;
            center = 40 + flippedM * matchStride + baseMatchHeight / 2;
          }
          return center;
        }
        return (getMatchCenterY(r - 1, 2 * m) + getMatchCenterY(r - 1, 2 * m + 1)) / 2;
      };

      nodes.forEach(node => {
        const mCenter = getMatchCenterY(node.round, node.matchIndex);
        const yTop = mCenter - nodeHeight - pairGap / 2;
        const yBottom = mCenter + pairGap / 2;
        const effectiveSlot = flipV ? (1 - node.slot) : node.slot;
        const yPos = effectiveSlot === 0 ? yTop : yBottom;

        let xPos = 40;
        if (direction === 'LR') {
          xPos = 40 + node.round * colStride;
        } else {
          // 'RL': Right-to-Left (Round 0 on far right, Finals on left)
          xPos = 40 + 220 + (numRounds - 1 - node.round) * colStride;
        }

        node.x = xPos;
        node.y = yPos;
        node.initialX = xPos;
        node.initialY = yPos;
      });

      // Position Champion Box
      const finalsNodes = nodes.filter(n => n.round === numRounds - 1);
      const finalsCenterY = finalsNodes.length === 2
        ? (finalsNodes[0].y + finalsNodes[1].y + nodeHeight) / 2 - 50
        : 200;

      if (direction === 'LR') {
        champPos = {
          x: 40 + numRounds * colStride + 20,
          y: finalsCenterY
        };
      } else {
        champPos = {
          x: 40,
          y: finalsCenterY
        };
      }
    } else {
      // Vertical Layouts ('TB' and 'BT')
      const rowHeight = nodeHeight;
      const roundGapY = config.LAYOUT.ROUND_GAP_Y;
      const rowStride = rowHeight + roundGapY;
      const pairGapX = config.LAYOUT.PAIR_GAP_X;
      const matchGapX = config.LAYOUT.MATCH_GAP_X;
      const baseMatchWidth = nodeWidth * 2 + pairGapX;
      const matchStrideX = baseMatchWidth + matchGapX;

      const getMatchCenterX = (r, m) => {
        if (r === 0) {
          let center = 40 + m * matchStrideX + baseMatchWidth / 2;
          if (flipV) {
            const totalMatches = P / 2;
            const flippedM = totalMatches - 1 - m;
            center = 40 + flippedM * matchStrideX + baseMatchWidth / 2;
          }
          return center;
        }
        return (getMatchCenterX(r - 1, 2 * m) + getMatchCenterX(r - 1, 2 * m + 1)) / 2;
      };

      nodes.forEach(node => {
        const mCenter = getMatchCenterX(node.round, node.matchIndex);
        const xLeft = mCenter - nodeWidth - pairGapX / 2;
        const xRight = mCenter + pairGapX / 2;
        const effectiveSlot = flipV ? (1 - node.slot) : node.slot;
        const xPos = effectiveSlot === 0 ? xLeft : xRight;

        let yPos = 50;
        if (direction === 'TB') {
          yPos = 50 + node.round * rowStride;
        } else {
          // 'BT': Bottom-to-Top (Round 0 at bottom, Finals at top)
          yPos = 50 + 150 + (numRounds - 1 - node.round) * rowStride;
        }

        node.x = xPos;
        node.y = yPos;
        node.initialX = xPos;
        node.initialY = yPos;
      });

      // Position Champion Box
      const finalsNodes = nodes.filter(n => n.round === numRounds - 1);
      const finalsCenterX = finalsNodes.length === 2
        ? (finalsNodes[0].x + finalsNodes[1].x + nodeWidth) / 2 - 100
        : 300;

      if (direction === 'TB') {
        champPos = {
          x: finalsCenterX,
          y: 50 + numRounds * rowStride + 20
        };
      } else {
        champPos = {
          x: finalsCenterX,
          y: 40
        };
      }
    }

    return champPos;
  }

  static autoAlignNodes(nodes, count, numRounds, direction = 'LR', flipV = false) {
    const champPos = this.calculateLayout(nodes, count, numRounds, direction, flipV);
    nodes.forEach(node => {
      const el = document.getElementById(node.id);
      if (el) {
        el.style.left = `${node.x}px`;
        el.style.top = `${node.y}px`;
      }
    });

    const champBox = document.getElementById('championStageBox');
    if (champBox) {
      champBox.style.left = `${champPos.x}px`;
      champBox.style.top = `${champPos.y}px`;
    }

    return champPos;
  }

  static captureState(nodes, excludeNodeId) {
    const seedMap = new Map();
    const remainingLeafParticipants = [];
    const higherRoundWinners = [];

    nodes.forEach(n => {
      if (n.id === excludeNodeId) return;

      const isStartingSlot = n.round === 0 || (n.round === 1 && n.hasBye);
      if (isStartingSlot) {
        if (n.seed) {
          seedMap.set(n.seed, {
            name: n.name || '',
            score: n.score || 0,
            isWinner: !!n.isWinner
          });
        }
        if (n.name) {
          remainingLeafParticipants.push({
            origSeed: n.seed,
            name: n.name,
            score: n.score || 0,
            isWinner: !!n.isWinner
          });
        }
      } else {
        if (n.name) {
          higherRoundWinners.push({
            round: n.round,
            name: n.name,
            score: n.score || 0,
            isWinner: !!n.isWinner
          });
        }
      }
    });

    return { seedMap, remainingLeafParticipants, higherRoundWinners };
  }

  static restorePreservedState(nodes, preserved) {
    if (!preserved) return;
    const { seedMap, remainingLeafParticipants, higherRoundWinners } = preserved;
    const assignedNames = new Set();

    // 1. Match by exact seed number in the new bracket
    nodes.forEach(n => {
      const isStartingSlot = n.round === 0 || (n.round === 1 && n.hasBye);
      if (isStartingSlot && n.seed && seedMap.has(n.seed)) {
        const data = seedMap.get(n.seed);
        if (data.name) {
          n.name = data.name;
          n.score = data.score;
          n.isWinner = data.isWinner;
          assignedNames.add(data.name.toLowerCase());
        }
      }
    });

    // 2. Assign unassigned participants to empty starting slots
    const unassigned = remainingLeafParticipants.filter(p => !assignedNames.has(p.name.toLowerCase()));
    let unassignedIdx = 0;
    nodes.forEach(n => {
      const isStartingSlot = n.round === 0 || (n.round === 1 && n.hasBye);
      if (isStartingSlot && !n.name && unassignedIdx < unassigned.length) {
        const item = unassigned[unassignedIdx++];
        n.name = item.name;
        n.score = item.score;
        n.isWinner = item.isWinner;
      }
    });

    // 3. Restore higher round winners if feeder exists
    higherRoundWinners.forEach(hw => {
      const targetNode = nodes.find(n => n.round === hw.round && !n.name);
      if (targetNode) {
        const feederTop = nodes.find(n => n.id === targetNode.feederTopId);
        const feederBottom = nodes.find(n => n.id === targetNode.feederBottomId);
        if ((feederTop && feederTop.name && feederTop.name.toLowerCase() === hw.name.toLowerCase()) ||
            (feederBottom && feederBottom.name && feederBottom.name.toLowerCase() === hw.name.toLowerCase())) {
          targetNode.name = hw.name;
          targetNode.score = hw.score;
          targetNode.isWinner = hw.isWinner;
        }
      }
    });
  }

  static clearAllNames(nodes) {
    nodes.forEach(n => {
      n.name = '';
      n.isWinner = false;
      n.score = 0;
      const input = document.querySelector(`#${n.id} .node-name-input`);
      if (input) input.value = '';
      const sInput = document.querySelector(`#${n.id} .node-score-input`);
      if (sInput) sInput.value = 0;
    });
  }
}

window.BracketTree = BracketTree;
