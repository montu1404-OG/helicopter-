/**
 * High-Resolution Particle System, Shockwaves, Floating Text & Camera Shake
 */
window.HeliGame = window.HeliGame || {};

window.HeliGame.ParticleSystem = class ParticleSystem {
  constructor() {
    this.particles = [];
    this.shockwaves = [];
    this.texts = [];
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.quality = 'ultra'; // 'ultra' | 'high'
  }

  reset() {
    this.particles = [];
    this.shockwaves = [];
    this.texts = [];
    this.shakeTime = 0;
    this.shakeIntensity = 0;
  }

  setQuality(quality) {
    this.quality = quality;
  }

  addShake(intensity, duration = 0.25) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  getShakeOffset() {
    if (this.shakeTime <= 0) return { x: 0, y: 0 };
    const mag = this.shakeIntensity * Math.min(1, this.shakeTime * 4);
    return {
      x: (Math.random() * 2 - 1) * mag,
      y: (Math.random() * 2 - 1) * mag
    };
  }

  spawnExhaust(x, y, isDamaged = false) {
    const count = this.quality === 'ultra' ? 2 : 1;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 4,
        y: y + (Math.random() - 0.5) * 4,
        vx: -120 - Math.random() * 80,
        vy: (Math.random() - 0.5) * 28,
        size: isDamaged ? 5 + Math.random() * 5 : 3 + Math.random() * 3.5,
        growth: isDamaged ? 14 : 9,
        alpha: isDamaged ? 0.65 : 0.38,
        life: 0,
        maxLife: isDamaged ? 0.55 : 0.35,
        color: isDamaged ? '#475569' : '#bae6fd',
        glow: !isDamaged,
        type: 'smoke'
      });
    }
    if (isDamaged && Math.random() < 0.35) {
      this.particles.push({
        x,
        y,
        vx: -140 - Math.random() * 90,
        vy: -30 + Math.random() * 60,
        size: 2.2,
        growth: -2,
        alpha: 1,
        life: 0,
        maxLife: 0.32,
        color: '#fb923c',
        glow: true,
        type: 'spark'
      });
    }
  }

  spawnMuzzleFlash(x, y) {
    for (let i = 0; i < 6; i++) {
      const angle = (Math.random() - 0.5) * 0.65;
      const speed = 150 + Math.random() * 190;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.5 + Math.random() * 2.5,
        growth: -4,
        alpha: 1,
        life: 0,
        maxLife: 0.14 + Math.random() * 0.08,
        color: i % 2 === 0 ? '#7dd3fc' : '#fef08a',
        glow: true,
        type: 'spark'
      });
    }
  }

  spawnExplosion(x, y, scale = 1.0, primaryColor = '#fb923c') {
    const mult = this.quality === 'ultra' ? 1 : 0.65;
    const sparkCount = Math.floor(28 * scale * mult);
    const smokeCount = Math.floor(14 * scale * mult);

    // Expanding shockwave ring
    this.shockwaves.push({
      x,
      y,
      radius: 8 * scale,
      maxRadius: 95 * scale,
      alpha: 0.9,
      color: primaryColor,
      lineWidth: 4 * scale
    });

    // Fireball & sparks
    for (let i = 0; i < sparkCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (60 + Math.random() * 280) * scale;
      const palette = ['#fef08a', '#fb923c', '#f43f5e', primaryColor];
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: (2.5 + Math.random() * 4.5) * scale,
        growth: -4,
        alpha: 1,
        life: 0,
        maxLife: 0.32 + Math.random() * 0.35,
        color: palette[Math.floor(Math.random() * palette.length)],
        glow: true,
        drag: 0.95,
        type: 'spark'
      });
    }

    // Smoke plumes
    for (let i = 0; i < smokeCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (20 + Math.random() * 90) * scale;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed - 30,
        vy: Math.sin(angle) * speed - 15,
        size: (8 + Math.random() * 10) * scale,
        growth: 22 * scale,
        alpha: 0.6,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.45,
        color: '#334155',
        glow: false,
        drag: 0.96,
        type: 'smoke'
      });
    }
  }

  spawnPickupBurst(x, y, color = '#fbbf24') {
    this.shockwaves.push({
      x,
      y,
      radius: 6,
      maxRadius: 56,
      alpha: 0.85,
      color,
      lineWidth: 3
    });

    const count = this.quality === 'ultra' ? 16 : 10;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.2;
      const speed = 70 + Math.random() * 120;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 2.5,
        growth: -3,
        alpha: 1,
        life: 0,
        maxLife: 0.38 + Math.random() * 0.16,
        color,
        glow: true,
        drag: 0.94,
        type: 'spark'
      });
    }
  }

  spawnFloatingText(x, y, text, color = '#fef08a') {
    this.texts.push({
      x,
      y,
      vy: -55,
      text,
      color,
      life: 0,
      maxLife: 0.95
    });
  }

  update(dt, scrollSpeed) {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeIntensity = 0;
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.drag) {
        p.vx *= Math.pow(p.drag, dt * 60);
        p.vy *= Math.pow(p.drag, dt * 60);
      }
      p.x += (p.vx - scrollSpeed * 0.2) * dt;
      p.y += p.vy * dt;
      p.size = Math.max(0.5, p.size + p.growth * dt);
    }

    // Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.radius += (s.maxRadius - s.radius) * Math.min(1, dt * 11) + 45 * dt;
      s.alpha -= dt * 2.3;
      if (s.alpha <= 0 || s.radius >= s.maxRadius) {
        this.shockwaves.splice(i, 1);
      }
    }

    // Update floating text
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life += dt;
      t.y += t.vy * dt;
      t.vy *= 0.96;
      if (t.life >= t.maxLife) {
        this.texts.splice(i, 1);
      }
    }
  }

  draw(ctx) {
    // Draw particles
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const progress = p.life / p.maxLife;
      const alpha = p.alpha * (1 - progress);
      if (alpha <= 0.01) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.glow && this.quality === 'ultra') {
        ctx.shadowBlur = 12;
        ctx.shadowColor = p.color;
      }
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw shockwaves
    for (let i = 0; i < this.shockwaves.length; i++) {
      const s = this.shockwaves[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.alpha);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.lineWidth;
      if (this.quality === 'ultra') {
        ctx.shadowBlur = 16;
        ctx.shadowColor = s.color;
      }
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Draw floating combat/score text
    for (let i = 0; i < this.texts.length; i++) {
      const t = this.texts[i];
      const alpha = 1 - t.life / t.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = '800 15px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowBlur = 10;
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }
};
