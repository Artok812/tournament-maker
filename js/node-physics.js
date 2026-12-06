/**
 * NODE PHYSICS - Draggable Participant Nodes & Magnetic Bond Physics
 * Freeform repositioning with live SVG curve updates and magnetic peer snapping.
 */

class NodePhysics {
  constructor() {
    this.draggedNode = null;
    this.dragOffset = { x: 0, y: 0 };
    this.snapTargetNode = null;
  }

  startNodeDrag(app, node, el, e) {
    if (node.isBye) return;

    this.draggedNode = {
      node,
      el,
      startX: node.x,
      startY: node.y
    };

    const mouseCanvas = app.viewportManager.clientToCanvas(e.clientX, e.clientY);
    this.dragOffset.x = mouseCanvas.x - node.x;
    this.dragOffset.y = mouseCanvas.y - node.y;

    el.classList.add('is-dragging');
    e.stopPropagation();
  }

  handleNodeDragMove(app, e) {
    if (!this.draggedNode) return;

    const mouseCanvas = app.viewportManager.clientToCanvas(e.clientX, e.clientY);
    const newX = mouseCanvas.x - this.dragOffset.x;
    const newY = mouseCanvas.y - this.dragOffset.y;

    this.draggedNode.node.x = newX;
    this.draggedNode.node.y = newY;
    this.draggedNode.el.style.left = `${newX}px`;
    this.draggedNode.el.style.top = `${newY}px`;

    // Dynamic curve redraw as node moves
    EdgeRenderer.render(app);

    // Check magnetic snap proximity with other nodes in the same round
    this.checkMagneticProximity(app, this.draggedNode.node);
  }

  handleNodeDragEnd(app) {
    if (!this.draggedNode) return;

    this.draggedNode.el.classList.remove('is-dragging');

    // If magnetically snapped to a target node, snap alignment cleanly
    if (this.snapTargetNode) {
      const targetEl = document.getElementById(this.snapTargetNode.id);
      if (targetEl) targetEl.classList.remove('magnetic-snap-target');

      // Magnetically align vertically with matched pair
      this.draggedNode.node.x = this.snapTargetNode.x;
      this.draggedNode.el.style.left = `${this.draggedNode.node.x}px`;
      EdgeRenderer.render(app);
      this.snapTargetNode = null;
    }

    if (app.tournamentStore) app.tournamentStore.markModified();
    this.draggedNode = null;
  }

  checkMagneticProximity(app, node) {
    const snapDistance = 60;
    let closestTarget = null;
    let minDistance = Infinity;

    app.nodes.forEach(other => {
      if (other.id === node.id || other.round !== node.round || other.isBye) return;

      const dist = Math.hypot(node.x - other.x, node.y - other.y);
      if (dist < snapDistance && dist < minDistance) {
        minDistance = dist;
        closestTarget = other;
      }
    });

    if (this.snapTargetNode && this.snapTargetNode !== closestTarget) {
      const prevEl = document.getElementById(this.snapTargetNode.id);
      if (prevEl) prevEl.classList.remove('magnetic-snap-target');
    }

    this.snapTargetNode = closestTarget;

    if (this.snapTargetNode) {
      const targetEl = document.getElementById(this.snapTargetNode.id);
      if (targetEl) targetEl.classList.add('magnetic-snap-target');
    }
  }
}

window.NodePhysics = NodePhysics;
