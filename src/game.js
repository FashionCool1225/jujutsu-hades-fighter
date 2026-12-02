// Core 2D Fighting Game Engine: Input, Hitstop, Camera, Rounds, Combat Resolution

import { Fighter, GROUND_Y } from './fighter.js';
import { FighterAI } from './ai.js';
import { VfxSystem } from './vfx.js';
import { BattleRenderer } from './renderer.js';
import { sound } from './audio.js';

export class InputManager {
  constructor() {
    this.held = new Set();
    this.justPressed = new Set();

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!this.held.has(e.code)) {
        this.justPressed.add(e.code);
      }
      this.held.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.held.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.held.clear();
      this.justPressed.clear();
    });
  }

  getP1Input() {
    return {
      left: this.held.has('KeyA'),
      right: this.held.has('KeyD'),
      jumpPressed: this.justPressed.has('KeyW'),
      guard: this.held.has('KeyS'),
      dashPressed: this.justPressed.has('KeyL') || this.justPressed.has('ShiftLeft'),
      lightPressed: this.justPressed.has('KeyJ'),
      heavyPressed: this.justPressed.has('KeyK'),
      special1Pressed: this.justPressed.has('KeyU'),
      special2Pressed: this.justPressed.has('KeyI'),
      ultimatePressed: this.justPressed.has('KeyO') || this.justPressed.has('Space'),
    };
  }

  getP2Input() {
    return {
      left: this.held.has('ArrowLeft'),
      right: this.held.has('ArrowRight'),
      jumpPressed: this.justPressed.has('ArrowUp'),
      guard: this.held.has('ArrowDown'),
      dashPressed: this.justPressed.has('Numpad3') || this.justPressed.has('Comma'),
      lightPressed: this.justPressed.has('Numpad1') || this.justPressed.has('KeyN'),
      heavyPressed: this.justPressed.has('Numpad2') || this.justPressed.has('KeyM'),
      special1Pressed: this.justPressed.has('Numpad4') || this.justPressed.has('KeyB'),
      special2Pressed: this.justPressed.has('Numpad5') || this.justPressed.has('KeyV'),
      ultimatePressed: this.justPressed.has('Numpad6') || this.justPressed.has('Period'),
    };
  }

  endFrame() {
    this.justPressed.clear();
  }
}

