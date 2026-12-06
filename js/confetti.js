/**
 * Lightweight, high-performance Canvas Confetti Particle Engine
 */
class ConfettiEngine {
  constructor(canvasId = 'confettiCanvas') {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.particles = [];
    this.animationFrame = null;
    this.colors = ['#00f0ff', '#8b5cf6', '#f59e0b', '#10b981', '#f43f5e', '#ffffff'];

    if (this.canvas) {
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }
  }

  resize() {
    if (!this.canvas) return;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = this.width * window.devicePixelRatio;
    this.canvas.height = this.height * window.devicePixelRatio;
    this.ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
  }

  fire(options = {}) {
    if (!this.canvas || !this.ctx) return;

    const count = options.count || 80;
    const originX = options.origin?.x !== undefined ? options.origin.x : this.width / 2;
    const originY = options.origin?.y !== undefined ? options.origin.y : this.height / 3;

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = 4 + Math.random() * 9;
      
      this.particles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 4,
        vy: Math.sin(angle) * speed - 6 - Math.random() * 4,
        size: 5 + Math.random() * 6,
        color: this.colors[Math.floor(Math.random() * this.colors.length)],
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 12,
        life: 1.0,
        decay: 0.008 + Math.random() * 0.012,
        shape: Math.random() > 0.4 ? 'rect' : 'circle',
        wobble: Math.random() * 10
      });
    }

    if (!this.animationFrame) {
      this.animate();
    }
  }

  celebrate() {
    // Cannon sequence
    this.fire({ count: 70, origin: { x: this.width * 0.25, y: this.height * 0.7 } });
    this.fire({ count: 70, origin: { x: this.width * 0.75, y: this.height * 0.7 } });
    
    setTimeout(() => {
      this.fire({ count: 120, origin: { x: this.width * 0.5, y: this.height * 0.5 } });
    }, 250);
  }

  animate() {
    this.ctx.clearRect(0, 0, this.width, this.height);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];

      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.25; // gravity
      p.vx *= 0.985; // friction
      p.rotation += p.rotationSpeed;
      p.life -= p.decay;

      if (p.life <= 0 || p.y > this.height + 50) {
        this.particles.splice(i, 1);
        continue;
      }

      this.ctx.save();
      this.ctx.translate(p.x, p.y);
      this.ctx.rotate((p.rotation * Math.PI) / 180);
      this.ctx.globalAlpha = Math.max(0, p.life);
      this.ctx.fillStyle = p.color;

      if (p.shape === 'rect') {
        this.ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 1.6);
      } else {
        this.ctx.beginPath();
        this.ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        this.ctx.fill();
      }

      this.ctx.restore();
    }

    if (this.particles.length > 0) {
      this.animationFrame = requestAnimationFrame(() => this.animate());
    } else {
      this.animationFrame = null;
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
  }
}

window.Confetti = new ConfettiEngine();
