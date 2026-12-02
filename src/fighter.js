// Fighter entity with 5-pose states, input buffering, gatling hit-cancels, 3-phase attack feel, and explicit range telegraphs

import { CHARACTERS } from './data/characters.js';
import { sound } from './audio.js';

export const STAGE_LEFT = 85;
export const STAGE_RIGHT = 1315;
export const GROUND_Y = 610;
const GRAVITY = 2250;

export class Fighter {
  constructor(slot, charId, startX, facing) {
    this.slot = slot; // 0 = P1, 1 = P2
    this.charId = charId;
    this.config = CHARACTERS[charId];
    this.reset(startX, facing);
  }

  reset(startX, facing) {
    const st = this.config.stats;
    this.x = startX;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 right, -1 left
    this.grounded = true;

    this.maxHp = st.maxHp;
    this.hp = st.maxHp;
    this.displayHp = st.maxHp;
    this.energy = 35;
    this.guardHp = 100;

    this.state = 'idle';
    // idle | run | jump | dash | guard | light1 | light2 | light3 | heavy | air_atk | special1 | special2 | ultimate | hitstun | knockdown | ko | victory
    this.stateTime = 0;
    this.stateDuration = 0;
    this.attackPhase = 'none'; // 'windup' | 'active' | 'recovery'
    this.snapTriggered = false;

    this.comboStep = 0;
    this.hitHasConnected = false;
    this.activeHitbox = null;
    this.attackTelegraph = null; // Exact visual range indicator synced to hitbox!

    // Input buffer (160ms) for ultra-fluid combos & cancels
    this.bufferedAction = null;
    this.bufferTimer = 0;

    this.invulnTimer = 0;
    this.parryWindow = 0;
    this.dashCooldown = 0;
    this.sp1Cooldown = 0;
    this.sp2Cooldown = 0;
    this.hitFlash = 0;
    this.landingSquash = 0;
    this.stepDustTimer = 0;
    this.runCycleTime = 0;
    this.lastRunBeat = -1;
    this.comboCountTaken = 0;
    this.comboDealt = 0;
    this.comboDealtTimer = 0;

    this.ultPhase = 0;
    this.ultTarget = null;
    this.animTime = Math.random() * 10;
  }

  isAttacking() {
    return (
      this.state === 'light1' ||
      this.state === 'light2' ||
      this.state === 'light3' ||
      this.state === 'heavy' ||
      this.state === 'air_atk' ||
      this.state === 'special1' ||
      this.state === 'special2' ||
      this.state === 'ultimate'
    );
  }

  gainEnergy(amount) {
    this.energy = Math.min(100, Math.max(0, this.energy + amount));
  }

  _captureBuffer(input) {
    if (!input) return;
    if (input.ultimatePressed) { this.bufferedAction = 'ultimate'; this.bufferTimer = 0.18; }
    else if (input.special2Pressed) { this.bufferedAction = 'special2'; this.bufferTimer = 0.16; }
    else if (input.special1Pressed) { this.bufferedAction = 'special1'; this.bufferTimer = 0.16; }
    else if (input.heavyPressed) { this.bufferedAction = 'heavy'; this.bufferTimer = 0.16; }
    else if (input.lightPressed) { this.bufferedAction = 'light'; this.bufferTimer = 0.16; }
    else if (input.dashPressed) { this.bufferedAction = 'dash'; this.bufferTimer = 0.15; }
    else if (input.jumpPressed) { this.bufferedAction = 'jump'; this.bufferTimer = 0.14; }
  }

  _consumeBuffer() {
    const act = this.bufferedAction;
    this.bufferedAction = null;
    this.bufferTimer = 0;
    return act;
  }

