/**
 * Sky Striker — Core Game Engine & State Controller
 */
(function () {
  const { SoundEngine, ParticleSystem, Helicopter, ObstacleFactory, Collision, Renderer } = window.HeliGame;

  const DIFFICULTIES = {
    cadet:   { baseSpeed: 285, maxSpeed: 500, spawnSpacing: 430, droneChance: 0.28, label: 'CADET' },
    veteran: { baseSpeed: 340, maxSpeed: 610, spawnSpacing: 370, droneChance: 0.42, label: 'VETERAN' },
    ace:     { baseSpeed: 400, maxSpeed: 720, spawnSpacing: 325, droneChance: 0.56, label: 'ACE' }
  };

  class SkyStrikerGame {
    constructor() {
      this.canvas = document.getElementById('gameCanvas');
      this.renderer = new Renderer(this.canvas);
      this.audio = new SoundEngine();
      this.particles = new ParticleSystem();
      this.helicopter = new Helicopter(this._getPlayerX(), window.innerHeight * 0.45);

      // Game State
      this.state = 'MENU'; // 'MENU' | 'PLAYING' | 'PAUSED' | 'GAMEOVER'
      this.difficultyKey = 'veteran';
      this.quality = localStorage.getItem('skystriker_quality') || 'ultra';
      this.bestScore = parseInt(localStorage.getItem('skystriker_best') || '0', 10);

      // Run Metrics
      this.time = 0;
      this.distance = 0;
      this.score = 0;
      this.dronesCleared = 0;
      this.combo = 1;
      this.comboTimer = 0;
      this.scrollOffset = 0;
      this.scrollSpeed = DIFFICULTIES.veteran.baseSpeed;
      this.nextSpawnX = 0;
      this.damageFlash = 0;
      this.hitStopTimer = 0;
      this.exhaustTimer = 0;

      // Active World Entities
      this.obstacles = [];
      this.drones = [];
      this.projectiles = [];
      this.powerUps = [];

      // Input State
      this.input = {
        thrustKey: false,
        thrustPointer: false,
        fireKey: false,
        fireButton: false
      };

      this._bindDOM();
      this._applyPreferences();
      this._bindEvents();

      this.lastFrameTime = performance.now();
      requestAnimationFrame((now) => this._loop(now));
    }

    _getPlayerX() {
      return Math.max(115, Math.min(260, window.innerWidth * 0.22));
    }

    _getGroundY() {
      return window.innerHeight - 54;
    }

    _bindDOM() {
      this.dom = {
        hud: document.getElementById('hud'),
        hudScore: document.getElementById('hud-score'),
        hudDistance: document.getElementById('hud-distance'),
        hudCombo: document.getElementById('hud-combo-badge'),
        hudArmor: document.getElementById('hud-armor'),
        hudShield: document.getElementById('hud-shield-pill'),
        hudEnergy: document.getElementById('hud-energy-fill'),

        btnQuality: document.getElementById('btn-quality'),
        btnMute: document.getElementById('btn-mute'),
        btnPause: document.getElementById('btn-pause'),
        btnMobileFire: document.getElementById('btn-mobile-fire'),

        overlayMenu: document.getElementById('overlay-menu'),
        overlayPause: document.getElementById('overlay-pause'),
        overlayGameOver: document.getElementById('overlay-gameover'),

        menuBestScore: document.getElementById('menu-best-score'),
        diffBtns: document.querySelectorAll('.diff-btn'),
        btnStart: document.getElementById('btn-start'),

        btnResume: document.getElementById('btn-resume'),
        btnPauseRestart: document.getElementById('btn-pause-restart'),
        btnPauseMenu: document.getElementById('btn-pause-menu'),

        goScore: document.getElementById('go-score'),
        goDistance: document.getElementById('go-distance'),
        goDrones: document.getElementById('go-drones'),
        goBest: document.getElementById('go-best'),
        newRecordBadge: document.getElementById('new-record-badge'),
        btnRestart: document.getElementById('btn-restart'),
        btnGoMenu: document.getElementById('btn-go-menu')
      };
    }

    _applyPreferences() {
      this.renderer.setQuality(this.quality);
      this.particles.setQuality(this.quality);
      this.dom.btnQuality.textContent = this.quality.toUpperCase();
      this.dom.btnMute.textContent = this.audio.muted ? '🔇' : '🔊';
      this.dom.menuBestScore.textContent = this.bestScore.toLocaleString();
    }

    _bindEvents() {
      window.addEventListener('resize', () => {
        this.renderer.resize();
        this.helicopter.x = this._getPlayerX();
      });

      // Difficulty selector
      this.dom.diffBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.dom.diffBtns.forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.difficultyKey = btn.dataset.diff;
        });
      });

      // Menu & Overlay Buttons
      this.dom.btnStart.addEventListener('click', () => this.startGame());
      this.dom.btnRestart.addEventListener('click', () => this.startGame());
      this.dom.btnPauseRestart.addEventListener('click', () => this.startGame());
      this.dom.btnResume.addEventListener('click', () => this.togglePause());
      this.dom.btnPauseMenu.addEventListener('click', () => this.returnToMenu());
      this.dom.btnGoMenu.addEventListener('click', () => this.returnToMenu());

      // HUD Buttons
      this.dom.btnPause.addEventListener('click', (e) => {
        e.stopPropagation();
        this.togglePause();
      });

      this.dom.btnMute.addEventListener('click', (e) => {
        e.stopPropagation();
        const muted = this.audio.toggleMute();
        this.dom.btnMute.textContent = muted ? '🔇' : '🔊';
      });

      this.dom.btnQuality.addEventListener('click', (e) => {
        e.stopPropagation();
        this.quality = this.quality === 'ultra' ? 'high' : 'ultra';
        localStorage.setItem('skystriker_quality', this.quality);
        this.renderer.setQuality(this.quality);
        this.particles.setQuality(this.quality);
        this.dom.btnQuality.textContent = this.quality.toUpperCase();
      });

      // Fire Button (Touch & Click)
      const fireDown = (e) => {
        e.stopPropagation();
        e.preventDefault();
        this.input.fireButton = true;
      };
      const fireUp = (e) => {
        e.stopPropagation();
        this.input.fireButton = false;
      };
      this.dom.btnMobileFire.addEventListener('pointerdown', fireDown);
      window.addEventListener('pointerup', fireUp);
      window.addEventListener('pointercancel', fireUp);

      // Canvas Pointer Controls (Left click / Touch = Climb, Right click = Fire)
      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      this.canvas.addEventListener('pointerdown', (e) => {
        if (this.state !== 'PLAYING') return;
        if (e.button === 2) {
          this.input.fireButton = true;
        } else {
          this.input.thrustPointer = true;
        }
      });

      window.addEventListener('pointerup', (e) => {
        if (e.button === 2) {
          this.input.fireButton = false;
        } else {
          this.input.thrustPointer = false;
        }
      });

      // Keyboard Controls
      window.addEventListener('keydown', (e) => {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          this.input.thrustKey = true;
          if (this.state === 'MENU') this.startGame();
        }
        if (e.code === 'KeyF' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Enter') {
          if (this.state === 'PLAYING') {
            e.preventDefault();
            this.input.fireKey = true;
          }
        }
        if (e.code === 'KeyP' || e.code === 'Escape') {
          if (this.state === 'PLAYING' || this.state === 'PAUSED') {
            this.togglePause();
          }
        }
        if (e.code === 'KeyM') {
          const muted = this.audio.toggleMute();
          this.dom.btnMute.textContent = muted ? '🔇' : '🔊';
        }
      });

      window.addEventListener('keyup', (e) => {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          this.input.thrustKey = false;
        }
        if (e.code === 'KeyF' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Enter') {
          this.input.fireKey = false;
        }
      });
    }

    startGame() {
      const cfg = DIFFICULTIES[this.difficultyKey];
      this.state = 'PLAYING';
      this.distance = 0;
      this.score = 0;
      this.dronesCleared = 0;
      this.combo = 1;
      this.comboTimer = 0;
      this.scrollSpeed = cfg.baseSpeed;
      this.damageFlash = 0;
      this.hitStopTimer = 0;

      this.obstacles = [];
      this.drones = [];
      this.projectiles = [];
      this.powerUps = [];
      this.particles.reset();

      this.helicopter.reset(this._getPlayerX(), this._getGroundY() * 0.44);
      this.nextSpawnX = this.renderer.width + 260;

      this.input.thrustKey = false;
      this.input.thrustPointer = false;
      this.input.fireKey = false;
      this.input.fireButton = false;

      this.dom.overlayMenu.classList.add('hidden');
      this.dom.overlayPause.classList.add('hidden');
      this.dom.overlayGameOver.classList.add('hidden');
      this.dom.hud.classList.remove('hidden');
      this.dom.btnMobileFire.classList.remove('hidden');

      this.audio.startRotor();
      this._updateHUD();
    }

    togglePause() {
      if (this.state === 'PLAYING') {
        this.state = 'PAUSED';
        this.dom.overlayPause.classList.remove('hidden');
        this.audio.stopRotor();
      } else if (this.state === 'PAUSED') {
        this.state = 'PLAYING';
        this.dom.overlayPause.classList.add('hidden');
        this.audio.startRotor();
        this.lastFrameTime = performance.now();
      }
    }

    returnToMenu() {
      this.state = 'MENU';
      this.audio.stopRotor();
      this.obstacles = [];
      this.drones = [];
      this.projectiles = [];
      this.powerUps = [];
      this.particles.reset();
      this.helicopter.reset(this._getPlayerX(), this._getGroundY() * 0.44);

      this.dom.hud.classList.add('hidden');
      this.dom.btnMobileFire.classList.add('hidden');
      this.dom.overlayPause.classList.add('hidden');
      this.dom.overlayGameOver.classList.add('hidden');
      this.dom.overlayMenu.classList.remove('hidden');
      this.dom.menuBestScore.textContent = this.bestScore.toLocaleString();
    }

    _triggerGameOver() {
      this.state = 'GAMEOVER';
      this.audio.stopRotor();
      this.audio.playExplosion(true);
      this.particles.spawnExplosion(this.helicopter.x, this.helicopter.y, 1.8, '#fb923c');
      this.particles.addShake(16, 0.5);

      const finalScore = Math.floor(this.score);
      const isNewBest = finalScore > this.bestScore;
      if (isNewBest) {
        this.bestScore = finalScore;
        localStorage.setItem('skystriker_best', String(this.bestScore));
      }

      this.dom.goScore.textContent = finalScore.toLocaleString();
      this.dom.goDistance.textContent = `${Math.floor(this.distance).toLocaleString()} m`;
      this.dom.goDrones.textContent = String(this.dronesCleared);
      this.dom.goBest.textContent = this.bestScore.toLocaleString();
      this.dom.newRecordBadge.classList.toggle('hidden', !isNewBest);

      this.dom.btnMobileFire.classList.add('hidden');
      setTimeout(() => {
        if (this.state === 'GAMEOVER') {
          this.dom.overlayGameOver.classList.remove('hidden');
        }
      }, 480);
    }

    _applyDamage() {
      if (this.helicopter.invulnTimer > 0) return;

      if (this.helicopter.hasShield) {
        this.helicopter.hasShield = false;
        this.helicopter.invulnTimer = 1.25;
        this.audio.playShieldBreak();
        this.particles.spawnPickupBurst(this.helicopter.x, this.helicopter.y, '#38bdf8');
        this.particles.spawnFloatingText(this.helicopter.x, this.helicopter.y - 34, 'SHIELD ABSORBED!', '#38bdf8');
        this.particles.addShake(9, 0.25);
        this.combo = 1;
        return;
      }

      this.helicopter.hp -= 1;
      this.helicopter.invulnTimer = 1.45;
      this.damageFlash = 1.0;
      this.combo = 1;
      this.hitStopTimer = 0.055;
      this.particles.addShake(12, 0.35);

      if (this.helicopter.hp <= 0) {
        this._triggerGameOver();
      } else {
        this.audio.playHit();
        this.particles.spawnExplosion(this.helicopter.x + 12, this.helicopter.y, 0.7, '#f43f5e');
        this.particles.spawnFloatingText(this.helicopter.x, this.helicopter.y - 34, 'HULL DAMAGED!', '#fb7185');
      }
    }

    _spawnWave() {
      const cfg = DIFFICULTIES[this.difficultyKey];
      const groundY = this._getGroundY();
      const difficultyScale = Math.min(1, this.distance / 3200);
      const spawnX = this.renderer.width + 120;

      const { obstacles, gapCenter, gapHeight } = ObstacleFactory.createTowerPair(
        spawnX,
        this.renderer.height,
        groundY,
        difficultyScale
      );
      this.obstacles.push(...obstacles);

      // Spawn a collectible inside or near the flight corridor
      if (Math.random() < 0.72) {
        const puX = spawnX + 35 + (Math.random() - 0.5) * 40;
        const puY = gapCenter + (Math.random() - 0.5) * (gapHeight * 0.45);
        this.powerUps.push(ObstacleFactory.createPowerUp(puX, puY));
      }

      // Mid-corridor aerial hazards (Enemy Drone or Floating Mine)
      const midX = spawnX + cfg.spawnSpacing * 0.54;
      const roll = Math.random();
      if (roll < cfg.droneChance) {
        const droneY = 110 + Math.random() * (groundY - 220);
        this.drones.push(ObstacleFactory.createDrone(midX, droneY, 1 + difficultyScale * 0.5));
      } else if (roll < cfg.droneChance + 0.25) {
        const mineY = 120 + Math.random() * (groundY - 240);
        this.obstacles.push(ObstacleFactory.createMine(midX, mineY));
      }

      const spacingJitter = (Math.random() - 0.3) * 75;
      this.nextSpawnX = Math.max(255, cfg.spawnSpacing - difficultyScale * 55 + spacingJitter);
    }

    _addComboScore(basePoints, x, y, color = '#fef08a') {
      const bonus = basePoints * this.combo;
      this.score += bonus;
      this.combo = Math.min(5, this.combo + 1);
      this.comboTimer = 4.2;
      this.particles.spawnFloatingText(x, y, `+${bonus}${this.combo > 2 ? ` (x${this.combo})` : ''}`, color);
    }

    _update(dt) {
      this.time += dt;
      const groundY = this._getGroundY();

      if (this.damageFlash > 0) {
        this.damageFlash = Math.max(0, this.damageFlash - dt * 2.8);
      }

      // Menu background attract flight
      if (this.state === 'MENU') {
        this.scrollOffset += 160 * dt;
        this.distance += 16 * dt;
        this.helicopter.update(dt, false, 0, groundY, true, this.time);
        this.exhaustTimer += dt;
        if (this.exhaustTimer > 0.045) {
          this.exhaustTimer = 0;
          this.particles.spawnExhaust(this.helicopter.x - 28, this.helicopter.y + 4, false);
        }
        this.particles.update(dt, 160);
        return;
      }

      if (this.state === 'PAUSED') return;

      if (this.state === 'GAMEOVER') {
        this.scrollOffset += this.scrollSpeed * 0.25 * dt;
        this.particles.update(dt, this.scrollSpeed * 0.25);
        return;
      }

      // Micro hit-stop for impactful hits
      if (this.hitStopTimer > 0) {
        this.hitStopTimer -= dt;
        this.particles.update(dt * 0.35, this.scrollSpeed * 0.2);
        return;
      }

      // Progressive scroll speed
      const cfg = DIFFICULTIES[this.difficultyKey];
      const progress = Math.min(1, this.distance / 3600);
      const targetSpeed = cfg.baseSpeed + (cfg.maxSpeed - cfg.baseSpeed) * progress;
      const boostFactor = this.helicopter.overdriveTimer > 0 ? 1.18 : 1.0;
      this.scrollSpeed = targetSpeed * boostFactor;

      const dx = this.scrollSpeed * dt;
      this.scrollOffset += dx;
      this.distance += dx * 0.085;
      this.score += dx * 0.045 * (this.helicopter.overdriveTimer > 0 ? 2 : 1);

      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 1;
      }

      // Update Helicopter Physics & Audio
      const isThrusting = this.input.thrustKey || this.input.thrustPointer;
      const { hitBoundary } = this.helicopter.update(dt, isThrusting, 0, groundY, false, this.time);
      this.audio.updateRotor(isThrusting);

      if (hitBoundary) {
        this._applyDamage();
      }

      // Exhaust & low-hull smoke trail
      this.exhaustTimer += dt;
      if (this.exhaustTimer > 0.036) {
        this.exhaustTimer = 0;
        const ex = this.helicopter.x - Math.cos(this.helicopter.angle) * 26;
        const ey = this.helicopter.y - Math.sin(this.helicopter.angle) * 26 + 3;
        this.particles.spawnExhaust(ex, ey, this.helicopter.hp === 1);
      }

      // Firing Pulse Cannon
      if ((this.input.fireKey || this.input.fireButton) && this.helicopter.canFire()) {
        const bolt = this.helicopter.fire();
        this.projectiles.push(bolt);
        this.audio.playShoot();
        this.particles.spawnMuzzleFlash(bolt.x, bolt.y);
      }

      // Spawn new obstacles & waves
      this.nextSpawnX -= dx;
      if (this.nextSpawnX <= 0) {
        this._spawnWave();
      }

      // Update Projectiles & Hits
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        if (p.x > this.renderer.width + 60 || p.y < -30 || p.y > groundY + 30) {
          this.projectiles.splice(i, 1);
          continue;
        }

        let consumed = false;

        // Check projectile vs Enemy Drones
        for (let d = this.drones.length - 1; d >= 0; d--) {
          const drone = this.drones[d];
          const distSq = (p.x - drone.x) ** 2 + (p.y - drone.y) ** 2;
          if (distSq < (drone.radius + p.radius + 4) ** 2) {
            drone.hp -= p.damage;
            drone.hitFlash = 0.09;
            consumed = true;
            if (drone.hp <= 0) {
              this.dronesCleared += 1;
              this.audio.playExplosion(false);
              this.particles.spawnExplosion(drone.x, drone.y, 1.0, '#f43f5e');
              this.particles.addShake(6, 0.18);
              this._addComboScore(250, drone.x, drone.y - 18, '#fb923c');
              if (Math.random() < 0.32) {
                this.powerUps.push(ObstacleFactory.createPowerUp(drone.x, drone.y));
              }
              this.drones.splice(d, 1);
            } else {
              this.particles.spawnPickupBurst(p.x, p.y, '#fb7185');
            }
            break;
          }
        }

        if (consumed) {
          this.projectiles.splice(i, 1);
          continue;
        }

        // Check projectile vs Obstacles (Mines can be destroyed, towers block shots)
        for (let o = this.obstacles.length - 1; o >= 0; o--) {
          const ob = this.obstacles[o];
          if (ob.type === 'mine') {
            const distSq = (p.x - ob.x) ** 2 + (p.y - ob.y) ** 2;
            if (distSq < (ob.radius + p.radius + 3) ** 2) {
              this.audio.playExplosion(false);
              this.particles.spawnExplosion(ob.x, ob.y, 0.9, '#fbbf24');
              this.particles.addShake(5, 0.15);
              this._addComboScore(150, ob.x, ob.y - 16, '#fde047');
              this.obstacles.splice(o, 1);
              consumed = true;
              break;
            }
          } else if (Collision.circleRect(p.x, p.y, p.radius, ob.x, ob.y, ob.w, ob.h)) {
            this.particles.spawnMuzzleFlash(p.x, p.y);
            consumed = true;
            break;
          }
        }

        if (consumed) {
          this.projectiles.splice(i, 1);
        }
      }

      // Update Obstacles & Check Helicopter Collision
      const h = this.helicopter;
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const ob = this.obstacles[i];
        ob.x -= dx;

        if (ob.type === 'mine') {
          ob.y = ob.baseY + Math.sin(this.time * 2.5 + ob.phase) * ob.bobAmp;
          if (Collision.ellipseCircle(h.x, h.y, h.hitRadiusX, h.hitRadiusY, ob.x, ob.y, ob.radius - 2)) {
            this.particles.spawnExplosion(ob.x, ob.y, 0.9, '#f43f5e');
            this.obstacles.splice(i, 1);
            this._applyDamage();
            continue;
          }
          if (ob.x < -80) this.obstacles.splice(i, 1);
        } else {
          // Score bonus for cleanly clearing towers
          if (!ob.passed && ob.x + ob.w < h.x - 30) {
            ob.passed = true;
            this.score += 35;
          }
          if (Collision.ellipseRect(h.x, h.y, h.hitRadiusX, h.hitRadiusY, ob.x, ob.y, ob.w, ob.h)) {
            this._applyDamage();
          }
          if (ob.x + ob.w < -120) this.obstacles.splice(i, 1);
        }
      }

      // Update Enemy Drones & Check Collision
      for (let i = this.drones.length - 1; i >= 0; i--) {
        const d = this.drones[i];
        d.x += (d.vx - this.scrollSpeed * 0.72) * dt;
        d.y = d.baseY + Math.sin(this.time * 3.1 + d.phase) * d.bobAmp;
        if (d.hitFlash > 0) d.hitFlash = Math.max(0, d.hitFlash - dt);

        if (Collision.ellipseCircle(h.x, h.y, h.hitRadiusX, h.hitRadiusY, d.x, d.y, d.radius - 3)) {
          this.particles.spawnExplosion(d.x, d.y, 0.9, '#f43f5e');
          this.drones.splice(i, 1);
          this._applyDamage();
          continue;
        }
        if (d.x < -80) this.drones.splice(i, 1);
      }

      // Update Power-Ups & Collection
      for (let i = this.powerUps.length - 1; i >= 0; i--) {
        const pu = this.powerUps[i];
        pu.x -= dx;
        pu.y = pu.baseY + Math.sin(this.time * 3.8 + pu.phase) * 10;

        // Gentle magnetic pull when close
        const dist = Math.hypot(h.x - pu.x, h.y - pu.y);
        if (dist < 130) {
          pu.x += (h.x - pu.x) * Math.min(1, dt * 8);
          pu.y += (h.y - pu.y) * Math.min(1, dt * 8);
        }

        if (Collision.ellipseCircle(h.x, h.y, h.hitRadiusX + 8, h.hitRadiusY + 8, pu.x, pu.y, pu.radius)) {
          this._collectPowerUp(pu);
          this.powerUps.splice(i, 1);
          continue;
        }
        if (pu.x < -60) this.powerUps.splice(i, 1);
      }

      this.particles.update(dt, this.scrollSpeed);
      this._updateHUD();
    }

    _collectPowerUp(pu) {
      this.audio.playPickup(pu.type);
      const h = this.helicopter;

      if (pu.type === 'cell') {
        h.energy = Math.min(h.maxEnergy, h.energy + 35);
        this.particles.spawnPickupBurst(pu.x, pu.y, '#fbbf24');
        this._addComboScore(100, pu.x, pu.y - 16, '#fde047');
      } else if (pu.type === 'shield') {
        h.hasShield = true;
        this.particles.spawnPickupBurst(pu.x, pu.y, '#38bdf8');
        this.particles.spawnFloatingText(pu.x, pu.y - 18, 'ENERGY SHIELD!', '#38bdf8');
        this.score += 150;
      } else if (pu.type === 'overdrive') {
        h.overdriveTimer = 7.5;
        h.energy = h.maxEnergy;
        this.particles.spawnPickupBurst(pu.x, pu.y, '#e879f9');
        this.particles.spawnFloatingText(pu.x, pu.y - 18, 'OVERDRIVE 2X!', '#f0abfc');
        this.score += 150;
      } else if (pu.type === 'repair') {
        if (h.hp < h.maxHp) {
          h.hp += 1;
          this.particles.spawnFloatingText(pu.x, pu.y - 18, 'HULL REPAIRED!', '#34d399');
        } else {
          this._addComboScore(200, pu.x, pu.y - 18, '#34d399');
        }
        this.particles.spawnPickupBurst(pu.x, pu.y, '#34d399');
      }
    }

    _updateHUD() {
      this.dom.hudScore.textContent = Math.floor(this.score).toLocaleString();
      this.dom.hudDistance.textContent = `${Math.floor(this.distance).toLocaleString()} m`;

      // Combo badge
      if (this.combo > 1) {
        this.dom.hudCombo.textContent = `x${this.combo}`;
        this.dom.hudCombo.classList.remove('hidden');
      } else {
        this.dom.hudCombo.classList.add('hidden');
      }

      // Armor bars
      const segs = this.dom.hudArmor.children;
      for (let i = 0; i < segs.length; i++) {
        segs[i].classList.remove('active', 'low');
        if (i < this.helicopter.hp) {
          segs[i].classList.add(this.helicopter.hp === 1 ? 'low' : 'active');
        }
      }

      // Shield pill
      this.dom.hudShield.classList.toggle('hidden', !this.helicopter.hasShield);

      // Cannon energy bar
      const pct = Math.max(0, Math.min(100, (this.helicopter.energy / this.helicopter.maxEnergy) * 100));
      this.dom.hudEnergy.style.width = `${pct}%`;
    }

    _loop(now) {
      const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;

      this._update(dt);

      this.renderer.render({
        time: this.time,
        distance: this.distance,
        groundY: this._getGroundY(),
        scrollOffset: this.scrollOffset,
        helicopter: this.helicopter,
        obstacles: this.obstacles,
        drones: this.drones,
        projectiles: this.projectiles,
        powerUps: this.powerUps,
        particles: this.particles,
        damageFlash: this.damageFlash
      });

      requestAnimationFrame((t) => this._loop(t));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.skyStrikerInstance = new SkyStrikerGame();
  });
})();
