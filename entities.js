/**
 * Game Entities: Player Helicopter, Obstacles, Enemy Drones, Projectiles & Power-Ups
 */
window.HeliGame = window.HeliGame || {};

window.HeliGame.Helicopter = class Helicopter {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vy = 0;
    this.angle = 0;
    this.rotorPhase = 0;
    this.tailPhase = 0;
    this.strobeTimer = 0;

    // Dimensions & Forgiving Hitbox
    this.width = 96;
    this.height = 40;
    this.hitRadiusX = 34;
    this.hitRadiusY = 16;

    // Combat & Survival
    this.maxHp = 3;
    this.hp = 3;
    this.hasShield = false;
    this.shieldPulse = 0;
    this.overdriveTimer = 0;
    this.invulnTimer = 0;

    // Cannon energy
    this.maxEnergy = 100;
    this.energy = 100;
    this.fireCooldown = 0;
    this.muzzleFlash = 0;

    // Physics constants
    this.gravity = 920;
    this.liftAccel = 1880;
    this.maxUpSpeed = -410;
    this.maxDownSpeed = 480;
    this.isThrusting = false;
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vy = 0;
    this.angle = 0;
    this.hp = this.maxHp;
    this.hasShield = false;
    this.overdriveTimer = 0;
    this.invulnTimer = 0;
    this.energy = this.maxEnergy;
    this.fireCooldown = 0;
    this.muzzleFlash = 0;
    this.isThrusting = false;
  }

  update(dt, isThrusting, ceilingY, groundY, autopilot = false, time = 0) {
    this.isThrusting = isThrusting;
    this.rotorPhase += dt * (isThrusting ? 42 : 30);
    this.tailPhase += dt * 52;
    this.strobeTimer += dt;
    this.shieldPulse += dt * 4;

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.muzzleFlash > 0) this.muzzleFlash = Math.max(0, this.muzzleFlash - dt);

    // Recharge cannon energy smoothly
    const rechargeRate = this.overdriveTimer > 0 ? 45 : 22;
    this.energy = Math.min(this.maxEnergy, this.energy + rechargeRate * dt);

    if (autopilot) {
      // Graceful hover animation on the title menu
      const targetY = (ceilingY + groundY) * 0.44 + Math.sin(time * 2.1) * 26;
      this.vy = (targetY - this.y) * 3.5;
      this.y += this.vy * dt;
      this.angle = 0.08 + Math.sin(time * 2.1) * 0.06;
      return { hitBoundary: false };
    }

    // Apply lift vs gravity
    if (isThrusting) {
      this.vy -= this.liftAccel * dt;
    } else {
      this.vy += this.gravity * dt;
    }

    this.vy = Math.max(this.maxUpSpeed, Math.min(this.maxDownSpeed, this.vy));
    this.y += this.vy * dt;

    // Realistic forward-tilted pitch based on vertical climb/descent
    const targetAngle = 0.08 + (this.vy / 460) * 0.28 + (isThrusting ? 0.05 : -0.02);
    this.angle += (targetAngle - this.angle) * Math.min(1, dt * 10);

    // Ceiling & Ground bounds
    let hitBoundary = false;
    if (this.y < ceilingY + 26) {
      this.y = ceilingY + 26;
      this.vy = Math.max(0, this.vy * -0.25);
    }
    if (this.y > groundY - 26) {
      this.y = groundY - 26;
      this.vy = -170;
      hitBoundary = true;
    }

    return { hitBoundary };
  }

  canFire() {
    const cost = this.overdriveTimer > 0 ? 7 : 13;
    return this.fireCooldown <= 0 && this.energy >= cost;
  }

  fire() {
    const cost = this.overdriveTimer > 0 ? 7 : 13;
    this.energy = Math.max(0, this.energy - cost);
    this.fireCooldown = this.overdriveTimer > 0 ? 0.11 : 0.19;
    this.muzzleFlash = 0.07;

    const muzzleX = this.x + Math.cos(this.angle) * 44;
    const muzzleY = this.y + Math.sin(this.angle) * 44 + 8;

    return {
      x: muzzleX,
      y: muzzleY,
      vx: 920,
      vy: Math.sin(this.angle) * 140,
      radius: 5,
      damage: this.overdriveTimer > 0 ? 2 : 1,
      overdrive: this.overdriveTimer > 0
    };
  }
};