export class FightingGame {
  constructor(canvas, uiCallbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ui = uiCallbacks;

    this.input = new InputManager();
    this.vfx = new VfxSystem();
    this.renderer = new BattleRenderer();
    this.ai = new FighterAI('grade1');

    this.mode = '1p'; // '1p' | '2p' | 'arcade'
    this.p1Id = 'gojo';
    this.p2Id = 'sukuna';
    this.fighters = [];

    this.running = false;
    this.paused = false;
    this.rafId = null;
    this.lastTime = 0;
    this.time = 0;
    this.dt = 1 / 60;

    this.hitstopTimer = 0;
    this.slowmoTimer = 0;
    this.domainFreezeTimer = 0;

    this.roundNumber = 1;
    this.wins = [0, 0];
    this.roundTimer = 99;
    this.roundPhase = 'intro'; // 'intro' | 'fight' | 'ko' | 'match_over'
    this.phaseTimer = 0;

    this.camera = {
      x: 700,
      y: 410,
      zoom: 1.0,
      shakeMag: 0,
      shakeX: 0,
      shakeY: 0,
    };

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(960, rect.width || window.innerWidth);
    const h = Math.max(540, rect.height || window.innerHeight);
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.viewWidth = w;
    this.viewHeight = h;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  previewStage(p1Id, p2Id) {
    this.p1Id = p1Id;
    this.p2Id = p2Id;
    this.vfx.reset();
    this.fighters = [
      new Fighter(0, p1Id, 420, 1),
      new Fighter(1, p2Id, 980, -1),
    ];
    this.camera = { x: 700, y: 410, zoom: Math.min(this.viewWidth / 1280, this.viewHeight / 720), shakeMag: 0, shakeX: 0, shakeY: 0 };
    this.ui.onHudUpdate(this.getHudSnapshot());
    this.render();
  }

  startMatch({ mode, p1Id, p2Id, difficulty }) {
    this.mode = mode;
    this.p1Id = p1Id;
    this.p2Id = p2Id;
    this.ai.setDifficulty(difficulty || 'grade1');
    this.wins = [0, 0];
    this.roundNumber = 1;
    this.paused = false;

    this.fighters = [
      new Fighter(0, p1Id, 420, 1),
      new Fighter(1, p2Id, 980, -1),
    ];

    this.startRound();
    if (!this.running) {
      this.running = true;
      this.lastTime = performance.now();
      this.loop(this.lastTime);
    }
  }

  startRound() {
    this.vfx.reset();
    this.fighters[0].reset(420, 1);
    this.fighters[1].reset(980, -1);
    this.roundTimer = 99;
    this.roundPhase = 'intro';
    this.phaseTimer = 1.45;
    this.hitstopTimer = 0;
    this.slowmoTimer = 0;
    this.domainFreezeTimer = 0;
    this.camera = { x: 700, y: 410, zoom: 1.0, shakeMag: 0, shakeX: 0, shakeY: 0 };

    this.ui.onRoundBanner(`第 ${this.roundNumber} 回合`, '咒力激荡 · 准备迎战');
    this.ui.onHudUpdate(this.getHudSnapshot());
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  togglePause() {
    this.paused = !this.paused;
    return this.paused;
  }

  addShake(mag) {
    this.camera.shakeMag = Math.max(this.camera.shakeMag, mag);
  }

  loop(now) {
    if (!this.running) return;
    this.rafId = requestAnimationFrame((t) => this.loop(t));

    const rawDt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.paused) {
      this.input.endFrame();
      return;
    }

    let dt = rawDt;
    if (this.slowmoTimer > 0) {
      this.slowmoTimer -= rawDt;
      dt *= 0.28;
    }

    this.dt = dt;
    this.time += dt;

    this.update(dt, rawDt);
    this.render();
    this.input.endFrame();
  }

  update(dt, rawDt) {
    // Camera shake decay
    if (this.camera.shakeMag > 0.2) {
      this.camera.shakeX = (Math.random() - 0.5) * 2 * this.camera.shakeMag;
      this.camera.shakeY = (Math.random() - 0.5) * 2 * this.camera.shakeMag;
      this.camera.shakeMag *= Math.pow(0.015, rawDt);
    } else {
      this.camera.shakeMag = 0;
      this.camera.shakeX = 0;
      this.camera.shakeY = 0;
    }

    // Domain Expansion dramatic freeze frames
    if (this.domainFreezeTimer > 0) {
      this.domainFreezeTimer -= rawDt;
      this.updateCamera(rawDt);
      return;
    }

    // Hitstop freeze frames
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      return;
    }

    const [p1, p2] = this.fighters;

    // Round phase transitions
    if (this.roundPhase === 'intro') {
      this.phaseTimer -= rawDt;
      p1.animTime += dt;
      p2.animTime += dt;
      if (this.phaseTimer <= 0.45 && this.phaseTimer + rawDt > 0.45) {
        this.ui.onRoundBanner('战 斗 开 始 !', 'CURSED CLASH');
        sound.playUiConfirm();
      }
      if (this.phaseTimer <= 0) {
        this.roundPhase = 'fight';
        this.ui.onHideBanner();
      }
      this.updateCamera(dt);
      return;
    }

    if (this.roundPhase === 'ko') {
      this.phaseTimer -= rawDt;
      p1.update(dt, null, p2, this.vfx, null);
      p2.update(dt, null, p1, this.vfx, null);
      this.vfx.update(dt, this.fighters, () => {});
      this.updateCamera(dt);
      this.ui.onHudUpdate(this.getHudSnapshot());

      if (this.phaseTimer <= 0) {
        if (this.wins[0] >= 2 || this.wins[1] >= 2) {
          this.roundPhase = 'match_over';
          const winnerSlot = this.wins[0] >= 2 ? 0 : 1;
          this.ui.onMatchOver(winnerSlot, this.fighters[winnerSlot]);
        } else {
          this.roundNumber++;
          this.startRound();
        }
      }
      return;
    }

    if (this.roundPhase === 'match_over') {
      p1.update(dt, null, p2, this.vfx, null);
      p2.update(dt, null, p1, this.vfx, null);
      this.vfx.update(dt, this.fighters, () => {});
      this.updateCamera(dt);
      return;
    }

    // Active Fight Phase
    this.roundTimer = Math.max(0, this.roundTimer - dt);
    if (this.roundTimer <= 0) {
      this.handleRoundEnd(p1.hp >= p2.hp ? 0 : 1, '时 间 到 !');
      return;
    }

    const p1Input = this.input.getP1Input();
    const p2Input =
      this.mode === '2p'
        ? this.input.getP2Input()
        : this.ai.computeInput(dt, p2, p1, this.vfx.projectiles);

    const callbacks = {
      onDomainCutIn: (caster) => {
        this.domainFreezeTimer = 0.85;
        this.addShake(16);
        this.ui.onDomainCutIn(caster.config, caster.slot);
      },
      onDirectHit: (attacker, defender, hitInfo) => {
        this.applyHit(attacker, defender, hitInfo);
      },
    };

    p1.update(dt, p1Input, p2, this.vfx, callbacks);
    p2.update(dt, p2Input, p1, this.vfx, callbacks);

    // Prevent fighters overlapping body-to-body
    this.resolvePushbox(p1, p2);

    // Resolve melee hitboxes
    this.resolveMeleeHit(p1, p2);
    this.resolveMeleeHit(p2, p1);

    // Update VFX & resolve projectiles
    this.vfx.update(dt, this.fighters, (proj, target) => {
      const attacker = this.fighters[proj.ownerSlot];
      this.applyHit(attacker, target, {
        damage: proj.damage,
        knockX: proj.knockX,
        knockY: proj.knockY,
        hitstun: proj.hitstun,
        heavy: proj.heavy,
        knockdown: proj.knockdown,
        guardDamage: proj.guardDamage || 24,
        unblockable: proj.unblockable,
        energyGain: 6,
        color: proj.color,
        callout: proj.callout,
      });
    });

    // Check KO
    if (p1.hp <= 0 || p2.hp <= 0) {
      const winnerSlot = p1.hp <= 0 ? 1 : 0;
      this.handleRoundEnd(winnerSlot, 'K.O. !!');
    }

    this.updateCamera(dt);
    this.ui.onHudUpdate(this.getHudSnapshot());
  }

