/**
 * BRACKETEER - Canvas Poster Exporter
 * Generates an ultra-crisp high-DPI (2.5x retina) PNG tournament poster from the canvas state.
 */

class CanvasExporter {
  static exportPoster(app) {
    if (!app || !app.nodes || app.nodes.length === 0) return;

    const defaultW = (window.BRACKET_CONFIG && window.BRACKET_CONFIG.DIMENSIONS.DEFAULT_WIDTH) || 150;
    const defaultH = (window.BRACKET_CONFIG && window.BRACKET_CONFIG.DIMENSIONS.DEFAULT_HEIGHT) || 100;

    // 1. Calculate precise bounding box across ALL nodes & Champion stage
    let minX = Infinity, minY = Infinity;
    let maxX = -Infinity, maxY = -Infinity;

    app.nodes.forEach(n => {
      if (n.x < minX) minX = n.x;
      if (n.y < minY) minY = n.y;
      const nw = n.width || defaultW;
      const nh = n.height || defaultH;
      if (n.x + nw > maxX) maxX = n.x + nw;
      if (n.y + nh > maxY) maxY = n.y + nh;
    });

    // Check champion box position if finals round exists
    const champBox = document.getElementById('championStageBox');
    let champLeft = null, champTop = null;
    let hasChampBox = false;

    if (app.numRounds >= 1 && champBox) {
      champLeft = parseFloat(champBox.style.left) || (app.champPos ? app.champPos.x : 0);
      champTop = parseFloat(champBox.style.top) || (app.champPos ? app.champPos.y : 0);
      hasChampBox = true;

      if (champLeft < minX) minX = champLeft;
      if (champTop < minY) minY = champTop;
      if (champLeft + 210 > maxX) maxX = champLeft + 210;
      if (champTop + 115 > maxY) maxY = champTop + 115;
    }

    if (!isFinite(minX) || !isFinite(minY)) {
      minX = 0; minY = 0; maxX = 1000; maxY = 600;
    }

    // 2. Poster Dimensions & Auto-Centering Margins
    const padX = 70;
    const padY = 50;
    const headerH = 110;
    const footerH = 45;

    const contentWidth = maxX - minX;
    const contentHeight = maxY - minY;

    const width = Math.max(960, Math.round(contentWidth + padX * 2));
    const height = Math.round(contentHeight + padY * 2 + headerH + footerH);

    // Coordinate translation offsets (centers bracket inside poster canvas)
    const offsetX = Math.round(padX + (width - padX * 2 - contentWidth) / 2 - minX);
    const offsetY = Math.round(headerH + padY + (height - headerH - footerH - padY * 2 - contentHeight) / 2 - minY);

    // 3. High-DPI Retina Canvas Setup
    const canvas = document.createElement('canvas');
    const dpr = 2.5; // Ultra-crisp 2.5x resolution
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const isLight = document.body.classList.contains('theme-light');
    const dir = app.direction || 'LR';

    // Helper: Rounded Rectangle
    const drawRoundRect = (x, y, w, h, r) => {
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x, y, w, h, r);
      } else {
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.arcTo(x + w, y, x + w, y + r, r);
        ctx.lineTo(x + w, y + h - r);
        ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
        ctx.lineTo(x + r, y + h);
        ctx.arcTo(x, y + h, x, y + h - r, r);
        ctx.lineTo(x, y + r);
        ctx.arcTo(x, y, x + r, y, r);
      }
    };

    // 4. Background Gradient
    const bgGrad = ctx.createRadialGradient(width / 2, height * 0.2, 50, width / 2, height / 2, Math.max(width, height));
    if (isLight) {
      bgGrad.addColorStop(0, '#ffffff');
      bgGrad.addColorStop(1, '#edf2f7');
    } else {
      bgGrad.addColorStop(0, '#0d1326');
      bgGrad.addColorStop(1, '#05070d');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 5. Subtle Grid Dots Pattern
    ctx.fillStyle = isLight ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.04)';
    const dotSpacing = 24;
    for (let gx = dotSpacing; gx < width; gx += dotSpacing) {
      for (let gy = dotSpacing; gy < height; gy += dotSpacing) {
        ctx.beginPath();
        ctx.arc(gx, gy, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Outer subtle framing border
    ctx.strokeStyle = isLight ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1;
    drawRoundRect(14, 14, width - 28, height - 28, 16);
    ctx.stroke();

    // 6. Header Banner
    const bannerX = 28;
    const bannerY = 28;
    const bannerW = width - 56;
    const bannerH = 76;

    // Header card background
    ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.9)' : 'rgba(17, 24, 39, 0.75)';
    ctx.strokeStyle = isLight ? 'rgba(203, 213, 225, 0.8)' : 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    drawRoundRect(bannerX, bannerY, bannerW, bannerH, 12);
    ctx.fill();
    ctx.stroke();

    // Brand tag pill
    const tagX = bannerX + 20;
    const tagY = bannerY + 14;
    const tagW = 100;
    const tagH = 20;
    ctx.fillStyle = isLight ? 'rgba(2, 132, 199, 0.1)' : 'rgba(0, 240, 255, 0.12)';
    ctx.strokeStyle = isLight ? '#0284c7' : '#00f0ff';
    ctx.lineWidth = 1;
    drawRoundRect(tagX, tagY, tagW, tagH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isLight ? '#0284c7' : '#00f0ff';
    ctx.font = 'bold 10px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('❖ BRACKETEER', tagX + tagW / 2, tagY + tagH / 2);

    // Tournament Title
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = isLight ? '#0f172a' : '#ffffff';
    ctx.font = '800 22px "Outfit", sans-serif';
    const tourneyTitle = (app.tournamentTitle || 'Tournament Bracket').trim();
    ctx.fillText(tourneyTitle, tagX, bannerY + 60);

    // Header Right: Info Badges
    const badgeText1 = `${app.participantCount} Participants`;
    const badgeText2 = `${app.numRounds} Rounds`;
    const isLower = app.progressionEngine && app.progressionEngine.scoreMode === 'lower';
    const badgeText3 = isLower ? '⏱ Lower Score Wins' : '🏆 Higher Score Wins';

    const badges = [badgeText3, badgeText2, badgeText1];
    let badgeCurX = bannerX + bannerW - 20;

    badges.forEach(txt => {
      ctx.font = '600 11px "Outfit", sans-serif';
      const tw = ctx.measureText(txt).width;
      const bw = tw + 20;
      const bx = badgeCurX - bw;
      const by = bannerY + (bannerH - 28) / 2;

      ctx.fillStyle = isLight ? 'rgba(0, 0, 0, 0.04)' : 'rgba(255, 255, 255, 0.06)';
      ctx.strokeStyle = isLight ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      drawRoundRect(bx, by, bw, 28, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isLight ? '#475569' : '#94a3b8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, bx + bw / 2, by + 14);

      badgeCurX = bx - 10;
    });

    // 7. Render Curved Connectors (SVG Edges) onto Canvas
    const edgesToDraw = [];

    // Inter-round node edges
    app.nodes.forEach(sourceNode => {
      if (!sourceNode.feedsToId) return;
      const targetNode = app.nodes.find(n => n.id === sourceNode.feedsToId);
      if (!targetNode) return;

      let x1, y1, x2, y2, cp1x, cp1y, cp2x, cp2y;

      const sW = sourceNode.width || defaultW;
      const sH = sourceNode.height || defaultH;
      const tW = targetNode.width || defaultW;
      const tH = targetNode.height || defaultH;

      if (dir === 'LR') {
        x1 = sourceNode.x + sW + offsetX;
        y1 = sourceNode.y + sH / 2 + offsetY;
        x2 = targetNode.x + offsetX;
        y2 = targetNode.y + tH / 2 + offsetY;
        const midX = x1 + (x2 - x1) * 0.55;
        cp1x = midX; cp1y = y1; cp2x = midX; cp2y = y2;
      } else if (dir === 'RL') {
        x1 = sourceNode.x + offsetX;
        y1 = sourceNode.y + sH / 2 + offsetY;
        x2 = targetNode.x + tW + offsetX;
        y2 = targetNode.y + tH / 2 + offsetY;
        const midX = x1 + (x2 - x1) * 0.55;
        cp1x = midX; cp1y = y1; cp2x = midX; cp2y = y2;
      } else if (dir === 'TB') {
        x1 = sourceNode.x + sW / 2 + offsetX;
        y1 = sourceNode.y + sH + offsetY;
        x2 = targetNode.x + tW / 2 + offsetX;
        y2 = targetNode.y + offsetY;
        const midY = y1 + (y2 - y1) * 0.55;
        cp1x = x1; cp1y = midY; cp2x = x2; cp2y = midY;
      } else {
        // BT
        x1 = sourceNode.x + sW / 2 + offsetX;
        y1 = sourceNode.y + offsetY;
        x2 = targetNode.x + tW / 2 + offsetX;
        y2 = targetNode.y + tH + offsetY;
        const midY = y1 + (y2 - y1) * 0.55;
        cp1x = x1; cp1y = midY; cp2x = x2; cp2y = midY;
      }

      const isBlue = !!(
        sourceNode.isWinner &&
        sourceNode.name &&
        targetNode.name &&
        targetNode.name.toLowerCase() === sourceNode.name.toLowerCase()
      );

      edgesToDraw.push({ x1, y1, cp1x, cp1y, cp2x, cp2y, x2, y2, isBlue });
    });

    // Finals to Champion Podium edges
    if (app.numRounds >= 1 && hasChampBox) {
      const finalsNodes = app.nodes.filter(n => n.round === app.numRounds - 1);
      if (finalsNodes.length === 2) {
        finalsNodes.forEach(fNode => {
          let x1, y1, x2, y2, cp1x, cp1y, cp2x, cp2y;
          const fW = fNode.width || defaultW;
          const fH = fNode.height || defaultH;

          if (dir === 'LR') {
            x1 = fNode.x + fW + offsetX;
            y1 = fNode.y + fH / 2 + offsetY;
            x2 = champLeft + offsetX;
            y2 = champTop + 50 + offsetY;
            const midX = x1 + (x2 - x1) * 0.55;
            cp1x = midX; cp1y = y1; cp2x = midX; cp2y = y2;
          } else if (dir === 'RL') {
            x1 = fNode.x + offsetX;
            y1 = fNode.y + fH / 2 + offsetY;
            x2 = champLeft + 200 + offsetX;
            y2 = champTop + 50 + offsetY;
            const midX = x1 + (x2 - x1) * 0.55;
            cp1x = midX; cp1y = y1; cp2x = midX; cp2y = y2;
          } else if (dir === 'TB') {
            x1 = fNode.x + fW / 2 + offsetX;
            y1 = fNode.y + fH + offsetY;
            x2 = champLeft + 100 + offsetX;
            y2 = champTop + offsetY;
            const midY = y1 + (y2 - y1) * 0.55;
            cp1x = x1; cp1y = midY; cp2x = x2; cp2y = midY;
          } else {
            // BT
            x1 = fNode.x + fW / 2 + offsetX;
            y1 = fNode.y + offsetY;
            x2 = champLeft + 100 + offsetX;
            y2 = champTop + 110 + offsetY;
            const midY = y1 + (y2 - y1) * 0.55;
            cp1x = x1; cp1y = midY; cp2x = x2; cp2y = midY;
          }

          const isBlue = !!(fNode.isWinner && fNode.name);
          edgesToDraw.push({ x1, y1, cp1x, cp1y, cp2x, cp2y, x2, y2, isBlue });
        });
      }
    }

    // Draw inactive edges first
    edgesToDraw.filter(e => !e.isBlue).forEach(e => {
      ctx.beginPath();
      ctx.moveTo(e.x1, e.y1);
      ctx.bezierCurveTo(e.cp1x, e.cp1y, e.cp2x, e.cp2y, e.x2, e.y2);
      ctx.strokeStyle = isLight ? 'rgba(100, 116, 139, 0.35)' : 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Draw active glowing edges on top
    edgesToDraw.filter(e => e.isBlue).forEach(e => {
      ctx.save();
      ctx.shadowColor = 'rgba(0, 240, 255, 0.7)';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(e.x1, e.y1);
      ctx.bezierCurveTo(e.cp1x, e.cp1y, e.cp2x, e.cp2y, e.x2, e.y2);
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    });

    // 8. Render Participant Cards (Nodes)
    app.nodes.forEach(node => {
      const nx = node.x + offsetX;
      const ny = node.y + offsetY;
      const nw = node.width || defaultW;
      const nh = node.height || defaultH;

      ctx.save();

      // Card Background & Border
      if (node.isWinner) {
        ctx.shadowColor = 'rgba(0, 240, 255, 0.35)';
        ctx.shadowBlur = 12;
        const winGrad = ctx.createLinearGradient(nx, ny, nx + nw, ny);
        if (isLight) {
          winGrad.addColorStop(0, '#e0f2fe');
          winGrad.addColorStop(1, '#f0f9ff');
        } else {
          winGrad.addColorStop(0, '#151f38');
          winGrad.addColorStop(1, '#0e2942');
        }
        ctx.fillStyle = winGrad;
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 1.5;
      } else {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.2)';
        ctx.shadowBlur = 6;
        ctx.fillStyle = isLight ? '#ffffff' : '#141a2e';
        ctx.strokeStyle = isLight ? '#cbd5e1' : 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = 1;
      }

      drawRoundRect(nx, ny, nw, nh, 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Row 1: Grip handle dots (⠿)
      ctx.fillStyle = isLight ? '#94a3b8' : '#475569';
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 2; c++) {
          ctx.beginPath();
          ctx.arc(nx + 8 + c * 3, ny + 15 + r * 4.5, 1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Seed Pill
      let textStartX = nx + 18;
      if (node.seed) {
        const seedW = 18;
        const seedH = 16;
        const seedX = nx + 17;
        const seedY = ny + 12;

        if (node.isWinner) {
          ctx.fillStyle = '#00f0ff';
          drawRoundRect(seedX, seedY, seedW, seedH, 3);
          ctx.fill();
          ctx.fillStyle = '#030712';
        } else if (node.hasBye) {
          ctx.fillStyle = 'rgba(234, 179, 8, 0.25)';
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1;
          drawRoundRect(seedX, seedY, seedW, seedH, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fbbf24';
        } else {
          ctx.fillStyle = isLight ? '#f1f5f9' : 'rgba(255, 255, 255, 0.08)';
          drawRoundRect(seedX, seedY, seedW, seedH, 3);
          ctx.fill();
          ctx.fillStyle = isLight ? '#64748b' : '#94a3b8';
        }

        ctx.font = '700 8.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#${node.seed}`, seedX + seedW / 2, seedY + seedH / 2);

        textStartX = seedX + seedW + 5;
      }

      // Participant Name (Row 1)
      const participantName = (node.name || '').trim();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const maxTextW = nx + nw - 8 - textStartX;
      if (participantName) {
        ctx.font = node.isWinner ? '800 12px "Outfit", sans-serif' : '600 12px "Outfit", sans-serif';
        ctx.fillStyle = isLight ? '#0f172a' : '#ffffff';
        let displayName = participantName;
        if (ctx.measureText(displayName).width > maxTextW) {
          while (displayName.length > 1 && ctx.measureText(displayName + '…').width > maxTextW) {
            displayName = displayName.slice(0, -1);
          }
          displayName += '…';
        }
        ctx.fillText(displayName, textStartX, ny + 20);
      } else {
        ctx.font = '500 11px "Outfit", sans-serif';
        ctx.fillStyle = isLight ? '#94a3b8' : '#64748b';
        ctx.fillText('TBD', textStartX, ny + 20);
      }

      // Row 2: Score Pill & Winner Indicator Dot (aligned bottom right)
      const scoreW = 28;
      const scoreH = 22;
      const scoreX = nx + 12;
      const scoreY = ny + nh - 32;

      ctx.fillStyle = isLight ? '#f8fafc' : '#0a0e1a';
      ctx.strokeStyle = node.isWinner ? '#00f0ff' : (isLight ? '#cbd5e1' : 'rgba(255, 255, 255, 0.12)');
      ctx.lineWidth = 1;
      drawRoundRect(scoreX, scoreY, scoreW, scoreH, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = node.isWinner ? (isLight ? '#0284c7' : '#00f0ff') : (isLight ? '#0f172a' : '#ffffff');
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${node.score || 0}`, scoreX + scoreW / 2, scoreY + scoreH / 2);

      // Winner Indicator Dot
      const dotCenterX = nx + nw - 16;
      const dotCenterY = ny + nh - 21;
      ctx.beginPath();
      ctx.arc(dotCenterX, dotCenterY, 5, 0, Math.PI * 2);
      if (node.isWinner) {
        ctx.fillStyle = '#00f0ff';
        ctx.fill();
      } else {
        ctx.strokeStyle = isLight ? '#cbd5e1' : '#475569';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    });

    // 9. Champion Podium Box
    if (app.numRounds >= 1 && hasChampBox) {
      const cx = champLeft + offsetX;
      const cy = champTop + offsetY;
      const cw = 200;
      const ch = 105;

      const finalsNodes = app.nodes.filter(n => n.round === app.numRounds - 1);
      const winnerNode = finalsNodes.find(n => n.isWinner);
      const champName = app.champion && app.champion.name 
        ? app.champion.name 
        : (winnerNode && winnerNode.name ? winnerNode.name : '');

      ctx.save();
      // Glowing ambient aura
      ctx.shadowColor = 'rgba(245, 158, 11, 0.55)';
      ctx.shadowBlur = 22;

      const champGrad = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
      if (isLight) {
        champGrad.addColorStop(0, '#fef3c7');
        champGrad.addColorStop(1, '#ffffff');
      } else {
        champGrad.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
        champGrad.addColorStop(1, '#141a2e');
      }
      ctx.fillStyle = champGrad;
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;

      drawRoundRect(cx, cy, cw, ch, 14);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Trophy Icon 🏆
      ctx.font = '26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏆', cx + cw / 2, cy + 28);

      // "CHAMPION" Label
      ctx.font = '800 11px "Outfit", sans-serif';
      ctx.fillStyle = '#f59e0b';
      ctx.fillText('CHAMPION', cx + cw / 2, cy + 50);

      // Champion Name Plate Box
      const plateW = 166;
      const plateH = 30;
      const plateX = cx + (cw - plateW) / 2;
      const plateY = cy + 62;

      ctx.fillStyle = isLight ? '#ffffff' : 'rgba(0, 0, 0, 0.4)';
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.6)';
      ctx.lineWidth = 1;
      drawRoundRect(plateX, plateY, plateW, plateH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.font = champName ? '800 14px "Outfit", sans-serif' : '500 13px "Outfit", sans-serif';
      ctx.fillStyle = champName ? (isLight ? '#b45309' : '#fbbf24') : (isLight ? '#94a3b8' : '#64748b');
      ctx.fillText(champName || 'TBD', cx + cw / 2, plateY + plateH / 2);
    }

    // 10. Footer Watermark
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '500 11px "Outfit", sans-serif';
    ctx.fillStyle = isLight ? '#94a3b8' : '#475569';
    const dateStr = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    ctx.fillText(`Exported on ${dateStr}`, bannerX + 4, height - 24);

    ctx.textAlign = 'right';
    ctx.fillText('Bracketeer • Interactive Tournament Canvas', bannerX + bannerW - 4, height - 24);

    // 11. Download the generated PNG
    const safeTitle = (app.tournamentTitle || 'tournament').replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
    const link = document.createElement('a');
    link.download = `${safeTitle}_bracket.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }
}

if (typeof window !== 'undefined') {
  window.CanvasExporter = CanvasExporter;
}
