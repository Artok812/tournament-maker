/**
 * VIEWPORT MANAGER - Pan, Zoom & Viewport Projection
 * Only pans and zooms the canvas container; node placement and layout orientation are handled directly.
 */

class ViewportManager {
  constructor(app) {
    this.app = app;
    this.scale = 1.0;
    this.panX = 80;
    this.panY = 100;

    this.isPanning = false;
    this.panStartX = 0;
    this.panStartY = 0;

    this.isDraggingFlyingBox = false;
    this.flyingOffset = { x: 0, y: 0 };

    this.initDOM();
    this.initEvents();
  }

  initDOM() {
    this.viewport = document.getElementById('viewportWorkspace');
    this.canvasContainer = document.getElementById('canvasTransformContainer');
    this.flyingBox = document.getElementById('flyingControlBox');

    // Zoom Buttons
    this.btnZoomIn = document.getElementById('btnZoomIn');
    this.btnZoomOut = document.getElementById('btnZoomOut');
    this.btnZoomReset = document.getElementById('btnZoomReset');
    this.btnFitScreen = document.getElementById('btnFitScreen');

    // Orientation / Transform Buttons
    this.btnRotateCCW = document.getElementById('btnRotateCCW');
    this.btnRotateCW = document.getElementById('btnRotateCW');
    this.btnFlipH = document.getElementById('btnFlipH');
    this.btnFlipV = document.getElementById('btnFlipV');
  }

