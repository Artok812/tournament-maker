/**
 * NODE NOTES - Floating Matchup Notes & Interactive Resizing
 * Allows participants to attach rich notes with smooth edge/corner resizing,
 * hover previews, auto-close on click-outside or tab-out with unsaved prompt,
 * and persistent storage in JSON while excluding from PNG image exports.
 */

class NodeNotes {
  constructor(app) {
    this.app = app;
    this.activeNoteNodeId = null; // Currently pinned/open note's node ID
    this.hoverTimeout = null;
    this.activeDrag = null;
    this.currentNoteEl = null;

    // Global listeners for resize & reposition dragging
    window.addEventListener('mousemove', (e) => this.handleGlobalMouseMove(e));
    window.addEventListener('mouseup', (e) => this.handleGlobalMouseUp(e));

    // Global click-outside listener (useCapture = true to intercept before canvas pan)
    window.addEventListener('mousedown', (e) => this.handleGlobalMouseDown(e), true);
  }

  /**
   * Check if active note has unsaved edits
   */
  hasUnsavedEdits(node, noteEl) {
    if (!node || !noteEl) return false;
    const textarea = noteEl.querySelector('.note-textarea');
    if (!textarea) return false;
    const currentText = textarea.value.trim();
    const savedText = (node.noteText || '').trim();
    return currentText !== savedText;
  }

  /**
   * Attempt to close note, prompting if unsaved text exists
   */
  attemptCloseNote(app, node, noteEl, textarea) {
    const resolvedApp = app || this.app || window.bracketeerApp || window.app;
    const resolvedNode = node || (resolvedApp && resolvedApp.nodes && this.activeNoteNodeId ? resolvedApp.nodes.find(n => n.id === this.activeNoteNodeId) : null);
    const resolvedEl = noteEl || (this.activeNoteNodeId ? document.getElementById(`note_for_${this.activeNoteNodeId}`) : null);
    const resolvedTextarea = textarea || (resolvedEl ? resolvedEl.querySelector('.note-textarea') : null);

    if (this.hasUnsavedEdits(resolvedNode, resolvedEl)) {
      const confirmExit = window.confirm('Are you sure you want to exit without saving?');
      if (!confirmExit) {
        if (resolvedTextarea) setTimeout(() => resolvedTextarea.focus(), 60);
        return false;
      }
      // Revert unsaved text
      if (resolvedTextarea && resolvedNode) resolvedTextarea.value = resolvedNode.noteText || '';
    }

    this.closeAllNotes();
    return true;
  }

  /**
   * Intercept clicks outside the active note
   */
  handleGlobalMouseDown(e) {
    if (!this.activeNoteNodeId) return;

    const noteEl = document.getElementById(`note_for_${this.activeNoteNodeId}`);
    if (!noteEl || noteEl.classList.contains('hidden')) return;

    // If clicked inside note or inside any note trigger button, allow
    if (e.target.closest('.node-floating-note') || e.target.closest('.node-note-btn')) {
      return;
    }

    const app = this.app || window.bracketeerApp || window.app;
    const node = app && app.nodes ? app.nodes.find(n => n.id === this.activeNoteNodeId) : null;
    const textarea = noteEl.querySelector('.note-textarea');

    const closed = this.attemptCloseNote(app, node, noteEl, textarea);
    if (!closed) {
      // User chose to stay, cancel outside click event
      e.stopPropagation();
      e.preventDefault();
    }
  }

  /**
   * Toggle pinned note open/closed on button click
   */
  toggleNote(app, node, nodeEl) {
    if (this.activeNoteNodeId === node.id) {
      const noteEl = document.getElementById(`note_for_${node.id}`);
      const textarea = noteEl ? noteEl.querySelector('.note-textarea') : null;
      this.attemptCloseNote(app, node, noteEl, textarea);
    } else {
      this.openNote(app, node, nodeEl, true);
    }
  }