window.HeliGame.ObstacleFactory = {
  /**
   * Generates architectural towers, overhead sky-bridges, or floating hazard mines
   * with guaranteed safe flight corridors.
   */
  createTowerPair(x, canvasHeight, groundY, difficultyScale) {
    const playableH = groundY - 40;
    const minGap = Math.max(165, 255 - difficultyScale * 55);
    const gapHeight = minGap + Math.random() * 55;

    const minCenter = 95 + gapHeight / 2;
    const maxCenter = groundY - 95 - gapHeight / 2;
    const gapCenter = minCenter + Math.random() * Math.max(20, maxCenter - minCenter);

    const width = 68 + Math.random() * 34;
    const topHeight = Math.max(0, gapCenter - gapHeight / 2);
    const bottomY = gapCenter + gapHeight / 2;
    const bottomHeight = Math.max(0, groundY - bottomY);

    const obstacles = [];

    // Bottom skyscraper
    if (bottomHeight > 55) {
      obstacles.push({
        type: 'tower',
        x,
        y: bottomY,
        w: width,
        h: bottomHeight,
        passed: false,
        accentColor: Math.random() < 0.5 ? '#38bdf8' : '#f59e0b',
        windows: this._buildWindows(width, bottomHeight),
        hasAntenna: bottomHeight > 120 && Math.random() < 0.65
      });
    }

    // Overhead industrial sky-crane / inverted spire
    if (topHeight > 65 && Math.random() < 0.72) {
      obstacles.push({
        type: 'overhead',
        x: x + (Math.random() - 0.5) * 18,
        y: 0,
        w: width * 0.88,
        h: topHeight,
        passed: false,
        accentColor: '#f43f5e'
      });
    }

    return { obstacles, gapCenter, gapHeight };
  },

  createMine(x, y) {
    return {
      type: 'mine',
      x,
      y,
      baseY: y,
      radius: 22,
      phase: Math.random() * Math.PI * 2,
      bobAmp: 22 + Math.random() * 24,
      hp: 1,
      passed: false
    };
  },

  createDrone(x, y, speedFactor = 1) {
    return {
      x,
      y,
      baseY: y,
      vx: -95 * speedFactor,
      radius: 23,
      hp: 2,
      maxHp: 2,
      phase: Math.random() * Math.PI * 2,
      bobAmp: 34 + Math.random() * 30,
      hitFlash: 0
    };
  },

  createPowerUp(x, y, forceType = null) {
    let type = forceType;
    if (!type) {
      const r = Math.random();
      if (r < 0.56) type = 'cell';
      else if (r < 0.74) type = 'shield';
      else if (r < 0.88) type = 'overdrive';
      else type = 'repair';
    }
    return {
      type,
      x,
      y,
      baseY: y,
      radius: 17,
      phase: Math.random() * Math.PI * 2
    };
  },

  _buildWindows(w, h) {
    const cols = Math.max(2, Math.floor((w - 18) / 14));
    const rows = Math.max(2, Math.floor((h - 24) / 18));
    const grid = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        row.push(Math.random() < 0.48);
      }
      grid.push(row);
    }
    return { cols, rows, grid };
  }
};

window.HeliGame.Collision = {
  circleRect(cx, cy, cr, rx, ry, rw, rh) {
    const closestX = Math.max(rx, Math.min(cx, rx + rw));
    const closestY = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < cr * cr;
  },

  ellipseRect(ex, ey, erx, ery, rx, ry, rw, rh) {
    // Approximate ellipse check by normalizing space
    const sx = 1;
    const sy = erx / ery;
    return this.circleRect(ex * sx, ey * sy, erx, rx * sx, ry * sy, rw * sx, rh * sy);
  },

  ellipseCircle(ex, ey, erx, ery, cx, cy, cr) {
    const dx = (cx - ex) / (erx + cr);
    const dy = (cy - ey) / (ery + cr);
    return dx * dx + dy * dy < 1;
  }
};