  initEvents() {
    if (!this.viewport) return;

    // Pan with mouse
    this.viewport.addEventListener('mousedown', (e) => {
      if (e.target.closest('.participant-node, .flying-box, .canvas-controls, .btn, input, .node-dropdown-menu, .champion-node-box, .node-floating-note')) return;
      this.isPanning = true;
      this.panStartX = e.clientX - this.panX;
      this.panStartY = e.clientY - this.panY;
      this.viewport.style.cursor = 'grabbing';
    });

    window.addEventListener('mousemove', (e) => {
      if (this.isPanning) {
        this.panX = e.clientX - this.panStartX;
        this.panY = e.clientY - this.panStartY;
        this.updateCanvasTransform();
      } else if (this.isDraggingFlyingBox) {
        this.handleFlyingBoxMove(e);
      }
    });

    window.addEventListener('mouseup', () => {
      if (this.isPanning) {
        this.isPanning = false;
        this.viewport.style.cursor = 'grab';
      }
      if (this.isDraggingFlyingBox) {
        this.isDraggingFlyingBox = false;
        if (this.flyingBox) this.flyingBox.style.cursor = 'grab';
      }
    });

    // Zoom with mouse wheel
    this.viewport.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = this.viewport.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      this.zoomAt(mouseX, mouseY, factor);
    }, { passive: false });

    // Zoom Controls
    if (this.btnZoomIn) this.btnZoomIn.addEventListener('click', () => this.zoomCenter(1.2));
    if (this.btnZoomOut) this.btnZoomOut.addEventListener('click', () => this.zoomCenter(0.8));
    if (this.btnZoomReset) this.btnZoomReset.addEventListener('click', () => this.resetZoom());
    if (this.btnFitScreen) this.btnFitScreen.addEventListener('click', () => this.fitToScreen());

    // Orientation Controls
    if (this.btnRotateCCW) {
      this.btnRotateCCW.addEventListener('click', (e) => {
        e.stopPropagation();
        this.app.rotateBracket(-90);
      });
    }

    if (this.btnRotateCW) {
      this.btnRotateCW.addEventListener('click', (e) => {
        e.stopPropagation();
        this.app.rotateBracket(90);
      });
    }

    if (this.btnFlipH) {
      this.btnFlipH.addEventListener('click', (e) => {
        e.stopPropagation();
        this.app.toggleFlipH();
      });
    }

    if (this.btnFlipV) {
      this.btnFlipV.addEventListener('click', (e) => {
        e.stopPropagation();
        this.app.toggleFlipV();
      });
    }

    // Flying Box drag grip
    if (this.flyingBox) {
      const grip = this.flyingBox.querySelector('.flying-header');
      if (grip) {
        grip.addEventListener('mousedown', (e) => {
          this.isDraggingFlyingBox = true;
          const rect = this.flyingBox.getBoundingClientRect();
          this.flyingOffset.x = e.clientX - rect.left;
          this.flyingOffset.y = e.clientY - rect.top;
          this.flyingBox.style.cursor = 'grabbing';
          e.stopPropagation();
        });
      }
    }
  }

  handleFlyingBoxMove(e) {
    if (!this.isDraggingFlyingBox || !this.flyingBox) return;
    const newLeft = Math.max(10, Math.min(window.innerWidth - 270, e.clientX - this.flyingOffset.x));
    const newTop = Math.max(10, Math.min(window.innerHeight - 200, e.clientY - this.flyingOffset.y));
    this.flyingBox.style.left = `${newLeft}px`;
    this.flyingBox.style.top = `${newTop}px`;
  }

  zoomAt(viewX, viewY, factor) {
    const newScale = Math.min(2.5, Math.max(0.3, this.scale * factor));
    if (newScale === this.scale) return;

    this.panX = viewX - (viewX - this.panX) * (newScale / this.scale);
    this.panY = viewY - (viewY - this.panY) * (newScale / this.scale);
    this.scale = newScale;

    this.updateCanvasTransform();
  }

  zoomCenter(factor) {
    if (!this.viewport) return;
    const rect = this.viewport.getBoundingClientRect();
    this.zoomAt(rect.width / 2, rect.height / 2, factor);
  }

  resetZoom() {
    this.scale = 1.0;
    this.panX = 80;
    this.panY = 100;
    this.updateCanvasTransform();
  }

  fitToScreen() {
    if (!this.viewport || !this.app.nodes || this.app.nodes.length === 0) return;
    const vRect = this.viewport.getBoundingClientRect();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    this.app.nodes.forEach(n => {
      if (n.x < minX) minX = n.x;
      if (n.y < minY) minY = n.y;
      const nw = n.width || 120;
      const nh = n.height || 80;
      if (n.x + nw > maxX) maxX = n.x + nw;
      if (n.y + nh > maxY) maxY = n.y + nh;
    });

    const champBox = document.getElementById('championStageBox');
    if (champBox) {
      const cLeft = parseFloat(champBox.style.left) || 0;
      const cTop = parseFloat(champBox.style.top) || 0;
      if (cLeft < minX) minX = cLeft;
      if (cTop < minY) minY = cTop;
      if (cLeft + 200 > maxX) maxX = cLeft + 200;
      if (cTop + 120 > maxY) maxY = cTop + 120;
    }

    const cWidth = (maxX - minX) + 120;
    const cHeight = (maxY - minY) + 120;

    const fitScale = Math.min(1.0, Math.max(0.35, Math.min(vRect.width / cWidth, vRect.height / cHeight) * 0.9));
    this.scale = fitScale;
    this.panX = Math.max(30, (vRect.width - (maxX + minX) * fitScale) / 2);
    this.panY = Math.max(40, (vRect.height - (maxY + minY) * fitScale) / 2);

    this.updateCanvasTransform();
  }

  updateCanvasTransform() {
    if (!this.canvasContainer) return;
    this.canvasContainer.style.transform = `translate3d(${this.panX}px, ${this.panY}px, 0) scale(${this.scale})`;
    if (this.btnZoomReset) {
      this.btnZoomReset.textContent = `${Math.round(this.scale * 100)}%`;
    }
    this.updateTransformButtonsUI();
  }

  updateTransformButtonsUI() {
    const dir = this.app.direction || 'LR';
    const flipV = !!this.app.flipV;

    if (this.btnRotateCW) {
      this.btnRotateCW.classList.toggle('is-active', dir === 'TB');
    }
    if (this.btnRotateCCW) {
      this.btnRotateCCW.classList.toggle('is-active', dir === 'BT');
    }
    if (this.btnFlipH) {
      this.btnFlipH.classList.toggle('is-active', dir === 'RL');
    }
    if (this.btnFlipV) {
      this.btnFlipV.classList.toggle('is-active', flipV);
    }
  }

  clientToCanvas(clientX, clientY) {
    if (!this.canvasContainer || !this.viewport) {
      return { x: clientX, y: clientY };
    }
    const vpRect = this.viewport.getBoundingClientRect();
    return {
      x: (clientX - vpRect.left - this.panX) / this.scale,
      y: (clientY - vpRect.top - this.panY) / this.scale
    };
  }
}

window.ViewportManager = ViewportManager;