  /**
   * Open or show floating note for a specific node
   */
  openNote(app, node, nodeEl, isPinned = false) {
    this.app = app;

    // If another note is open, close it cleanly
    if (this.activeNoteNodeId && this.activeNoteNodeId !== node.id) {
      const prevNoteEl = document.getElementById(`note_for_${this.activeNoteNodeId}`);
      const prevNode = app.nodes.find(n => n.id === this.activeNoteNodeId);
      const prevTextarea = prevNoteEl ? prevNoteEl.querySelector('.note-textarea') : null;
      if (!this.attemptCloseNote(app, prevNode, prevNoteEl, prevTextarea)) {
        return; // Don't switch if user cancelled exiting unsaved note
      }
    }

    if (this.hoverTimeout) {
      clearTimeout(this.hoverTimeout);
      this.hoverTimeout = null;
    }

    let noteEl = document.getElementById(`note_for_${node.id}`);

    if (!noteEl) {
      noteEl = this.createNoteElement(app, node, nodeEl);
      app.nodesLayer.appendChild(noteEl);
    }

    this.currentNoteEl = noteEl;
    if (isPinned) {
      this.activeNoteNodeId = node.id;
      noteEl.classList.add('is-pinned');
      noteEl.classList.remove('is-hover-preview');
      const textarea = noteEl.querySelector('.note-textarea');
      if (textarea) {
        setTimeout(() => textarea.focus(), 60);
      }
    } else {
      noteEl.classList.remove('is-pinned');
      noteEl.classList.add('is-hover-preview');
      if (this.activeNoteNodeId === node.id) {
        this.activeNoteNodeId = null;
      }
    }

    noteEl.classList.remove('hidden');
    this.positionNote(app, node, noteEl);
  }

  /**
   * Position the floating note near the node
   */
  positionNote(app, node, noteEl) {
    const noteW = node.noteWidth || 240;
    const noteH = node.noteHeight || 150;

    noteEl.style.width = `${noteW}px`;
    noteEl.style.height = `${noteH}px`;

    // If note has saved offset relative to node
    if (node.noteOffsetX !== undefined && node.noteOffsetY !== undefined) {
      const posX = node.x + node.noteOffsetX;
      const posY = node.y + node.noteOffsetY;
      noteEl.style.left = `${posX}px`;
      noteEl.style.top = `${posY}px`;
      node.noteLeft = posX;
      node.noteTop = posY;
      return;
    }

    if (node.noteLeft !== undefined && node.noteTop !== undefined) {
      noteEl.style.left = `${node.noteLeft}px`;
      noteEl.style.top = `${node.noteTop}px`;
      node.noteOffsetX = node.noteLeft - node.x;
      node.noteOffsetY = node.noteTop - node.y;
      return;
    }

    // Default positioning: place above node if space permits, else below
    const posX = node.x + 20;
    let posY = node.y - noteH - 12;

    if (posY < 40) {
      posY = node.y + 90;
    }

    noteEl.style.left = `${posX}px`;
    noteEl.style.top = `${posY}px`;
    node.noteLeft = posX;
    node.noteTop = posY;
    node.noteOffsetX = posX - node.x;
    node.noteOffsetY = posY - node.y;
  }