  resolvePushbox(a, b) {
    if (a.state === 'dash' || b.state === 'dash') return;
    const minDist = 66;
    const dx = b.x - a.x;
    const absDx = Math.abs(dx);
    if (absDx < minDist && Math.abs(a.y - b.y) < 110) {
      const overlap = (minDist - absDx) * 0.5;
      const dir = dx >= 0 ? 1 : -1;
      a.x -= dir * overlap;
      b.x += dir * overlap;
    }
  }

  resolveMeleeHit(attacker, defender) {
    const hb = attacker.activeHitbox;
    if (!hb || attacker.hitHasConnected || defender.hp <= 0) return;

    const hurtX = defender.x;
    const hurtY = defender.y - 104;
    const hurtW = 86;
    const hurtH = 190;

    const hitX = Math.abs(hb.x - hurtX) < (hb.w + hurtW) * 0.5;
    const hitY = Math.abs(hb.y - hurtY) < (hb.h + hurtH) * 0.5;

    if (hitX && hitY) {
      attacker.hitHasConnected = true;
      this.applyHit(attacker, defender, hb);
    }
  }

  applyHit(attacker, defender, hit) {
    if (defender.hp <= 0) return;
    if (defender.invulnTimer > 0 && !hit.unblockable) return;

    const impactX = (attacker.x + defender.x) * 0.5;
    const impactY = defender.y - 108;

    // Check Guard / Perfect Parry
    const isGuarding = defender.state === 'guard' && !hit.unblockable;
    if (isGuarding) {
      // Perfect Parry ("黑闪反击" / Perfect Guard)!
      if (defender.parryWindow > 0) {
        sound.playGuard(true);
        this.hitstopTimer = 0.14;
        this.addShake(9);
        defender.gainEnergy(22);
        defender.guardHp = Math.min(100, defender.guardHp + 20);
        attacker.vx = -attacker.facing * 260;
        this.vfx.spawnHitSparks(impactX, impactY, '#ffe066', 18, true);
        this.vfx.spawnCallout(defender.x, defender.y - 165, '完美弹反!', '#ffe066', 1.2);
        return;
      }

      // Normal Block: reduced chip damage + guard bar wear
      const chip = Math.round(hit.damage * 0.14);
      defender.hp = Math.max(1, defender.hp - chip);
      defender.guardHp -= hit.guardDamage || (hit.heavy ? 28 : 14);
      defender.vx = (hit.knockX || 0) * 0.45;
      defender.gainEnergy(6);
      attacker.gainEnergy((hit.energyGain || 8) * 0.5);
      sound.playGuard(false);
      this.hitstopTimer = 0.05;
      this.vfx.spawnHitSparks(impactX, impactY, '#8be9fd', 9, false);

      // Guard Break!
      if (defender.guardHp <= 0) {
        defender.guardHp = 100;
        defender.state = 'hitstun';
        defender.stateTime = 0;
        defender.stateDuration = 0.85;
        this.hitstopTimer = 0.16;
        this.addShake(14);
        sound.playBlackFlash();
        this.vfx.spawnCallout(defender.x, defender.y - 165, '防 御 破 碎!', '#ff5c33', 1.25);
      }
      return;
    }

    // Direct Hit!
    const isBlackFlash = Boolean(hit.isBlackFlash);
    const comboScale = Math.max(0.55, 1 - defender.comboCountTaken * 0.08);
    const dmg = Math.round(hit.damage * comboScale * (isBlackFlash ? 1.45 : 1.0));

    defender.hp = Math.max(0, defender.hp - dmg);
    defender.hitFlash = 0.14;
    defender.comboCountTaken++;
    defender.activeHitbox = null;

    attacker.comboDealt++;
    attacker.comboDealtTimer = 1.65;
    attacker.gainEnergy((hit.energyGain || 10) * (isBlackFlash ? 1.8 : 1));
    defender.gainEnergy(hit.heavy ? 11 : 7);

    // Knockback & State
    defender.vx = hit.knockX || attacker.facing * 180;
    defender.vy = hit.knockY || -80;
    if (defender.vy < -20) defender.grounded = false;

    if (hit.knockdown) {
      defender.state = 'knockdown';
      defender.stateTime = 0;
      defender.stateDuration = 0.72;
    } else {
      defender.state = 'hitstun';
      defender.stateTime = 0;
      defender.stateDuration = hit.hitstun || 0.3;
    }

    // Impact Juice: Hitstop + Screen Shake + VFX + Audio
    if (isBlackFlash) {
      sound.playBlackFlash();
      this.hitstopTimer = 0.15;
      this.addShake(18);
      this.vfx.spawnBlackFlash(impactX, impactY);
    } else {
      sound.playHit(Boolean(hit.heavy));
      this.hitstopTimer = hit.heavy ? 0.085 : 0.042;
      this.addShake(hit.heavy ? 11 : 4.5);
      this.vfx.spawnHitSparks(impactX, impactY, hit.color || attacker.config.palette.accent, hit.heavy ? 16 : 9, Boolean(hit.heavy));
      if (hit.callout) {
        this.vfx.spawnCallout(defender.x, defender.y - 160, hit.callout, hit.color || '#42f3ff', 1.1);
      }
    }

    if (hit.onConnect) {
      hit.onConnect(defender);
    }
  }