  update(dt, input, opponent, vfx, gameCallbacks) {
    this.animTime += dt;
    this.stateTime += dt;
    this.attackTelegraph = null;

    if (this.displayHp > this.hp) {
      this.displayHp = Math.max(this.hp, this.displayHp - dt * 260);
    } else {
      this.displayHp = this.hp;
    }

    if (this.bufferTimer > 0) {
      this.bufferTimer -= dt;
      if (this.bufferTimer <= 0) this.bufferedAction = null;
    }
    this._captureBuffer(input);

    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.parryWindow > 0) this.parryWindow -= dt;
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.sp1Cooldown > 0) this.sp1Cooldown -= dt;
    if (this.sp2Cooldown > 0) this.sp2Cooldown -= dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.landingSquash > 0) this.landingSquash -= dt;
    if (this.stepDustTimer > 0) this.stepDustTimer -= dt;
    if (this.comboDealtTimer > 0) {
      this.comboDealtTimer -= dt;
      if (this.comboDealtTimer <= 0) this.comboDealt = 0;
    }

    if (this.state !== 'guard' && this.guardHp < 100) {
      this.guardHp = Math.min(100, this.guardHp + dt * 17);
    }
    if (this.hp > 0 && this.state !== 'ultimate' && this.state !== 'ko' && this.state !== 'victory') {
      this.gainEnergy(dt * 2.4);
    }

    // Auto face opponent in neutral
    if ((this.state === 'idle' || this.state === 'run' || this.state === 'guard') && opponent) {
      const dx = opponent.x - this.x;
      if (Math.abs(dx) > 12) this.facing = dx >= 0 ? 1 : -1;
    }

    if (this.state === 'ko' || this.state === 'victory') {
      this.applyPhysics(dt, vfx);
      return;
    }

    if (this.state === 'hitstun') {
      if (this.stateTime >= this.stateDuration) {
        this.state = this.grounded ? 'idle' : 'jump';
        this.stateTime = 0;
        this.comboCountTaken = 0;
      }
      this.applyPhysics(dt, vfx);
      return;
    }

    if (this.state === 'knockdown') {
      if (this.grounded && this.stateTime >= this.stateDuration) {
        this.state = 'idle';
        this.stateTime = 0;
        this.invulnTimer = 0.45;
        this.comboCountTaken = 0;
      }
      this.applyPhysics(dt, vfx);
      return;
    }

    if (this.state === 'dash') {
      if (Math.floor(this.stateTime * 42) !== Math.floor((this.stateTime - dt) * 42)) {
        vfx.spawnAfterimage(this, this.config.palette.rimLight);
      }
      // Dash-cancel into attacks after 95ms for hyper-responsive rushdown!
      if (this.stateTime >= 0.095 && this.bufferedAction && this.bufferedAction !== 'dash') {
        if (this._tryExecuteAction(this.bufferedAction, input, opponent, vfx, gameCallbacks)) {
          this._consumeBuffer();
          return;
        }
      }
      if (this.stateTime >= this.stateDuration) {
        this.vx *= 0.42;
        this.state = this.grounded ? 'idle' : 'jump';
        this.stateTime = 0;
      }
      this.applyPhysics(dt, vfx);
      return;
    }

    if (this.isAttacking()) {
      this.updateAttackState(dt, input, opponent, vfx, gameCallbacks);
      this.applyPhysics(dt, vfx);
      return;
    }

    // Neutral state — process buffered actions first for zero dropped inputs!
    if (this.bufferedAction) {
      if (this._tryExecuteAction(this.bufferedAction, input, opponent, vfx, gameCallbacks)) {
        this._consumeBuffer();
        return;
      }
    }

    if (input) {
      // Guard
      const wantsGuard = input.guard && this.grounded;
      if (wantsGuard) {
        if (this.state !== 'guard') {
          this.state = 'guard';
          this.stateTime = 0;
          this.parryWindow = 0.17;
        }
        this.vx *= Math.pow(0.01, dt);
        this.applyPhysics(dt, vfx);
        return;
      } else if (this.state === 'guard') {
        this.state = 'idle';
        this.stateTime = 0;
      }

      // Responsive, athletic horizontal movement with distance-synced 4-beat footstep cycle
      const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const maxSpeed = this.config.stats.speed * 1.12;
      if (moveDir !== 0) {
        const targetVx = moveDir * maxSpeed;
        const accel = this.grounded ? 16 : 9;
        this.vx += (targetVx - this.vx) * Math.min(1, accel * dt);
        if (this.grounded) {
          this.state = 'run';
          // Advance footwork cycle based on real ground speed (~10 beats/sec at full sprint)
          this.runCycleTime += (Math.abs(this.vx) / maxSpeed) * dt * 10.5;
          const beat = Math.floor(this.runCycleTime) % 4;
          // Emit crisp footstep dust precisely on contact beats (1 and 3 = run2 foot plant!)
          if ((beat === 1 || beat === 3) && beat !== this.lastRunBeat) {
            this.lastRunBeat = beat;
            vfx.spawnGroundDust(this.x - moveDir * 16, GROUND_Y, -moveDir, 4, this.config.palette.rimLight);
          } else if (beat === 0 || beat === 2) {
            this.lastRunBeat = beat;
          }
        }
      } else {
        const decel = this.grounded ? 18 : 3.5;
        this.vx += (0 - this.vx) * Math.min(1, decel * dt);
        if (Math.abs(this.vx) < 14) this.vx = 0;
        if (this.grounded) this.state = 'idle';
      }
    }

    this.applyPhysics(dt, vfx);
  }

  _tryExecuteAction(action, input, opponent, vfx, gameCallbacks) {
    if (action === 'ultimate' && this.energy >= 100 && this.grounded) {
      this.startUltimate(opponent, vfx, gameCallbacks);
      return true;
    }
    if (action === 'special2' && this.sp2Cooldown <= 0 && this.energy >= this.config.skills.special2.cost) {
      this.startSpecial2(opponent, vfx);
      return true;
    }
    if (action === 'special1' && this.sp1Cooldown <= 0 && this.energy >= this.config.skills.special1.cost) {
      this.startSpecial1(opponent, vfx);
      return true;
    }
    if (action === 'dash' && this.dashCooldown <= 0) {
      this.startDash(input, vfx);
      return true;
    }
    if (action === 'heavy') {
      if (!this.grounded) this.startAirAttack(vfx);
      else this.startHeavy(opponent, vfx);
      return true;
    }
    if (action === 'light') {
      if (!this.grounded) this.startAirAttack(vfx);
      else this.startLightCombo(1, opponent, vfx);
      return true;
    }
    if (action === 'jump' && this.grounded) {
      this.vy = this.config.stats.jumpVel;
      this.grounded = false;
      this.state = 'jump';
      this.stateTime = 0;
      vfx.spawnGroundDust(this.x, GROUND_Y, 0, 7, this.config.palette.rimLight);
      return true;
    }
    return false;
  }

  applyPhysics(dt, vfx) {
    if (!this.grounded) {
      this.vy += GRAVITY * dt;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.y >= GROUND_Y) {
      this.y = GROUND_Y;
      const impactVy = this.vy;
      this.vy = 0;
      if (!this.grounded) {
        this.grounded = true;
        this.landingSquash = 0.14;
        if (vfx && impactVy > 220) {
          vfx.spawnGroundDust(this.x, GROUND_Y, 0, 7, this.config.palette.rimLight);
        }
        if (this.state === 'jump' || this.state === 'air_atk') {
          this.state = 'idle';
          this.stateTime = 0;
          this.activeHitbox = null;
        }
      }
    }

    if (this.x < STAGE_LEFT) {
      this.x = STAGE_LEFT;
      if (this.vx < 0) this.vx = 0;
    } else if (this.x > STAGE_RIGHT) {
      this.x = STAGE_RIGHT;
      if (this.vx > 0) this.vx = 0;
    }

    // Crisp ground friction during attacks/hitstun
    if (this.grounded && (this.isAttacking() || this.state === 'hitstun' || this.state === 'knockdown' || this.state === 'ko')) {
      this.vx *= Math.pow(0.04, dt);
      if (Math.abs(this.vx) < 8) this.vx = 0;
    }
  }

  startDash(input, vfx) {
    let dir = input ? (input.right ? 1 : 0) - (input.left ? 1 : 0) : 0;
    if (dir === 0) dir = this.facing;
    this.facing = dir;
    this.state = 'dash';
    this.stateTime = 0;
    this.stateDuration = 0.21;
    this.invulnTimer = 0.18;
    this.dashCooldown = 0.36;
    this.vx = dir * 1020;
    this.vy = Math.min(0, this.vy);
    sound.playDash();
    vfx.spawnAfterimage(this, this.config.palette.rimLight);
    vfx.spawnGroundDust(this.x - dir * 20, this.y, -dir, 8, this.config.palette.accent);
  }

  startLightCombo(step, opponent, vfx) {
    if (opponent && Math.abs(opponent.x - this.x) > 10) {
      this.facing = opponent.x >= this.x ? 1 : -1;
    }
    this.state = `light${step}`;
    this.stateTime = 0;
    this.comboStep = step;
    this.hitHasConnected = false;
    this.snapTriggered = false;
    this.activeHitbox = null;
    this.attackPhase = 'windup';
    this.stateDuration = step === 3 ? 0.38 : 0.27;
    this.vx = this.facing * (step === 3 ? 110 : 80);
  }

  startHeavy(opponent, vfx) {
    if (opponent && Math.abs(opponent.x - this.x) > 10) {
      this.facing = opponent.x >= this.x ? 1 : -1;
    }
    this.state = 'heavy';
    this.stateTime = 0;
    this.hitHasConnected = false;
    this.snapTriggered = false;
    this.activeHitbox = null;
    this.attackPhase = 'windup';
    this.stateDuration = 0.48;
    this.vx = -this.facing * 60; // slight pullback anticipation before explosive snap!
  }

  startAirAttack(vfx) {
    this.state = 'air_atk';
    this.stateTime = 0;
    this.hitHasConnected = false;
    this.snapTriggered = false;
    this.activeHitbox = null;
    this.attackPhase = 'windup';
    this.stateDuration = 0.32;
  }

  startSpecial1(opponent, vfx) {
    const sk = this.config.skills.special1;
    this.energy = Math.max(0, this.energy - sk.cost);
    this.sp1Cooldown = sk.cooldown;
    this.state = 'special1';
    this.stateTime = 0;
    this.hitHasConnected = false;
    this.snapTriggered = false;
    this.activeHitbox = null;
    this.attackPhase = 'windup';
    this.stateDuration = 0.44;
    if (opponent) this.facing = opponent.x >= this.x ? 1 : -1;
    this.vx = this.facing * 120;
    sound.playSpecial(this.charId === 'gojo' ? 520 : this.charId === 'sukuna' ? 320 : 420);
    vfx.spawnCallout(this.x, this.y - 215, sk.name, this.config.palette.rimLight, 0.9);
    vfx.spawnGroundDust(this.x, this.y, -this.facing, 7, this.config.palette.accent);
  }

  startSpecial2(opponent, vfx) {
    const sk = this.config.skills.special2;
    this.energy = Math.max(0, this.energy - sk.cost);
    this.sp2Cooldown = sk.cooldown;
    this.state = 'special2';
    this.stateTime = 0;
    this.hitHasConnected = false;
    this.snapTriggered = false;
    this.activeHitbox = null;
    this.attackPhase = 'windup';
    this.stateDuration = 0.54;
    if (opponent) this.facing = opponent.x >= this.x ? 1 : -1;
    sound.playSpecial(this.charId === 'gojo' ? 680 : 380);
    vfx.spawnCallout(this.x, this.y - 215, sk.name, this.config.palette.accent, 0.95);

    if (this.charId === 'yuji' || this.charId === 'mahito') {
      this.vx = this.facing * 940;
      this.invulnTimer = 0.16;
      vfx.spawnGroundDust(this.x, this.y, -this.facing, 10, this.config.palette.accent);
    } else if (this.charId === 'sukuna' && opponent) {
      vfx.spawnAfterimage(this, '#ff2442');
      const dist = Math.min(280, Math.max(0, Math.abs(opponent.x - this.x) - 95));
      this.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, this.x + this.facing * dist));
      vfx.spawnAfterimage(this, '#ff2442');
      vfx.spawnGroundDust(this.x, this.y, -this.facing, 9, '#ff2442');
    }
  }

  startUltimate(opponent, vfx, gameCallbacks) {
    this.energy = 0;
    this.state = 'ultimate';
    this.stateTime = 0;
    this.stateDuration = 2.05;
    this.attackPhase = 'windup';
    this.ultPhase = 0;
    this.ultTarget = opponent;
    this.invulnTimer = 2.0;
    this.vx = 0;
    if (opponent) this.facing = opponent.x >= this.x ? 1 : -1;

    sound.playDomainExpansion();
    vfx.activateDomain(this.slot, this.charId, 5.2);
    vfx.triggerFlash(this.config.palette.accent, 0.55, false);

    if (gameCallbacks?.onDomainCutIn) {
      gameCallbacks.onDomainCutIn(this);
    }
  }

  _getSpriteMatchedBox(poseType, extraReach = 0) {
    const r = this.config.reach?.[poseType] || { start: 50, end: 200, yOff: 105, h: 120 };
    const start = r.start;
    const end = r.end + extraReach;
    const w = end - start;
    const cx = this.x + this.facing * ((start + end) * 0.5);
    const cy = this.y - r.yOff;
    return { x: cx, y: cy, w, h: r.h };
  }

  updateAttackState(dt, input, opponent, vfx, gameCallbacks) {
    const p = this.config.palette;
    this.activeHitbox = null;

    // 1. LIGHT 1 / 2 / 3 GATLING COMBO — 1:1 synced to actual attack / heavy sprite visual reach!
    if (this.state === 'light1' || this.state === 'light2' || this.state === 'light3') {
      const step = this.comboStep;
      const windup = step === 3 ? 0.08 : 0.055;
      const activeEnd = step === 3 ? 0.24 : 0.18;
      // light1 & light3 use 'attack' horizontal lunge sprite; light2 uses 'heavy' rising sweep sprite
      const poseType = step === 2 ? 'heavy' : 'attack';
      const box = this._getSpriteMatchedBox(poseType, step === 3 ? 10 : 0);
      const color = step === 3 ? p.accent : p.rimLight;
      const kind = step === 2 ? 'upper_arc' : step === 3 ? 'heavy_arc' : 'edge_slash';

      if (this.stateTime < windup) {
        this.attackPhase = 'windup';
        this.attackTelegraph = {
          ...box, facing: this.facing, color, phase: 'windup',
          progress: this.stateTime / windup, kind,
        };
      } else if (this.stateTime <= activeEnd) {
        this.attackPhase = 'active';
        if (!this.snapTriggered) {
          this.snapTriggered = true;
          this.vx = this.facing * (step === 3 ? 420 : 240);
          sound.playSlash();
          vfx.spawnGroundDust(this.x - this.facing * 20, this.y, -this.facing, step === 3 ? 7 : 4, color);
          vfx.spawnStrikeZone({
            ...box, facing: this.facing, color, kind, life: 0.18,
          });
        }
        this.attackTelegraph = {
          ...box, facing: this.facing, color, phase: 'active', progress: 1, kind,
        };
        if (!this.hitHasConnected) {
          this.activeHitbox = {
            ...box,
            damage: (step === 3 ? 68 : step === 2 ? 44 : 34) * this.config.stats.power,
            knockX: this.facing * (step === 3 ? 450 : 160),
            knockY: step === 3 ? -340 : -50,
            hitstun: step === 3 ? 0.44 : 0.3,
            heavy: step === 3,
            knockdown: step === 3,
            isBlackFlash: this.charId === 'yuji' && step === 3 && Math.random() < 0.48,
            energyGain: 10,
            color,
          };
        }
      } else {
        this.attackPhase = 'recovery';
      }

      // Fluid Gatling & Hit-Cancel Window!
      const canCancel = this.stateTime >= activeEnd - 0.04 || (this.hitHasConnected && this.stateTime >= windup + 0.04);
      if (canCancel && this.bufferedAction) {
        const act = this.bufferedAction;
        if (act === 'light' && step < 3) {
          this._consumeBuffer();
          this.startLightCombo(step + 1, opponent, vfx);
          return;
        }
        if (act === 'heavy' || act === 'special1' || act === 'special2' || act === 'ultimate' || act === 'dash') {
          if (this._tryExecuteAction(act, input, opponent, vfx, gameCallbacks)) {
            this._consumeBuffer();
            return;
          }
        }
      }
    }

    // 2. HEAVY LAUNCHER ATTACK — 1:1 synced to 'heavy' sprite overhead/rising reach!
    else if (this.state === 'heavy') {
      const windup = 0.125;
      const activeEnd = 0.30;
      const box = this._getSpriteMatchedBox('heavy', 12);

      if (this.stateTime < windup) {
        this.attackPhase = 'windup';
        this.attackTelegraph = {
          ...box, facing: this.facing, color: p.accent, phase: 'windup',
          progress: this.stateTime / windup, kind: 'upper_arc',
        };
      } else if (this.stateTime <= activeEnd) {
        this.attackPhase = 'active';
        if (!this.snapTriggered) {
          this.snapTriggered = true;
          this.vx = this.facing * 440;
          sound.playSlash();
          vfx.spawnAfterimage(this, p.accent);
          vfx.spawnGroundDust(this.x - this.facing * 24, this.y, -this.facing, 10, p.accent);
          vfx.spawnStrikeZone({
            ...box, facing: this.facing, color: p.accent, kind: 'upper_arc', life: 0.24,
          });
        }
        this.attackTelegraph = {
          ...box, facing: this.facing, color: p.accent, phase: 'active', progress: 1, kind: 'upper_arc',
        };
        if (!this.hitHasConnected) {
          this.activeHitbox = {
            ...box,
            damage: 86 * this.config.stats.power,
            knockX: this.facing * 540,
            knockY: -470,
            hitstun: 0.5,
            heavy: true,
            knockdown: true,
            guardDamage: 38,
            isBlackFlash: this.charId === 'yuji' && Math.random() < 0.4,
            energyGain: 15,
            color: p.accent,
          };
        }
      } else {
        this.attackPhase = 'recovery';
      }

      if ((this.hitHasConnected && this.stateTime >= windup + 0.05) && this.bufferedAction) {
        const act = this.bufferedAction;
        if (act === 'special1' || act === 'special2' || act === 'ultimate' || act === 'dash') {
          if (this._tryExecuteAction(act, input, opponent, vfx, gameCallbacks)) {
            this._consumeBuffer();
            return;
          }
        }
      }
    }

    // 3. AIR ATTACK — synced to 'attack' lunge reach!
    else if (this.state === 'air_atk') {
      const windup = 0.06;
      const activeEnd = 0.24;
      const box = this._getSpriteMatchedBox('attack', 0);

      if (this.stateTime < windup) {
        this.attackPhase = 'windup';
      } else if (this.stateTime <= activeEnd) {
        this.attackPhase = 'active';
        if (!this.snapTriggered) {
          this.snapTriggered = true;
          sound.playSlash();
          vfx.spawnStrikeZone({
            ...box, facing: this.facing, color: p.rimLight, kind: 'edge_slash', life: 0.2,
          });
        }
        this.attackTelegraph = {
          ...box, facing: this.facing, color: p.rimLight, phase: 'active', progress: 1, kind: 'edge_slash',
        };
        if (!this.hitHasConnected) {
          this.activeHitbox = {
            ...box,
            damage: 54 * this.config.stats.power,
            knockX: this.facing * 260,
            knockY: 180,
            hitstun: 0.36,
            heavy: false,
            energyGain: 10,
            color: p.rimLight,
          };
        }
      } else {
        this.attackPhase = 'recovery';
      }
    }

    // 4. SPECIAL 1 / SPECIAL 2 / ULTIMATE
    else if (this.state === 'special1') {
      this.handleSpecial1Frames(vfx);
    } else if (this.state === 'special2') {
      this.handleSpecial2Frames(vfx);
    } else if (this.state === 'ultimate') {
      this.handleUltimateFrames(dt, opponent, vfx, gameCallbacks);
    }

    if (this.stateTime >= this.stateDuration) {
      this.activeHitbox = null;
      this.attackTelegraph = null;
      this.attackPhase = 'none';
      this.state = this.grounded ? 'idle' : 'jump';
      this.stateTime = 0;
    }
  }

  handleSpecial1Frames(vfx) {
    const p = this.config.palette;
    if (this.charId === 'gojo') {
      this.attackPhase = this.stateTime < 0.13 ? 'windup' : this.stateTime < 0.32 ? 'active' : 'recovery';
      if (!this.hitHasConnected && this.stateTime >= 0.13) {
        this.hitHasConnected = true;
        vfx.spawnProjectile({
          ownerSlot: this.slot,
          kind: 'blue_orb',
          x: this.x + this.facing * 92,
          y: this.y - 108,
          vx: this.facing * 440,
          vy: 0,
          radius: 38,
          life: 1.5,
          piercing: true,
          multiHitInterval: 0.24,
          pullStrength: 1450,
          pullRadius: 290,
          explodeOnEnd: true,
          damage: 34 * this.config.stats.power,
          knockX: this.facing * 110,
          knockY: -120,
          hitstun: 0.32,
          heavy: false,
          color: '#28e7ff',
        });
      }
    } else if (this.charId === 'yuji') {
      const windup = 0.09;
      const activeEnd = 0.26;
      const box = this._getSpriteMatchedBox('attack', 14);
      if (this.stateTime < windup) {
        this.attackPhase = 'windup';
        this.attackTelegraph = {
          ...box, facing: this.facing,
          color: '#32e0ff', phase: 'windup', progress: this.stateTime / windup, kind: 'edge_slash',
        };
      } else if (this.stateTime <= activeEnd) {
        this.attackPhase = 'active';
        if (!this.snapTriggered) {
          this.snapTriggered = true;
          this.vx = this.facing * 480;
          sound.playSlash();
          vfx.spawnStrikeZone({
            ...box, facing: this.facing,
            color: '#32e0ff', kind: 'edge_slash', life: 0.22,
          });
        }
        this.attackTelegraph = {
          ...box, facing: this.facing,
          color: '#32e0ff', phase: 'active', progress: 1, kind: 'edge_slash',
        };
        if (!this.hitHasConnected) {
          this.activeHitbox = {
            ...box,
            damage: 58 * this.config.stats.power,
            knockX: this.facing * 190,
            knockY: -80,
            hitstun: 0.38,
            heavy: true,
            color: '#32e0ff',
            onConnect: (target) => {
              vfx.spawnProjectile({
                ownerSlot: this.slot,
                kind: 'delayed_burst',
                behavior: 'delayed_burst',
                x: target.x,
                y: target.y - 98,
                vx: 0,
                vy: 0,
                radius: 92,
                life: 0.44,
                maxLife: 0.44,
                damage: 76 * this.config.stats.power,
                knockX: this.facing * 480,
                knockY: -340,
                hitstun: 0.48,
                heavy: true,
                knockdown: true,
                color: '#32e0ff',
                callout: '径庭拳 · 二重冲击!',
              });
            },
          };
        }
      } else {
        this.attackPhase = 'recovery';
      }
    } else if (this.charId === 'sukuna') {
      this.attackPhase = this.stateTime < 0.12 ? 'windup' : this.stateTime < 0.3 ? 'active' : 'recovery';
      if (!this.hitHasConnected && this.stateTime >= 0.12) {
        this.hitHasConnected = true;
        sound.playSlash();
        vfx.spawnProjectile({
          ownerSlot: this.slot,
          kind: 'dismantle_slash',
          x: this.x + this.facing * 88,
          y: this.y - 106,
          vx: this.facing * 920,
          vy: 0,
          radius: 54,
          life: 1.1,
          piercing: false,
          damage: 78 * this.config.stats.power,
          knockX: this.facing * 380,
          knockY: -180,
          hitstun: 0.38,
          heavy: true,
          color: '#ff2442',
        });
      }
    } else if (this.charId === 'mahito') {
      this.attackPhase = this.stateTime < 0.13 ? 'windup' : this.stateTime < 0.32 ? 'active' : 'recovery';
      if (!this.hitHasConnected && this.stateTime >= 0.13) {
        this.hitHasConnected = true;
        sound.playSlash();
        vfx.spawnProjectile({
          ownerSlot: this.slot,
          kind: 'soul_whip',
          x: this.x + this.facing * 92,
          y: this.y - 102,
          vx: this.facing * 800,
          vy: 0,
          radius: 52,
          life: 0.65,
          piercing: true,
          damage: 76 * this.config.stats.power,
          knockX: this.facing * 340,
          knockY: -220,
          hitstun: 0.42,
          heavy: true,
          color: '#a84dff',
        });
      }
    }
  }

  handleSpecial2Frames(vfx) {
    if (this.charId === 'gojo') {
      this.attackPhase = this.stateTime < 0.17 ? 'windup' : this.stateTime < 0.36 ? 'active' : 'recovery';
      if (this.stateTime < 0.17) {
        this.attackTelegraph = {
          x: this.x + this.facing * 180, y: this.y - 108, w: 320, h: 90, facing: this.facing,
          color: '#ff2957', phase: 'windup', progress: this.stateTime / 0.17, kind: 'rush_lane',
        };
      }
      if (!this.hitHasConnected && this.stateTime >= 0.17) {
        this.hitHasConnected = true;
        vfx.triggerFlash('#ff2957', 0.25, false);
        vfx.spawnProjectile({
          ownerSlot: this.slot,
          kind: 'red_blast',
          x: this.x + this.facing * 92,
          y: this.y - 108,
          vx: this.facing * 1020,
          vy: 0,
          radius: 46,
          life: 1.0,
          piercing: false,
          explodeOnEnd: true,
          damage: 112 * this.config.stats.power,
          knockX: this.facing * 800,
          knockY: -400,
          hitstun: 0.58,
          heavy: true,
          knockdown: true,
          guardDamage: 48,
          color: '#ff2957',
        });
      }
    } else if (this.charId === 'yuji') {
      this.attackPhase = this.stateTime < 0.08 ? 'windup' : this.stateTime <= 0.35 ? 'active' : 'recovery';
      if (this.stateTime < 0.28) vfx.spawnAfterimage(this, '#ffaa3b');
      const hbX = this.x + this.facing * 82;
      const hbY = this.y - 106;
      const hbW = 165;
      const hbH = 128;
      if (this.stateTime >= 0.08 && this.stateTime <= 0.35) {
        if (!this.snapTriggered) {
          this.snapTriggered = true;
          vfx.spawnStrikeZone({
            x: hbX, y: hbY, w: hbW, h: hbH, facing: this.facing,
            color: '#ff3b4e', kind: 'upper_arc', life: 0.26,
          });
        }
        this.attackTelegraph = {
          x: hbX, y: hbY, w: hbW, h: hbH, facing: this.facing,
          color: '#ff3b4e', phase: 'active', progress: 1, kind: 'upper_arc',
        };
        if (!this.hitHasConnected) {
          this.activeHitbox = {
            x: hbX, y: hbY, w: hbW, h: hbH,
            damage: 98 * this.config.stats.power,
            knockX: this.facing * 440,
            knockY: -560,
            hitstun: 0.56,
            heavy: true,
            knockdown: true,
            isBlackFlash: Math.random() < 0.55,
            guardDamage: 42,
            color: '#ff3b4e',
          };
        }
      }
    } else if (this.charId === 'sukuna') {
      const windup = 0.11;
      const activeEnd = 0.36;
      const hbX = this.x + this.facing * 105;
      const hbY = this.y - 108;
      const hbW = 220;
      const hbH = 152;
      if (this.stateTime < windup) {
        this.attackPhase = 'windup';
        this.attackTelegraph = {
          x: hbX, y: hbY, w: hbW, h: hbH, facing: this.facing,
          color: '#ff2442', phase: 'windup', progress: this.stateTime / windup, kind: 'cleave_grid',
        };
      } else if (this.stateTime <= activeEnd) {
        this.attackPhase = 'active';
        if (!this.snapTriggered) {
          this.snapTriggered = true;
          sound.playSlash();
          vfx.spawnStrikeZone({
            x: hbX, y: hbY, w: hbW, h: hbH, facing: this.facing,
            color: '#ff2442', kind: 'cleave_grid', life: 0.28,
          });
        }
        this.attackTelegraph = {
          x: hbX, y: hbY, w: hbW, h: hbH, facing: this.facing,
          color: '#ff2442', phase: 'active', progress: 1, kind: 'cleave_grid',
        };
        if (!this.hitHasConnected) {
          this.activeHitbox = {
            x: hbX, y: hbY, w: hbW, h: hbH,
            damage: 116 * this.config.stats.power,
            knockX: this.facing * 540,
            knockY: -360,
            hitstun: 0.58,
            heavy: true,
            knockdown: true,
            guardDamage: 58,
            color: '#ff2442',
          };
        }
      } else {
        this.attackPhase = 'recovery';
      }
    } else if (this.charId === 'mahito') {
      this.attackPhase = this.stateTime < 0.08 ? 'windup' : this.stateTime <= 0.36 ? 'active' : 'recovery';
      if (this.stateTime < 0.3) vfx.spawnAfterimage(this, '#49f2b8');
      const hbX = this.x + this.facing * 86;
      const hbY = this.y - 102;
      const hbW = 185;
      const hbH = 132;
      if (this.stateTime >= 0.08 && this.stateTime <= 0.36) {
        if (!this.snapTriggered) {
          this.snapTriggered = true;
          vfx.spawnStrikeZone({
            x: hbX, y: hbY, w: hbW, h: hbH, facing: this.facing,
            color: '#49f2b8', kind: 'heavy_arc', life: 0.26,
          });
        }
        this.attackTelegraph = {
          x: hbX, y: hbY, w: hbW, h: hbH, facing: this.facing,
          color: '#49f2b8', phase: 'active', progress: 1, kind: 'heavy_arc',
        };
        if (!this.hitHasConnected) {
          this.activeHitbox = {
            x: hbX, y: hbY, w: hbW, h: hbH,
            damage: 106 * this.config.stats.power,
            knockX: this.facing * 600,
            knockY: -380,
            hitstun: 0.56,
            heavy: true,
            knockdown: true,
            guardDamage: 50,
            color: '#49f2b8',
          };
        }
      }
    }
  }

  handleUltimateFrames(dt, opponent, vfx, gameCallbacks) {
    this.attackPhase = this.stateTime < 0.75 ? 'windup' : 'active';
    if (!opponent || opponent.hp <= 0) return;

    if (this.charId === 'gojo') {
      if (this.ultPhase === 0 && this.stateTime >= 0.45) {
        this.ultPhase = 1;
        opponent.state = 'hitstun';
        opponent.stateTime = 0;
        opponent.stateDuration = 1.3;
        opponent.vx = 0;
        vfx.spawnCallout(opponent.x, opponent.y - 205, '无量信息 · 静止!', '#42f3ff', 1.05);
      }
      if (this.ultPhase === 1 && this.stateTime >= 0.95) {
        this.ultPhase = 2;
        sound.playBlackFlash();
        vfx.triggerFlash('#c44dff', 0.6, false);
        vfx.spawnCallout(this.x + this.facing * 100, this.y - 215, '虚式「茈」!!', '#e879f9', 1.4);
        vfx.spawnProjectile({
          ownerSlot: this.slot,
          kind: 'hollow_purple',
          x: this.x + this.facing * 110,
          y: this.y - 110,
          vx: this.facing * 940,
          vy: 0,
          radius: 88,
          life: 1.5,
          piercing: true,
          multiHitInterval: 0.16,
          unblockable: true,
          damage: 78 * this.config.stats.power,
          knockX: this.facing * 700,
          knockY: -440,
          hitstun: 0.7,
          heavy: true,
          knockdown: true,
          color: '#c44dff',
        });
      }
    } else if (this.charId === 'sukuna') {
      if (this.ultPhase < 5 && this.stateTime >= 0.35 + this.ultPhase * 0.16) {
        this.ultPhase++;
        sound.playSlash();
        vfx.spawnStrikeZone({
          x: opponent.x, y: opponent.y - 104, w: 220, h: 170, facing: this.ultPhase % 2 === 0 ? 1 : -1,
          color: '#ff2442', kind: 'cleave_grid', life: 0.22,
        });
        gameCallbacks?.onDirectHit(this, opponent, {
          damage: 34 * this.config.stats.power,
          knockX: this.facing * 40,
          knockY: -60,
          hitstun: 0.35,
          heavy: false,
          unblockable: true,
          color: '#ff2442',
        });
      }
      if (this.ultPhase === 5 && this.stateTime >= 1.3) {
        this.ultPhase = 6;
        sound.playBlackFlash();
        vfx.spawnCallout(this.x + this.facing * 95, this.y - 215, '灶「开」!!', '#ffb84d', 1.4);
        vfx.spawnProjectile({
          ownerSlot: this.slot,
          kind: 'fuga_arrow',
          x: this.x + this.facing * 100,
          y: this.y - 110,
          vx: this.facing * 1100,
          vy: 0,
          radius: 62,
          life: 1.2,
          piercing: false,
          unblockable: true,
          explodeOnEnd: true,
          damage: 148 * this.config.stats.power,
          knockX: this.facing * 860,
          knockY: -480,
          hitstun: 0.8,
          heavy: true,
          knockdown: true,
          color: '#ff7b1c',
        });
      }
    } else if (this.charId === 'yuji') {
      if (this.ultPhase < 4 && this.stateTime >= 0.35 + this.ultPhase * 0.32) {
        this.ultPhase++;
        const side = this.ultPhase % 2 === 1 ? -1 : 1;
        this.x = Math.max(STAGE_LEFT + 30, Math.min(STAGE_RIGHT - 30, opponent.x + side * 96));
        this.facing = opponent.x >= this.x ? 1 : -1;
        vfx.spawnAfterimage(this, '#ff2442');
        const isFinal = this.ultPhase === 4;
        gameCallbacks?.onDirectHit(this, opponent, {
          damage: (isFinal ? 118 : 58) * this.config.stats.power,
          knockX: this.facing * (isFinal ? 800 : 120),
          knockY: isFinal ? -500 : -110,
          hitstun: 0.55,
          heavy: true,
          knockdown: isFinal,
          isBlackFlash: true,
          unblockable: true,
          color: '#ff2442',
        });
      }
    } else if (this.charId === 'mahito') {
      if (this.ultPhase < 3 && this.stateTime >= 0.45 + this.ultPhase * 0.36) {
        this.ultPhase++;
        const isFinal = this.ultPhase === 3;
        sound.playBlackFlash();
        vfx.spawnHitSparks(opponent.x, opponent.y - 102, '#49f2b8', 24, true);
        vfx.spawnLightning(opponent.x - 100, opponent.y - 190, opponent.x + 100, opponent.y - 20, '#a84dff', '#49f2b8', 0.32, 6);
        vfx.spawnCallout(
          opponent.x,
          opponent.y - 205,
          isFinal ? '灵魂溃散!!' : '无为转变!',
          isFinal ? '#49f2b8' : '#c45cff',
          isFinal ? 1.4 : 1.05
        );
        gameCallbacks?.onDirectHit(this, opponent, {
          damage: (isFinal ? 142 : 76) * this.config.stats.power,
          knockX: this.facing * (isFinal ? 740 : 100),
          knockY: isFinal ? -480 : -140,
          hitstun: 0.65,
          heavy: true,
          knockdown: isFinal,
          unblockable: true,
          color: '#a84dff',
        });
      }
    }
  }
}