  /**
   * Construct the floating note DOM element (No header, subtle styling, floating save button)
   */
  createNoteElement(app, node, nodeEl) {
    const el = document.createElement('div');
    el.className = 'node-floating-note';
    el.id = `note_for_${node.id}`;

    el.innerHTML = `
      <!-- Invisible top bar for reposition dragging -->
      <div class="note-top-drag-bar" title="Drag to move note"></div>

      <!-- Note Body & Textarea -->
      <div class="note-body">
        <textarea class="note-textarea" 
                  placeholder="Type note..." 
                  autocomplete="off" 
                  spellcheck="false">${app.escapeHtml(node.noteText || '')}</textarea>
      </div>

      <!-- Floating Save Button in Bottom-Right -->
      <button class="note-floating-save-btn" title="Save note (Ctrl+Enter)">
        <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2.5" fill="none">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        <span>Save</span>
      </button>

      <!-- Seamless Edge & Corner Resize Grab Zones (Invisible hitboxes) -->
      <div class="note-resize-edge edge-n" data-dir="n"></div>
      <div class="note-resize-edge edge-s" data-dir="s"></div>
      <div class="note-resize-edge edge-w" data-dir="w"></div>
      <div class="note-resize-edge edge-e" data-dir="e"></div>

      <div class="note-resize-handle corner-nw" data-dir="nw"></div>
      <div class="note-resize-handle corner-ne" data-dir="ne"></div>
      <div class="note-resize-handle corner-sw" data-dir="sw"></div>
      <div class="note-resize-handle corner-se" data-dir="se"></div>
    `;

    const textarea = el.querySelector('.note-textarea');
    const saveBtn = el.querySelector('.note-floating-save-btn');
    const dragBar = el.querySelector('.note-top-drag-bar');

    // Prevent propagation so clicking inside does not trigger node dragging or pan
    el.addEventListener('mousedown', (e) => e.stopPropagation());
    el.addEventListener('click', (e) => e.stopPropagation());

    // Enter active editing mode when user clicks or focuses textarea
    textarea.addEventListener('focus', () => {
      el.classList.add('is-pinned');
      el.classList.remove('is-hover-preview');
      this.activeNoteNodeId = node.id;
    });

    textarea.addEventListener('mousedown', () => {
      el.classList.add('is-pinned');
      el.classList.remove('is-hover-preview');
      this.activeNoteNodeId = node.id;
    });

    // Save button click
    saveBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.saveNote(app, node, el, textarea.value);
    });

    // Keyboard handlers: Tab out, Escape, Ctrl+Enter
    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault(); // Intercept tab-out
        this.attemptCloseNote(app, node, el, textarea);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.attemptCloseNote(app, node, el, textarea);
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        this.saveNote(app, node, el, textarea.value);
      }
    });

    // Reposition dragging from top invisible grab bar
    dragBar.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      this.startRepositionDrag(app, e, el, node);
    });

    // Wire up all 8 resize handles
    const allHandles = el.querySelectorAll('.note-resize-handle, .note-resize-edge');
    allHandles.forEach(h => {
      h.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        const dir = h.dataset.dir;
        this.startResizeDrag(app, e, dir, el, node);
      });
    });

    // Keep note open while mouse is hovering inside
    el.addEventListener('mouseenter', () => {
      if (this.hoverTimeout) {
        clearTimeout(this.hoverTimeout);
        this.hoverTimeout = null;
      }
    });

    // When mouse leaves note, schedule hide if not actively typing
    el.addEventListener('mouseleave', () => {
      if (this.activeDrag) return;
      if (document.activeElement === textarea) return;
      if (el.classList.contains('is-pinned') && this.hasUnsavedEdits(node, el)) return;

      this.scheduleHideNote(el, node);
    });

    return el;
  }

  /**
   * Save note content & persist to tournament store
   */
  saveNote(app, node, noteEl, text) {
    node.noteText = text.trim();
    node.noteWidth = Math.round(parseFloat(noteEl.style.width)) || 240;
    node.noteHeight = Math.round(parseFloat(noteEl.style.height)) || 150;
    node.noteLeft = Math.round(parseFloat(noteEl.style.left)) || node.x;
    node.noteTop = Math.round(parseFloat(noteEl.style.top)) || node.y;
    node.noteOffsetX = node.noteLeft - node.x;
    node.noteOffsetY = node.noteTop - node.y;

    // Update note button appearance on the participant node card
    const nodeCard = document.getElementById(node.id);
    if (nodeCard) {
      const noteBtn = nodeCard.querySelector('.node-note-btn');
      if (noteBtn) {
        if (node.noteText) {
          noteBtn.classList.add('has-note');
          noteBtn.title = 'View or edit match note';
          if (!noteBtn.querySelector('.note-indicator-dot')) {
            const dot = document.createElement('span');
            dot.className = 'note-indicator-dot';
            noteBtn.appendChild(dot);
          }
        } else {
          noteBtn.classList.remove('has-note');
          noteBtn.title = 'Add match note';
          const dot = noteBtn.querySelector('.note-indicator-dot');
          if (dot) dot.remove();
        }
      }
    }

    // Visual feedback on floating save button
    const saveBtn = noteEl.querySelector('.note-floating-save-btn');
    if (saveBtn) {
      const origHtml = saveBtn.innerHTML;
      saveBtn.innerHTML = `
        <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2.8" fill="none">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        <span>Saved!</span>
      `;
      saveBtn.classList.add('is-saved');
      setTimeout(() => {
        saveBtn.innerHTML = origHtml;
        saveBtn.classList.remove('is-saved');
      }, 1200);
    }

    if (app.tournamentStore) {
      app.tournamentStore.markModified();
    }
  }

  /**
   * Handle hover on participant node card
   */
  handleNodeMouseEnter(app, node, nodeEl) {
    if (!node || !node.noteText) return;

    // If another note is actively pinned with unsaved changes, do not disrupt
    if (this.activeNoteNodeId && this.activeNoteNodeId !== node.id) {
      const activeEl = document.getElementById(`note_for_${this.activeNoteNodeId}`);
      const activeNode = (app && app.nodes) ? app.nodes.find(n => n.id === this.activeNoteNodeId) : null;
      if (this.hasUnsavedEdits(activeNode, activeEl)) {
        return;
      }
      this.closeAllNotes();
    }

    if (this.hoverTimeout) {
      clearTimeout(this.hoverTimeout);
      this.hoverTimeout = null;
    }

    this.openNote(app, node, nodeEl, false);
  }

  /**
   * Handle hover away from participant node card
   */
  handleNodeMouseLeave(app, node, nodeEl) {
    const noteEl = document.getElementById(`note_for_${node.id}`);
    if (!noteEl || noteEl.classList.contains('hidden')) return;

    // Don't close if actively dragging/resizing
    if (this.activeDrag) return;

    // Don't close if user is actively writing (textarea has focus)
    const textarea = noteEl.querySelector('.note-textarea');
    if (textarea && document.activeElement === textarea) return;

    // If user has unsaved edits in pinned note, keep open
    if (noteEl.classList.contains('is-pinned') && this.hasUnsavedEdits(node, noteEl)) return;

    this.scheduleHideNote(noteEl, node);
  }

  /**
   * Graceful hide scheduler with debounce to allow moving between node and note
   */
  scheduleHideNote(noteEl, node) {
    if (this.hoverTimeout) {
      clearTimeout(this.hoverTimeout);
    }

    this.hoverTimeout = setTimeout(() => {
      // Don't close if user is actively dragging or resizing
      if (this.activeDrag) return;

      const textarea = noteEl ? noteEl.querySelector('.note-textarea') : null;
      if (textarea && document.activeElement === textarea) return;

      if (this.hasUnsavedEdits(node, noteEl)) return;

      if (noteEl) {
        noteEl.classList.add('hidden');
        noteEl.classList.remove('is-hover-preview', 'is-pinned');
      }
      if (this.activeNoteNodeId === node.id) {
        this.activeNoteNodeId = null;
      }
      this.hoverTimeout = null;
    }, 30);
  }

  /**
   * Close all active notes
   */
  closeAllNotes() {
    this.activeNoteNodeId = null;
    document.querySelectorAll('.node-floating-note').forEach(el => {
      el.classList.add('hidden');
      el.classList.remove('is-pinned', 'is-hover-preview');
    });
  }

  /**
   * Photoshop-style 8-Direction Interactive Resize Drag
   */
  startResizeDrag(app, e, dir, noteEl, node) {
    const scale = (app.viewportManager && app.viewportManager.scale) || 1;

    this.activeDrag = {
      type: 'resize',
      dir: dir,
      app: app,
      noteEl: noteEl,
      node: node,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startW: parseFloat(noteEl.style.width) || 240,
      startH: parseFloat(noteEl.style.height) || 150,
      startL: parseFloat(noteEl.style.left) || node.x,
      startT: parseFloat(noteEl.style.top) || node.y,
      scale: scale,
      minW: 180,
      minH: 100
    };

    noteEl.classList.add('is-resizing');
    document.body.classList.add(`resizing-${dir}`);
    e.preventDefault();
  }

  /**
   * Reposition Drag from note top
   */
  startRepositionDrag(app, e, noteEl, node) {
    const scale = (app.viewportManager && app.viewportManager.scale) || 1;

    this.activeDrag = {
      type: 'reposition',
      app: app,
      noteEl: noteEl,
      node: node,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startL: parseFloat(noteEl.style.left) || node.x,
      startT: parseFloat(noteEl.style.top) || node.y,
      scale: scale
    };

    noteEl.classList.add('is-moving');
    e.preventDefault();
  }

  handleGlobalMouseMove(e) {
    if (!this.activeDrag) return;

    const d = this.activeDrag;
    const deltaX = (e.clientX - d.startClientX) / d.scale;
    const deltaY = (e.clientY - d.startClientY) / d.scale;

    if (d.type === 'reposition') {
      const newL = Math.round(d.startL + deltaX);
      const newT = Math.round(d.startT + deltaY);
      d.noteEl.style.left = `${newL}px`;
      d.noteEl.style.top = `${newT}px`;
      d.node.noteLeft = newL;
      d.node.noteTop = newT;
      return;
    }

    if (d.type === 'resize') {
      let newW = d.startW;
      let newH = d.startH;
      let newL = d.startL;
      let newT = d.startT;

      // Horizontal Resize
      if (d.dir.includes('e')) {
        newW = Math.max(d.minW, d.startW + deltaX);
      } else if (d.dir.includes('w')) {
        const potentialW = d.startW - deltaX;
        if (potentialW >= d.minW) {
          newW = potentialW;
          newL = d.startL + deltaX;
        } else {
          newW = d.minW;
          newL = d.startL + (d.startW - d.minW);
        }
      }

      // Vertical Resize
      if (d.dir.includes('s')) {
        newH = Math.max(d.minH, d.startH + deltaY);
      } else if (d.dir.includes('n')) {
        const potentialH = d.startH - deltaY;
        if (potentialH >= d.minH) {
          newH = potentialH;
          newT = d.startT + deltaY;
        } else {
          newH = d.minH;
          newT = d.startT + (d.startH - d.minH);
        }
      }

      newW = Math.round(newW);
      newH = Math.round(newH);
      newL = Math.round(newL);
      newT = Math.round(newT);

      d.noteEl.style.width = `${newW}px`;
      d.noteEl.style.height = `${newH}px`;
      d.noteEl.style.left = `${newL}px`;
      d.noteEl.style.top = `${newT}px`;

      d.node.noteWidth = newW;
      d.node.noteHeight = newH;
      d.node.noteLeft = newL;
      d.node.noteTop = newT;
    }
  }

  handleGlobalMouseUp(e) {
    if (!this.activeDrag) return;

    const d = this.activeDrag;
    if (d.noteEl) {
      d.noteEl.classList.remove('is-resizing', 'is-moving');
    }

    document.body.className = document.body.className.replace(/\bresizing-\w+\b/g, '').trim();

    if (d.app && d.app.tournamentStore) {
      d.app.tournamentStore.markModified();
    }

    this.activeDrag = null;
  }
}

window.NodeNotes = NodeNotes;
