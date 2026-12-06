/**
 * High-Resolution HiDPI Canvas Renderer
 * Draws atmospheric day-to-night skies, 3-layer parallax landscapes, reflective ground,
 * detailed animated helicopter with spotlight, skyscrapers, drones, and lighting effects.
 */
window.HeliGame = window.HeliGame || {};

window.HeliGame.Renderer = class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = 1;
    this.quality = 'ultra';

    this.stars = [];
    this.clouds = [];
    this.farMountains = [];
    this.cityBlocks = [];

    this._initBackdrop();
    this.resize();
  }

  setQuality(quality) {
    this.quality = quality;
    this.resize();
  }

  resize() {
    const maxDpr = this.quality === 'ultra' ? 2.5 : 1.5;
    this.dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  _initBackdrop() {
    // Twinkling stars
    this.stars = [];
    for (let i = 0; i < 95; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random() * 0.62,
        size: 0.7 + Math.random() * 1.9,
        twinkle: Math.random() * Math.PI * 2,
        speed: 1.2 + Math.random() * 2.5
      });
    }

    // Soft clouds
    this.clouds = [];
    for (let i = 0; i < 10; i++) {
      this.clouds.push({
        x: Math.random() * 2000,
        y: 45 + Math.random() * 230,
        scale: 0.65 + Math.random() * 1.15,
        speed: 12 + Math.random() * 18,
        alpha: 0.14 + Math.random() * 0.18
      });
    }

    // Mountain silhouette points
    this.farMountains = [];
    for (let i = 0; i < 24; i++) {
      this.farMountains.push({
        w: 120 + Math.random() * 140,
        h: 70 + Math.random() * 125
      });
    }

    // Mid-ground parallax city skyline
    this.cityBlocks = [];
    for (let i = 0; i < 36; i++) {
      this.cityBlocks.push({
        w: 38 + Math.random() * 52,
        h: 60 + Math.random() * 165,
        lit: Math.random() < 0.75,
        beacon: Math.random() < 0.22
      });
    }
  }

  _lerp(a, b, t) {
    return a + (b - a) * t;
  }

  _lerpColor(c1, c2, t) {
    const r = Math.round(this._lerp(c1[0], c2[0], t));
    const g = Math.round(this._lerp(c1[1], c2[1], t));
    const b = Math.round(this._lerp(c1[2], c2[2], t));
    return `rgb(${r}, ${g}, ${b})`;
  }

  render(state) {
    const ctx = this.ctx;
    const {
      time,
      distance,
      groundY,
      scrollOffset,
      helicopter,
      obstacles,
      drones,
      projectiles,
      powerUps,
      particles,
      damageFlash
    } = state;

    // Cycle smoothly through Golden Sunset -> Twilight -> Cyberpunk Night -> Dawn
    const cyclePos = (distance * 0.00055) % 3; // 0..3
    const nightFactor = this._computeNightFactor(cyclePos);

    const shake = particles.getShakeOffset();
    ctx.save();
    ctx.translate(shake.x, shake.y);

    // 1. Sky & Celestial Objects
    this._drawSky(ctx, cyclePos, nightFactor, time, groundY);

    // 2. Parallax Clouds
    this._drawClouds(ctx, time, scrollOffset, nightFactor);

    // 3. Far Mountains
    this._drawMountains(ctx, scrollOffset, groundY, nightFactor);

    // 4. Midground City Skyline & Searchlights
    this._drawCitySkyline(ctx, scrollOffset, groundY, nightFactor, time);

    // 5. Ground / Water Reflection Surface
    this._drawGround(ctx, scrollOffset, groundY, nightFactor);

    // 6. Obstacles (Skyscrapers, Overhead Gantries, Mines)
    for (let i = 0; i < obstacles.length; i++) {
      this._drawObstacle(ctx, obstacles[i], time, nightFactor);
    }

    // 7. Collectibles / Power-Ups
    for (let i = 0; i < powerUps.length; i++) {
      this._drawPowerUp(ctx, powerUps[i], time);
    }

    // 8. Enemy Patrol Drones
    for (let i = 0; i < drones.length; i++) {
      this._drawDrone(ctx, drones[i], time);
    }

    // 9. Player Projectiles
    for (let i = 0; i < projectiles.length; i++) {
      this._drawProjectile(ctx, projectiles[i]);
    }

    // 10. Player Helicopter (with Volumetric Headlight Beam)
    this._drawHelicopter(ctx, helicopter, time, nightFactor);

    // 11. Particles, Shockwaves & Floating Combat Text
    particles.draw(ctx);

    // 12. Subtle Atmospheric Vignette & Damage Flash
    this._drawPostEffects(ctx, damageFlash, helicopter.overdriveTimer > 0, time);

    ctx.restore();
  }

  _computeNightFactor(cyclePos) {
    // 0 = Sunset, 1 = Deep Night, 2 = Dawn/Day
    if (cyclePos < 1) return this._lerp(0.25, 1.0, cyclePos);
    if (cyclePos < 2) return this._lerp(1.0, 0.1, cyclePos - 1);
    return this._lerp(0.1, 0.25, cyclePos - 2);
  }

  _drawSky(ctx, cyclePos, nightFactor, time, groundY) {
    // Palettes: [top, mid, horizon]
    const palettes = [
      [[18, 28, 66], [108, 49, 102], [244, 132, 82]],   // 0: Sunset
      [[5, 10, 26], [15, 25, 58], [32, 58, 102]],       // 1: Midnight Neon
      [[18, 72, 138], [56, 138, 198], [168, 218, 245]]  // 2: Clear Sky Day
    ];

    const idxA = Math.floor(cyclePos) % 3;
    const idxB = (idxA + 1) % 3;
    const t = cyclePos - Math.floor(cyclePos);

    const topColor = this._lerpColor(palettes[idxA][0], palettes[idxB][0], t);
    const midColor = this._lerpColor(palettes[idxA][1], palettes[idxB][1], t);
    const botColor = this._lerpColor(palettes[idxA][2], palettes[idxB][2], t);

    const grad = ctx.createLinearGradient(0, 0, 0, groundY);
    grad.addColorStop(0, topColor);
    grad.addColorStop(0.58, midColor);
    grad.addColorStop(1, botColor);
    ctx.fillStyle = grad;
    ctx.fillRect(-20, -20, this.width + 40, this.height + 40);

    // Stars visible at twilight/night
    if (nightFactor > 0.2) {
      const baseAlpha = Math.min(1, (nightFactor - 0.2) * 1.25);
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const twinkle = 0.45 + 0.55 * Math.sin(time * s.speed + s.twinkle);
        ctx.fillStyle = `rgba(241, 245, 249, ${baseAlpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(s.x * this.width, s.y * groundY, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Glowing Sun / Moon orb
    const orbX = this.width * 0.76;
    const orbY = groundY * (0.24 + 0.14 * Math.sin(cyclePos * 2));
    const orbRadius = nightFactor > 0.6 ? 34 : 46;
    const orbColor = nightFactor > 0.6 ? 'rgba(226, 232, 240, 0.92)' : 'rgba(254, 240, 138, 0.95)';
    const haloColor = nightFactor > 0.6 ? 'rgba(125, 211, 252, 0.22)' : 'rgba(251, 146, 60, 0.36)';

    const halo = ctx.createRadialGradient(orbX, orbY, orbRadius * 0.3, orbX, orbY, orbRadius * 3.8);
    halo.addColorStop(0, haloColor);
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbRadius * 3.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = orbColor;
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawClouds(ctx, time, scrollOffset, nightFactor) {
    const cloudColor = nightFactor > 0.6 ? 'rgba(100, 116, 139, ' : 'rgba(255, 247, 237, ';
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      const totalSpan = this.width + 400;
      const x = ((c.x - scrollOffset * 0.08 - time * c.speed) % totalSpan + totalSpan) % totalSpan - 200;
      const y = c.y;
      const s = c.scale;

      ctx.fillStyle = `${cloudColor}${c.alpha * (1 - nightFactor * 0.45)})`;
      ctx.beginPath();
      ctx.arc(x, y, 28 * s, 0, Math.PI * 2);
      ctx.arc(x + 28 * s, y - 10 * s, 34 * s, 0, Math.PI * 2);
      ctx.arc(x + 64 * s, y - 4 * s, 26 * s, 0, Math.PI * 2);
      ctx.arc(x + 34 * s, y + 8 * s, 26 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawMountains(ctx, scrollOffset, groundY, nightFactor) {
    const totalW = this.farMountains.reduce((acc, m) => acc + m.w, 0);
    const offset = (scrollOffset * 0.14) % totalW;

    ctx.fillStyle = nightFactor > 0.5 ? '#0f172a' : '#2c3556';
    ctx.beginPath();
    ctx.moveTo(-20, groundY);

    let cursorX = -offset;
    for (let repeat = 0; repeat < 2; repeat++) {
      for (let i = 0; i < this.farMountains.length; i++) {
        const m = this.farMountains[i];
        if (cursorX > this.width + 200) break;
        ctx.lineTo(cursorX + m.w * 0.48, groundY - m.h);
        ctx.lineTo(cursorX + m.w, groundY - m.h * 0.2);
        cursorX += m.w;
      }
    }
    ctx.lineTo(this.width + 40, groundY);
    ctx.closePath();
    ctx.fill();
  }

  _drawCitySkyline(ctx, scrollOffset, groundY, nightFactor, time) {
    const totalW = this.cityBlocks.reduce((acc, b) => acc + b.w + 6, 0);
    const offset = (scrollOffset * 0.3) % totalW;

    // Sweeping ambient searchlights at night
    if (nightFactor > 0.45 && this.quality === 'ultra') {
      for (let s = 0; s < 3; s++) {
        const bx = this.width * (0.2 + s * 0.32);
        const angle = -Math.PI / 2 + Math.sin(time * (0.7 + s * 0.25) + s * 2) * 0.45;
        ctx.save();
        ctx.translate(bx, groundY);
        ctx.rotate(angle);
        const beam = ctx.createLinearGradient(0, 0, 320, 0);
        beam.addColorStop(0, `rgba(56, 189, 248, ${0.12 * nightFactor})`);
        beam.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(320, -48);
        ctx.lineTo(320, 48);
        ctx.lineTo(0, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    let cursorX = -offset;
    for (let repeat = 0; repeat < 2; repeat++) {
      for (let i = 0; i < this.cityBlocks.length; i++) {
        const b = this.cityBlocks[i];
        if (cursorX + b.w >= -20 && cursorX <= this.width + 20) {
          const topY = groundY - b.h;
          ctx.fillStyle = nightFactor > 0.5 ? '#0b1222' : '#1e293b';
          ctx.fillRect(cursorX, topY, b.w, b.h);

          // Tiny distant glowing windows
          if (b.lit) {
            const winAlpha = 0.18 + nightFactor * 0.52;
            ctx.fillStyle = i % 3 === 0 ? `rgba(56, 189, 248, ${winAlpha})` : `rgba(251, 191, 36, ${winAlpha})`;
            for (let wy = topY + 10; wy < groundY - 12; wy += 14) {
              for (let wx = cursorX + 6; wx < cursorX + b.w - 8; wx += 10) {
                if ((wx + wy) % 3 !== 0) {
                  ctx.fillRect(wx, wy, 4, 6);
                }
              }
            }
          }

          // Blinking rooftop aviation light
          if (b.beacon && Math.sin(time * 4 + i) > 0.25) {
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath();
            ctx.arc(cursorX + b.w * 0.5, topY - 4, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        cursorX += b.w + 6;
      }
    }
  }

  _drawGround(ctx, scrollOffset, groundY, nightFactor) {
    const groundH = this.height - groundY + 30;
    const grad = ctx.createLinearGradient(0, groundY, 0, this.height);
    grad.addColorStop(0, nightFactor > 0.5 ? '#0c243b' : '#163554');
    grad.addColorStop(0.25, '#071324');
    grad.addColorStop(1, '#020617');
    ctx.fillStyle = grad;
    ctx.fillRect(-20, groundY, this.width + 40, groundH);

    // Horizon neon trim line
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(this.width, groundY);
    ctx.stroke();

    // Moving high-speed reflective water/highway streaks
    const spacing = 90;
    const offset = scrollOffset % spacing;
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
    ctx.lineWidth = 2;
    for (let x = -offset; x < this.width + spacing; x += spacing) {
      ctx.beginPath();
      ctx.moveTo(x, groundY + 14);
      ctx.lineTo(x + 38, groundY + 14);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x - 25, groundY + 30);
      ctx.lineTo(x + 28, groundY + 30);
      ctx.stroke();
    }
  }

  _drawObstacle(ctx, ob, time, nightFactor) {
    if (ob.type === 'tower') {
      const grad = ctx.createLinearGradient(ob.x, ob.y, ob.x + ob.w, ob.y);
      grad.addColorStop(0, '#1e293b');
      grad.addColorStop(0.55, '#0f172a');
      grad.addColorStop(1, '#090d16');

      ctx.fillStyle = grad;
      ctx.fillRect(ob.x, ob.y, ob.w, ob.h);

      // Metallic edge highlight
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);

      // Neon rooftop trim
      ctx.save();
      if (this.quality === 'ultra') {
        ctx.shadowBlur = 14;
        ctx.shadowColor = ob.accentColor;
      }
      ctx.fillStyle = ob.accentColor;
      ctx.fillRect(ob.x - 2, ob.y, ob.w + 4, 5);
      ctx.restore();

      // Illuminated window grid
      const { cols, rows, grid } = ob.windows;
      const cellW = (ob.w - 16) / cols;
      const cellH = (ob.h - 24) / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const lit = grid[r][c];
          const wx = ob.x + 10 + c * cellW;
          const wy = ob.y + 14 + r * cellH;
          ctx.fillStyle = lit
            ? (ob.accentColor === '#38bdf8' ? 'rgba(125, 211, 252, 0.72)' : 'rgba(253, 224, 71, 0.72)')
            : 'rgba(15, 23, 42, 0.8)';
          ctx.fillRect(wx, wy, Math.max(4, cellW - 5), Math.max(5, cellH - 6));
        }
      }

      // Rooftop radio spire
      if (ob.hasAntenna) {
        const ax = ob.x + ob.w * 0.5;
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ax, ob.y);
        ctx.lineTo(ax, ob.y - 26);
        ctx.stroke();

        const blink = Math.sin(time * 6 + ob.x * 0.05) > 0;
        if (blink) {
          ctx.save();
          ctx.shadowBlur = 12;
          ctx.shadowColor = '#f43f5e';
          ctx.fillStyle = '#fb7185';
          ctx.beginPath();
          ctx.arc(ax, ob.y - 28, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    } else if (ob.type === 'overhead') {
      // Industrial hanging steel pylon / sky-bridge
      const grad = ctx.createLinearGradient(ob.x, 0, ob.x + ob.w, 0);
      grad.addColorStop(0, '#334155');
      grad.addColorStop(0.5, '#1e293b');
      grad.addColorStop(1, '#0f172a');

      ctx.fillStyle = grad;
      ctx.fillRect(ob.x, ob.y, ob.w, ob.h);

      // Hazard diagonal stripes near bottom tip
      ctx.save();
      ctx.beginPath();
      ctx.rect(ob.x, ob.h - 22, ob.w, 22);
      ctx.clip();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(ob.x, ob.h - 22, ob.w, 22);
      ctx.fillStyle = '#0f172a';
      for (let sx = -24; sx < ob.w + 24; sx += 18) {
        ctx.beginPath();
        ctx.moveTo(ob.x + sx, ob.h - 22);
        ctx.lineTo(ob.x + sx + 9, ob.h - 22);
        ctx.lineTo(ob.x + sx - 3, ob.h);
        ctx.lineTo(ob.x + sx - 12, ob.h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Red laser warning strip on bottom edge
      ctx.save();
      if (this.quality === 'ultra') {
        ctx.shadowBlur = 12;
        ctx.shadowColor = '#f43f5e';
      }
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(ob.x - 2, ob.h - 4, ob.w + 4, 4);
      ctx.restore();
    } else if (ob.type === 'mine') {
      // Floating spiked aerial mine
      ctx.save();
      ctx.translate(ob.x, ob.y);
      ctx.rotate(time * 0.9);

      // Spikes
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (ob.radius - 4), Math.sin(a) * (ob.radius - 4));
        ctx.lineTo(Math.cos(a) * (ob.radius + 8), Math.sin(a) * (ob.radius + 8));
        ctx.stroke();
      }

      // Metallic sphere
      const sphereGrad = ctx.createRadialGradient(-6, -6, 3, 0, 0, ob.radius);
      sphereGrad.addColorStop(0, '#64748b');
      sphereGrad.addColorStop(0.6, '#1e293b');
      sphereGrad.addColorStop(1, '#090d16');
      ctx.fillStyle = sphereGrad;
      ctx.beginPath();
      ctx.arc(0, 0, ob.radius, 0, Math.PI * 2);
      ctx.fill();

      // Pulsing danger core
      const pulse = 0.55 + 0.45 * Math.sin(time * 8 + ob.phase);
      ctx.shadowBlur = 16;
      ctx.shadowColor = '#f43f5e';
      ctx.fillStyle = `rgba(244, 63, 94, ${pulse})`;
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawDrone(ctx, drone, time) {
    ctx.save();
    ctx.translate(drone.x, drone.y);

    // Thruster glow rings (left & right)
    const glowGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 32);
    glowGrad.addColorStop(0, 'rgba(244, 63, 94, 0.35)');
    glowGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();

    // Rotor arms
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-24, -10);
    ctx.lineTo(24, -10);
    ctx.stroke();

    // High-speed twin drone blades
    const spin = Math.sin(time * 48) * 10;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-24 - Math.abs(spin) - 4, -14);
    ctx.lineTo(-24 + Math.abs(spin) + 4, -14);
    ctx.moveTo(24 - Math.abs(spin) - 4, -14);
    ctx.lineTo(24 + Math.abs(spin) + 4, -14);
    ctx.stroke();

    // Drone Armored Chassis
    ctx.fillStyle = drone.hitFlash > 0 ? '#ffffff' : '#1e293b';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(14, -11);
    ctx.lineTo(22, 2);
    ctx.lineTo(12, 12);
    ctx.lineTo(-14, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing Red Scanner Eye
    ctx.save();
    ctx.shadowBlur = 12;
    ctx.shadowColor = '#f43f5e';
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(-11, 1, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Health bar if damaged
    if (drone.hp < drone.maxHp) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(-18, -24, 36, 4);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(-18, -24, 36 * (drone.hp / drone.maxHp), 4);
    }

    ctx.restore();
  }

  _drawProjectile(ctx, p) {
    ctx.save();
    const color = p.overdrive ? '#e879f9' : '#38bdf8';
    if (this.quality === 'ultra') {
      ctx.shadowBlur = 14;
      ctx.shadowColor = color;
    }

    // Glowing tracer streak
    const grad = ctx.createLinearGradient(p.x - 26, p.y, p.x + 8, p.y);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    grad.addColorStop(0.6, color);
    grad.addColorStop(1, '#ffffff');

    ctx.strokeStyle = grad;
    ctx.lineWidth = p.overdrive ? 5 : 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - 26, p.y);
    ctx.lineTo(p.x + 8, p.y);
    ctx.stroke();
    ctx.restore();
  }

  _drawPowerUp(ctx, pu, time) {
    const colors = {
      cell: { main: '#fbbf24', glow: 'rgba(251, 191, 36, 0.45)', icon: '★' },
      shield: { main: '#38bdf8', glow: 'rgba(56, 189, 248, 0.45)', icon: '⬡' },
      overdrive: { main: '#e879f9', glow: 'rgba(232, 121, 249, 0.45)', icon: '⚡' },
      repair: { main: '#34d399', glow: 'rgba(52, 211, 153, 0.45)', icon: '+' }
    };
    const style = colors[pu.type] || colors.cell;

    ctx.save();
    ctx.translate(pu.x, pu.y);

    // Pulsing outer aura
    const pulse = 1 + Math.sin(time * 5 + pu.phase) * 0.14;
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 28 * pulse);
    aura.addColorStop(0, style.glow);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 28 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Rotating crystal ring
    ctx.save();
    ctx.rotate(time * 2.2);
    ctx.strokeStyle = style.main;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      const rx = Math.cos(a) * pu.radius;
      const ry = Math.sin(a) * pu.radius;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(9, 15, 28, 0.82)';
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Center symbol
    ctx.fillStyle = style.main;
    ctx.font = '800 15px Orbitron, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(style.icon, 0, 1);

    ctx.restore();
  }

  _drawHelicopter(ctx, h, time, nightFactor) {
    // Blink during post-hit invulnerability
    if (h.invulnTimer > 0 && Math.floor(h.invulnTimer * 18) % 2 === 0) {
      return;
    }

    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.angle);

    // 1. Volumetric Forward Spotlight Beam (extra vivid at dusk/night)
    const beamAlpha = 0.08 + nightFactor * 0.18;
    const beamGrad = ctx.createLinearGradient(34, 4, 340, 20);
    beamGrad.addColorStop(0, `rgba(224, 242, 254, ${beamAlpha})`);
    beamGrad.addColorStop(1, 'rgba(224, 242, 254, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(34, 2);
    ctx.lineTo(340, -56);
    ctx.lineTo(340, 88);
    ctx.lineTo(34, 12);
    ctx.closePath();
    ctx.fill();

    // 2. Landing Skids & Struts
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, 13);
    ctx.lineTo(-16, 23);
    ctx.moveTo(16, 13);
    ctx.lineTo(20, 23);
    ctx.moveTo(-26, 23);
    ctx.lineTo(28, 23);
    ctx.quadraticCurveTo(35, 23, 38, 17);
    ctx.stroke();

    // 3. Tail Boom & Vertical Stabilizer Fin
    const tailGrad = ctx.createLinearGradient(-56, -8, -10, 6);
    tailGrad.addColorStop(0, '#0c4a6e');
    tailGrad.addColorStop(1, '#0284c7');
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(-16, -7);
    ctx.lineTo(-56, -4);
    ctx.lineTo(-56, 3);
    ctx.lineTo(-16, 7);
    ctx.closePath();
    ctx.fill();

    // Vertical tail fin
    ctx.fillStyle = '#0369a1';
    ctx.beginPath();
    ctx.moveTo(-48, -3);
    ctx.lineTo(-60, -18);
    ctx.lineTo(-52, -18);
    ctx.lineTo(-42, -3);
    ctx.closePath();
    ctx.fill();

    // High-Speed Spinning Tail Rotor
    ctx.save();
    ctx.translate(-56, -2);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(h.tailPhase);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(10, 0);
    ctx.moveTo(0, -10);
    ctx.lineTo(0, 10);
    ctx.stroke();

    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Sculpted Main Fuselage (Metallic Gradient)
    const bodyGrad = ctx.createLinearGradient(-22, -16, 40, 18);
    if (h.overdriveTimer > 0) {
      bodyGrad.addColorStop(0, '#f0abfc');
      bodyGrad.addColorStop(0.45, '#a855f7');
      bodyGrad.addColorStop(1, '#3b0764');
    } else {
      bodyGrad.addColorStop(0, '#7dd3fc');
      bodyGrad.addColorStop(0.45, '#0284c7');
      bodyGrad.addColorStop(1, '#082f49');
    }

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-22, -7);
    ctx.bezierCurveTo(-18, -19, 14, -19, 32, -8);
    ctx.bezierCurveTo(46, 0, 48, 10, 34, 14);
    ctx.lineTo(-14, 14);
    ctx.bezierCurveTo(-24, 13, -26, 4, -22, -7);
    ctx.closePath();
    ctx.fill();

    // Racing Accent Stripe
    ctx.fillStyle = h.overdriveTimer > 0 ? '#fde047' : '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(-20, 4);
    ctx.lineTo(38, 4);
    ctx.lineTo(35, 8);
    ctx.lineTo(-19, 8);
    ctx.closePath();
    ctx.fill();

    // Engine Turbine Intake Cowling
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-14, -17, 22, 6, 3);
    ctx.fill();

    // 5. Glass Cockpit Canopy with Specular Reflection
    const glassGrad = ctx.createLinearGradient(8, -14, 42, 4);
    glassGrad.addColorStop(0, '#e0f2fe');
    glassGrad.addColorStop(0.4, '#38bdf8');
    glassGrad.addColorStop(1, '#0c4a6e');
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.moveTo(8, -13);
    ctx.bezierCurveTo(22, -13, 36, -6, 41, 3);
    ctx.lineTo(10, 3);
    ctx.closePath();
    ctx.fill();

    // Pilot Helmet Silhouette inside cockpit
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.arc(19, -3, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Glossy Canopy Highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(13, -10);
    ctx.quadraticCurveTo(24, -10, 33, -4);
    ctx.stroke();

    // 6. Chin-Mounted Pulse Cannon & Muzzle Flash
    ctx.fillStyle = '#334155';
    ctx.fillRect(26, 9, 17, 4.5);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(40, 10, 5, 2.5);

    if (h.muzzleFlash > 0) {
      ctx.save();
      ctx.shadowBlur = 16;
      ctx.shadowColor = '#7dd3fc';
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(47, 11, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 7. Blinking Aviation Strobe Light
    if (Math.sin(h.strobeTimer * 9) > 0.3) {
      ctx.save();
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#34d399';
      ctx.fillStyle = '#6ee7b7';
      ctx.beginPath();
      ctx.arc(4, 12, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. Main Rotor Mast & Animated Motion-Blur Rotor Disc
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-4, -24, 6, 8);

    // Translucent rotor disc blur
    const discGrad = ctx.createLinearGradient(-56, -24, 56, -24);
    discGrad.addColorStop(0, 'rgba(226, 232, 240, 0.05)');
    discGrad.addColorStop(0.5, 'rgba(248, 250, 252, 0.42)');
    discGrad.addColorStop(1, 'rgba(226, 232, 240, 0.05)');
    ctx.fillStyle = discGrad;
    ctx.beginPath();
    ctx.ellipse(-1, -24, 58, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated strobing rotor blade sweep
    const bladeHalf = 14 + Math.abs(Math.cos(h.rotorPhase)) * 44;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-1 - bladeHalf, -24);
    ctx.lineTo(-1 + bladeHalf, -24);
    ctx.stroke();

    // Rotor tip warning stripes
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-1 - bladeHalf, -25.5, 5, 3);
    ctx.fillRect(-1 + bladeHalf - 5, -25.5, 5, 3);

    // 9. Energy Shield Bubble (when active)
    if (h.hasShield) {
      ctx.save();
      const pulse = 0.65 + 0.35 * Math.sin(h.shieldPulse);
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.55 + pulse * 0.35})`;
      ctx.fillStyle = `rgba(56, 189, 248, ${0.12 + pulse * 0.06})`;
      ctx.lineWidth = 2.5;
      if (this.quality === 'ultra') {
        ctx.shadowBlur = 18;
        ctx.shadowColor = '#38bdf8';
      }
      ctx.beginPath();
      ctx.ellipse(-2, 0, 62, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  _drawPostEffects(ctx, damageFlash, isOverdrive, time) {
    // Subtle cinematic edge vignette
    const vig = ctx.createRadialGradient(
      this.width * 0.5, this.height * 0.5, this.height * 0.32,
      this.width * 0.5, this.height * 0.5, Math.max(this.width, this.height) * 0.72
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(2, 6, 23, 0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.width, this.height);

    // Overdrive speed streaks along screen edges
    if (isOverdrive) {
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.25)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const y = ((i * 137 + time * 420) % this.height);
        const x = this.width - ((time * 1400 + i * 280) % (this.width + 200));
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 95, y);
        ctx.stroke();
      }
    }

    // Red flash when taking hull damage
    if (damageFlash > 0) {
      ctx.fillStyle = `rgba(244, 63, 94, ${damageFlash * 0.35})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }
};
