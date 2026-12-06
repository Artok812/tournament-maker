/**
 * EDGE RENDERER - SVG Curved Connector Lines & Match Click Propagation
 * Connects appropriate anchor edges based on bracket orientation (LR, RL, TB, BT).
 */

class EdgeRenderer {
  static render(app) {
    if (!app.edgesSvgLayer) return;
    app.edgesSvgLayer.innerHTML = '';

    const dir = app.direction || 'LR';
    const fragment = document.createDocumentFragment();

    // 1. Regular inter-round matches
    app.nodes.forEach(sourceNode => {
      if (!sourceNode.feedsToId) return;
      const targetNode = app.nodes.find(n => n.id === sourceNode.feedsToId);
      if (!targetNode) return;

      let x1, y1, x2, y2, pathData;

      const sW = sourceNode.width || 120;
      const sH = sourceNode.height || 80;
      const tW = targetNode.width || 120;
      const tH = targetNode.height || 80;

      if (dir === 'LR') {
        x1 = sourceNode.x + sW;
        y1 = sourceNode.y + sH / 2;
        x2 = targetNode.x;
        y2 = targetNode.y + tH / 2;
        const midX = x1 + (x2 - x1) * 0.55;
        pathData = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
      } else if (dir === 'RL') {
        x1 = sourceNode.x;
        y1 = sourceNode.y + sH / 2;
        x2 = targetNode.x + tW;
        y2 = targetNode.y + tH / 2;
        const midX = x1 + (x2 - x1) * 0.55;
        pathData = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
      } else if (dir === 'TB') {
        x1 = sourceNode.x + sW / 2;
        y1 = sourceNode.y + sH;
        x2 = targetNode.x + tW / 2;
        y2 = targetNode.y;
        const midY = y1 + (y2 - y1) * 0.55;
        pathData = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
      } else {
        // 'BT'
        x1 = sourceNode.x + sW / 2;
        y1 = sourceNode.y;
        x2 = targetNode.x + tW / 2;
        y2 = targetNode.y + tH;
        const midY = y1 + (y2 - y1) * 0.55;
        pathData = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
      }

      const isBlue = !!(
        sourceNode.isWinner &&
        sourceNode.name &&
        targetNode.name &&
        targetNode.name.toLowerCase() === sourceNode.name.toLowerCase()
      );

      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('class', 'connector-edge-group');
      g.setAttribute('title', 'Click line to advance winner to next round');

      const hitbox = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      hitbox.setAttribute('d', pathData);
      hitbox.setAttribute('class', 'connector-edge-hitbox');

      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', pathData);
      path.setAttribute('class', `connector-edge-path ${isBlue ? 'edge-blue' : ''}`);

      g.addEventListener('click', (e) => {
        e.stopPropagation();
        if (sourceNode.name && sourceNode.name.trim()) {
          app.progressionEngine.crownNodeWinner(app, sourceNode);
        }
      });

      g.appendChild(hitbox);
      g.appendChild(path);
      fragment.appendChild(g);
    });

    // 2. Connector from Finals to Champion Podium Box
    if (app.numRounds >= 1) {
      const finalsNodes = app.nodes.filter(n => n.round === app.numRounds - 1);
      const champBox = document.getElementById('championStageBox');
      if (champBox && finalsNodes.length === 2) {
        const champBoxLeft = parseFloat(champBox.style.left) || 0;
        const champBoxTop = parseFloat(champBox.style.top) || 0;

        finalsNodes.forEach(fNode => {
          let x1, y1, x2, y2, pathData;
          const fW = fNode.width || 120;
          const fH = fNode.height || 80;

          if (dir === 'LR') {
            x1 = fNode.x + fW;
            y1 = fNode.y + fH / 2;
            x2 = champBoxLeft;
            y2 = champBoxTop + 50;
            const midX = x1 + (x2 - x1) * 0.55;
            pathData = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
          } else if (dir === 'RL') {
            x1 = fNode.x;
            y1 = fNode.y + fH / 2;
            x2 = champBoxLeft + 200;
            y2 = champBoxTop + 50;
            const midX = x1 + (x2 - x1) * 0.55;
            pathData = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
          } else if (dir === 'TB') {
            x1 = fNode.x + fW / 2;
            y1 = fNode.y + fH;
            x2 = champBoxLeft + 100;
            y2 = champBoxTop;
            const midY = y1 + (y2 - y1) * 0.55;
            pathData = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
          } else {
            // 'BT'
            x1 = fNode.x + fW / 2;
            y1 = fNode.y;
            x2 = champBoxLeft + 100;
            y2 = champBoxTop + 110;
            const midY = y1 + (y2 - y1) * 0.55;
            pathData = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
          }

          const isBlue = !!(fNode.isWinner && fNode.name);

          const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
          g.setAttribute('class', 'connector-edge-group');
          g.setAttribute('title', 'Click line to crown as Champion');

          const hitbox = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          hitbox.setAttribute('d', pathData);
          hitbox.setAttribute('class', 'connector-edge-hitbox');

          const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          path.setAttribute('d', pathData);
          path.setAttribute('class', `connector-edge-path ${isBlue ? 'edge-blue' : ''}`);

          g.addEventListener('click', (e) => {
            e.stopPropagation();
            if (fNode.name && fNode.name.trim()) {
              app.progressionEngine.crownNodeWinner(app, fNode);
            }
          });

          g.appendChild(hitbox);
          g.appendChild(path);
          fragment.appendChild(g);
        });
      }
    }

    app.edgesSvgLayer.appendChild(fragment);
  }
}

window.EdgeRenderer = EdgeRenderer;