  handleRoundEnd(winnerSlot, titleText) {
    this.roundPhase = 'ko';
    this.phaseTimer = 2.6;
    this.slowmoTimer = 0.95;
    this.wins[winnerSlot]++;
    sound.playKO();
    this.addShake(20);
    this.vfx.triggerFlash('#ffffff', 0.6, false);

    const winner = this.fighters[winnerSlot];
    const loser = this.fighters[1 - winnerSlot];
    winner.state = 'victory';
    winner.stateTime = 0;
    winner.activeHitbox = null;
    if (loser.hp <= 0) {
      loser.state = 'ko';
      loser.stateTime = 0;
      loser.activeHitbox = null;
    }

    this.ui.onRoundBanner(titleText, `${winner.config.name} 拿下本回合！`);
    this.ui.onHudUpdate(this.getHudSnapshot());
  }

  updateCamera(dt) {
    const [p1, p2] = this.fighters;
    if (!p1 || !p2) return;

    const midX = (p1.x + p2.x) * 0.5;
    const dist = Math.abs(p1.x - p2.x);

    // Smooth Hades-like dynamic zoom based on fighter separation
    const baseScale = Math.min(this.viewWidth / 1280, this.viewHeight / 720);
    const dynamicZoom = Math.max(0.84, Math.min(1.16, 1.18 - (dist - 240) / 1450));
    const targetZoom = baseScale * dynamicZoom;

    const clampedX = Math.max(360, Math.min(1040, midX));
    const targetY = 408 - Math.max(0, GROUND_Y - Math.min(p1.y, p2.y)) * 0.18;

    const lerp = 1 - Math.pow(0.002, dt);
    this.camera.x += (clampedX - this.camera.x) * lerp;
    this.camera.y += (targetY - this.camera.y) * lerp;
    this.camera.zoom += (targetZoom - this.camera.zoom) * lerp;
  }

  render() {
    this.renderer.render(this.ctx, this.viewWidth, this.viewHeight, this);
  }

  getHudSnapshot() {
    return {
      roundNumber: this.roundNumber,
      roundTimer: Math.ceil(this.roundTimer),
      wins: [...this.wins],
      fighters: this.fighters.map((f) => ({
        charId: f.charId,
        name: f.config.name,
        enName: f.config.enName,
        faction: f.config.faction,
        portrait: f.config.portrait,
        hp: f.hp,
        displayHp: f.displayHp,
        maxHp: f.maxHp,
        energy: f.energy,
        guardHp: f.guardHp,
        comboDealt: f.comboDealt,
        sp1Ready: f.sp1Cooldown <= 0 && f.energy >= f.config.skills.special1.cost,
        sp2Ready: f.sp2Cooldown <= 0 && f.energy >= f.config.skills.special2.cost,
        ultReady: f.energy >= 100,
        skills: f.config.skills,
        accent: f.config.palette.accent,
        rimLight: f.config.palette.rimLight,
      })),
    };
  }
}
