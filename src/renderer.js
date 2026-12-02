// AAA Hades-Style 5-Pose Sprite Animation & Explicit Range Telegraph Renderer

import { CHARACTERS } from './data/characters.js';
import { GROUND_Y, STAGE_LEFT, STAGE_RIGHT } from './fighter.js';

const POSES = ['idle', 'run', 'run2', 'run3', 'attack', 'heavy', 'hurt'];
const RUN_CYCLE = ['run', 'run2', 'run3', 'run2'];

// Pixel-ruler calibrated heights & offsets (consistent head/torso scale across ALL 7 poses & ALL 4 fighters!)
const SPRITE_METRICS = {
  gojo: {
    idle:   { h: 274, offX: 0 },
    run:    { h: 142, offX: 12 },
    run2:   { h: 228, offX: 8 },
    run3:   { h: 144, offX: 12 },
    attack: { h: 158, offX: 44 },
    heavy:  { h: 286, offX: 24 },
    hurt:   { h: 224, offX: -14 },
  },
  yuji: {
    idle:   { h: 202, offX: 4 },
    run:    { h: 156, offX: 14 },
    run2:   { h: 214, offX: 8 },
    run3:   { h: 156, offX: 14 },
    attack: { h: 168, offX: 44 },
    heavy:  { h: 260, offX: 24 },
    hurt:   { h: 204, offX: -14 },
  },
  sukuna: {
    idle:   { h: 278, offX: 0 },
    run:    { h: 154, offX: 14 },
    run2:   { h: 172, offX: 10 },
    run3:   { h: 156, offX: 14 },
    attack: { h: 178, offX: 46 },
    heavy:  { h: 278, offX: 26 },
    hurt:   { h: 238, offX: -14 },
  },
  mahito: {
    idle:   { h: 222, offX: -4 },
    run:    { h: 156, offX: 14 },
    run2:   { h: 218, offX: 8 },
    run3:   { h: 156, offX: 14 },
    attack: { h: 174, offX: 52 },
    heavy:  { h: 252, offX: 26 },
    hurt:   { h: 220, offX: -14 },
  },
};

export class BattleRenderer {
  constructor() {
    this.arenaImg = new Image();
    this.arenaLoaded = false;
    this.arenaImg.onload = () => { this.arenaLoaded = true; };
    this.arenaImg.src = 'assets/arena_shibuya.png';

    this.sprites = {};
    this.tintCache = {};

    for (const [id, cfg] of Object.entries(CHARACTERS)) {
      this.sprites[id] = {};
      POSES.forEach((pose) => {
        const src = cfg.sprites[pose];
        if (!src) return;
        const img = new Image();
        img.onload = () => {
          this.sprites[id][pose] = img;
          this.tintCache[`${id}_${pose}_white`] = this._makeTintedCanvas(img, '#ffffff');
          this.tintCache[`${id}_${pose}_rim`] = this._makeTintedCanvas(img, cfg.palette.rimLight);
          this.tintCache[`${id}_${pose}_accent`] = this._makeTintedCanvas(img, cfg.palette.accent);
        };
        img.src = src;
      });
    }

    this.embers = Array.from({ length: 52 }, () => ({
      x: Math.random() * 1440,
      y: Math.random() * 680,
      vx: -16 - Math.random() * 28,
      vy: -14 - Math.random() * 30,
      size: 2.2 + Math.random() * 4.2,
      color: Math.random() < 0.55 ? '#ff543d' : Math.random() < 0.5 ? '#ffca64' : '#42f3ff',
      phase: Math.random() * Math.PI * 2,
    }));
  }

  _makeTintedCanvas(img, color) {
    const scale = 0.5;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  render(ctx, width, height, game) {
    const { fighters, vfx, camera, time, dt } = game;

    for (const e of this.embers) {
      e.x += e.vx * dt;
      e.y += e.vy * dt + Math.sin(time * 2.2 + e.phase) * 9 * dt;
      if (e.x < -30) e.x = 1450;
      if (e.y < -30) e.y = 660;
    }

    ctx.save();
    ctx.fillStyle = '#07050c';
    ctx.fillRect(0, 0, width, height);

    ctx.translate(width / 2 + camera.shakeX, height / 2 + camera.shakeY);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);

    // 1. Arena Background
    this.renderStage(ctx, time);

    if (vfx.activeDomain) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      vfx.renderDomainBackdrop(ctx, width, height, time);
      ctx.restore();
      this.renderDomainFloorOverlay(ctx, vfx.activeDomain.type, vfx.activeDomain.intensity);
    }

    // 2. Attack Range Telegraph Indicators (drawn cleanly on the ground & strike zone before/during blows!)
    for (const f of fighters) {
      if (f.attackTelegraph) {
        this.renderAttackTelegraph(ctx, f.attackTelegraph, time);
      }
    }

    // 3. Painted Silhouette Dash Afterimages
    for (const snap of vfx.afterimages) {
      const alpha = (snap.life / snap.maxLife) * 0.52;
      this.renderAfterimage(ctx, snap, alpha);
    }

    // 4. Fighters
    const sorted = [...fighters].sort((a, b) => (a.isAttacking() ? 1 : 0) - (b.isAttacking() ? 1 : 0));
    for (const f of sorted) {
      this.renderFighter(ctx, f, time);
    }

    // 5. World-space VFX (Strike Zones, Projectiles, Sparks, Callouts)
    vfx.renderWorldVfx(ctx);

    ctx.restore();

    this.renderVignette(ctx, width, height);
    vfx.renderScreenOverlay(ctx, width, height);
  }

  renderAttackTelegraph(ctx, tg, time) {
    const hw = tg.w / 2;
    const hh = tg.h / 2;
    const isWindup = tg.phase === 'windup';

    ctx.save();
    // Hades-style Crisp Ground Reach Bracket (exact horizontal attack reach on the stone floor!)
    const leftX = tg.x - hw;
    const rightX = tg.x + hw;
    const fillAlpha = isWindup ? 0.14 + tg.progress * 0.16 : 0.22;

    // Translucent danger/reach zone fill
    ctx.fillStyle = tg.color;
    ctx.globalAlpha = fillAlpha;
    ctx.fillRect(leftX, tg.y - hh, tg.w, tg.h);

    // Crisp corner L-brackets showing exact hitbox height & width!
    ctx.globalAlpha = isWindup ? 0.85 : 0.95;
    ctx.strokeStyle = tg.color;
    ctx.lineWidth = isWindup ? 3 : 3.5;
    const b = 18;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(leftX, tg.y - hh + b); ctx.lineTo(leftX, tg.y - hh); ctx.lineTo(leftX + b, tg.y - hh);
    // Top-right
    ctx.moveTo(rightX - b, tg.y - hh); ctx.lineTo(rightX, tg.y - hh); ctx.lineTo(rightX, tg.y - hh + b);
    // Bottom-left
    ctx.moveTo(leftX, tg.y + hh - b); ctx.lineTo(leftX, tg.y + hh); ctx.lineTo(leftX + b, tg.y + hh);
    // Bottom-right
    ctx.moveTo(rightX - b, tg.y + hh); ctx.lineTo(rightX, tg.y + hh); ctx.lineTo(rightX, tg.y + hh - b);
    ctx.stroke();

    // Ground Reach Gauge bar with animated charge fill during windup!
    ctx.fillStyle = '#07050c';
    ctx.fillRect(leftX - 2, GROUND_Y - 3, tg.w + 4, 10);
    ctx.fillStyle = tg.color;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(leftX, GROUND_Y - 1, tg.w, 6);

    ctx.globalAlpha = 0.95;
    const chargeW = tg.w * Math.min(1, tg.progress);
    const barStartX = tg.facing > 0 ? leftX : rightX - chargeW;
    ctx.fillRect(barStartX, GROUND_Y - 1, chargeW, 6);

    // Sharp forward chevron marker at maximum reach edge
    const tipX = tg.facing > 0 ? rightX : leftX;
    ctx.beginPath();
    ctx.moveTo(tipX, GROUND_Y - 9);
    ctx.lineTo(tipX + tg.facing * 12, GROUND_Y + 2);
    ctx.lineTo(tipX, GROUND_Y + 13);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#07050c';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.restore();
  }

  renderStage(ctx, time) {
    const left = -160;
    const top = -115;
    const stageW = 1720;
    const stageH = 905;

    if (this.arenaLoaded) {
      ctx.drawImage(this.arenaImg, left, top, stageW, stageH);
      const depthTint = ctx.createLinearGradient(0, top, 0, GROUND_Y + 180);
      depthTint.addColorStop(0, 'rgba(8, 5, 16, 0.28)');
      depthTint.addColorStop(0.55, 'rgba(8, 5, 16, 0.14)');
      depthTint.addColorStop(0.8, 'rgba(6, 4, 12, 0.24)');
      depthTint.addColorStop(1, 'rgba(5, 3, 10, 0.65)');
      ctx.fillStyle = depthTint;
      ctx.fillRect(left, top, stageW, stageH);
    } else {
      const sky = ctx.createLinearGradient(0, -100, 0, GROUND_Y + 180);
      sky.addColorStop(0, '#14081c');
      sky.addColorStop(0.7, '#280b1d');
      sky.addColorStop(1, '#08050e');
      ctx.fillStyle = sky;
      ctx.fillRect(left, top, stageW, stageH);
    }

    ctx.save();
    ctx.globalAlpha = 0.35;
    const floorGlow = ctx.createLinearGradient(STAGE_LEFT, GROUND_Y, STAGE_RIGHT, GROUND_Y);
    floorGlow.addColorStop(0, 'rgba(66, 243, 255, 0)');
    floorGlow.addColorStop(0.15, 'rgba(223, 177, 86, 0.6)');
    floorGlow.addColorStop(0.5, 'rgba(255, 56, 88, 0.45)');
    floorGlow.addColorStop(0.85, 'rgba(223, 177, 86, 0.6)');
    floorGlow.addColorStop(1, 'rgba(255, 56, 88, 0)');
    ctx.fillStyle = floorGlow;
    ctx.fillRect(STAGE_LEFT, GROUND_Y + 4, STAGE_RIGHT - STAGE_LEFT, 2);
    ctx.restore();

    for (const e of this.embers) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(time * 1.4 + e.phase);
      ctx.fillStyle = e.color;
      ctx.strokeStyle = '#07050c';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -e.size);
      ctx.lineTo(e.size * 0.55, 0);
      ctx.lineTo(0, e.size);
      ctx.lineTo(-e.size * 0.55, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  renderDomainFloorOverlay(ctx, domainType, intensity) {
    ctx.save();
    ctx.globalAlpha = intensity * 0.72;
    const floorGrad = ctx.createLinearGradient(0, GROUND_Y - 12, 0, GROUND_Y + 220);
    if (domainType === 'gojo') {
      floorGrad.addColorStop(0, 'rgba(14, 42, 82, 0.85)');
      floorGrad.addColorStop(1, 'rgba(3, 6, 18, 0.96)');
    } else if (domainType === 'sukuna') {
      floorGrad.addColorStop(0, 'rgba(48, 8, 16, 0.86)');
      floorGrad.addColorStop(1, 'rgba(8, 2, 4, 0.96)');
    } else if (domainType === 'mahito') {
      floorGrad.addColorStop(0, 'rgba(36, 14, 62, 0.86)');
      floorGrad.addColorStop(1, 'rgba(6, 3, 12, 0.96)');
    } else {
      floorGrad.addColorStop(0, 'rgba(30, 8, 18, 0.8)');
      floorGrad.addColorStop(1, 'rgba(6, 3, 10, 0.95)');
    }
    ctx.fillStyle = floorGrad;
    ctx.fillRect(-160, GROUND_Y - 6, 1720, 250);

    ctx.fillStyle =
      domainType === 'gojo' ? '#42f3ff' : domainType === 'sukuna' ? '#ff2442' : domainType === 'mahito' ? '#49f2b8' : '#ff3b4e';
    ctx.fillRect(STAGE_LEFT - 60, GROUND_Y - 2, STAGE_RIGHT - STAGE_LEFT + 120, 3);
    ctx.restore();
  }

  _selectPoseKey(state, stateTime, attackPhase, runCycleTime = 0) {
    if (state === 'hitstun' || state === 'knockdown' || state === 'ko') return 'hurt';
    if (state === 'run') {
      const idx = Math.floor(runCycleTime) % RUN_CYCLE.length;
      return RUN_CYCLE[idx < 0 ? 0 : idx];
    }
    if (state === 'dash') return 'run';
    if (state === 'jump') return 'run2';
    if (state === 'light2' || state === 'heavy' || state === 'special2') {
      return attackPhase === 'windup' ? 'idle' : 'heavy';
    }
    if (state === 'light1' || state === 'light3' || state === 'air_atk' || state === 'special1') {
      return attackPhase === 'windup' ? 'run2' : 'attack';
    }
    if (state === 'ultimate') {
      return stateTime > 0.7 ? 'heavy' : 'idle';
    }
    return 'idle';
  }

  _resolveSprite(charId, desiredPose) {
    const bank = this.sprites[charId];
    if (!bank) return { img: null, key: 'idle' };
    if (bank[desiredPose]) return { img: bank[desiredPose], key: desiredPose };
    if (desiredPose === 'heavy' && bank.attack) return { img: bank.attack, key: 'attack' };
    if (bank.idle) return { img: bank.idle, key: 'idle' };
    return { img: null, key: 'idle' };
  }

  renderAfterimage(ctx, snap, alpha) {
    const desired = this._selectPoseKey(snap.state, snap.stateTime || 0, 'active');
    const { key } = this._resolveSprite(snap.charId, desired);
    const tinted = this.tintCache[`${snap.charId}_${key}_rim`];
    if (!tinted) return;
    const m = (SPRITE_METRICS[snap.charId] || SPRITE_METRICS.gojo)[key];
    const h = m.h;
    const w = (tinted.width / tinted.height) * h;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(snap.x, snap.y);
    ctx.scale(snap.facing, 1);
    ctx.rotate(snap.state === 'dash' ? 0.14 : 0.04);
    ctx.drawImage(tinted, -w / 2 + m.offX, -h + 6, w, h);
    ctx.restore();
  }

  renderFighter(ctx, fighter, time) {
    const { x, y, facing, state, stateTime, attackPhase, charId, config, hitFlash, landingSquash, runCycleTime } = fighter;
    const p = config.palette;

    const desiredPose = this._selectPoseKey(state, stateTime, attackPhase, runCycleTime || 0);
    const { img, key } = this._resolveSprite(charId, desiredPose);
    const m = (SPRITE_METRICS[charId] || SPRITE_METRICS.gojo)[key];

    // 1. Ground Contact Shadow
    const heightAboveGround = Math.max(0, GROUND_Y - y);
    const shadowScale = Math.max(0.32, 1 - heightAboveGround / 440);
    ctx.save();
    ctx.translate(x, GROUND_Y + 6);
    ctx.scale(shadowScale, 0.22 * shadowScale);
    const shR = key === 'attack' ? 120 : key === 'heavy' ? 100 : 80;
    const shGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, shR);
    shGrad.addColorStop(0, 'rgba(3, 2, 7, 0.85)');
    shGrad.addColorStop(0.65, 'rgba(3, 2, 7, 0.45)');
    shGrad.addColorStop(1, 'rgba(3, 2, 7, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.arc(0, 0, shR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Cursed Energy Aura
    if (fighter.energy >= 100 || state === 'ultimate' || state === 'special1' || state === 'special2' || state === 'victory') {
      ctx.save();
      ctx.translate(x, y - 105);
      const pulse = 1 + Math.sin(time * 13) * 0.09;
      const auraR = (state === 'ultimate' ? 155 : 114) * pulse;
      const g = ctx.createRadialGradient(0, 0, 16, 0, 0, auraR);
      g.addColorStop(0, p.aura);
      g.addColorStop(0.6, p.aura.replace(/[\d.]+\)$/, '0.16)'));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. 3-Phase Dynamic Animation Squash, Stretch, Anticipation & Snap!
    let scaleX = 1;
    let scaleY = 1;
    let rot = 0;
    let offsetY = 0;
    let offsetX = m.offX;

    if (state === 'idle') {
      const b = Math.sin(time * 4.5 + fighter.slot * 1.7);
      scaleY = 1 + b * 0.022;
      scaleX = 1 - b * 0.014;
      if (landingSquash > 0) {
        const sq = landingSquash / 0.14;
        scaleY -= sq * 0.12;
        scaleX += sq * 0.12;
      }
    } else if (state === 'run') {
      const beat = Math.floor(runCycleTime || 0) % 4;
      const movingForward = Math.sign(fighter.vx || facing) === facing;
      // Extended flight frames (run/run3) lift slightly off floor; passing contact frame (run2) plants firm!
      offsetY = beat === 0 || beat === 2 ? -7 : 0;
      rot = movingForward ? (beat === 1 || beat === 3 ? 0.04 : 0.08) : -0.07;
      scaleX = beat === 0 || beat === 2 ? 1.03 : 0.99;
      scaleY = beat === 0 || beat === 2 ? 0.98 : 1.02;
    } else if (state === 'jump') {
      rot = fighter.vy < 0 ? -0.08 : 0.1;
      scaleY = fighter.vy < 0 ? 1.05 : 0.97;
      scaleX = fighter.vy < 0 ? 0.95 : 1.03;
    } else if (state === 'dash') {
      rot = 0.12;
      scaleX = 1.12;
      scaleY = 0.91;
      offsetX += 10;
    } else if (state === 'guard') {
      rot = -0.08;
      scaleY = 0.95;
      scaleX = 1.04;
    } else if (fighter.isAttacking()) {
      if (attackPhase === 'windup') {
        rot = -0.1;
        scaleX = 0.94;
        scaleY = 1.05;
        offsetX -= 12;
      } else if (attackPhase === 'active') {
        // Keep exact sprite anchor aligned 1:1 with gameplay hitbox!
        const snapBoost = stateTime < 0.13 ? 1.05 : 1.0;
        scaleX = snapBoost;
        scaleY = 1 / Math.sqrt(snapBoost);
        rot = 0;
      } else {
        scaleX = 0.99;
        scaleY = 1.01;
      }
      if (state === 'ultimate' && key === 'idle') {
        offsetY = -14 + Math.sin(time * 12) * 5;
        scaleX = 1.04;
        scaleY = 1.04;
      }
    } else if (state === 'hitstun') {
      rot = -0.12;
      offsetX -= 10 + (Math.random() - 0.5) * 12;
      scaleX = 0.93;
      scaleY = 1.06;
    } else if (state === 'knockdown' || state === 'ko') {
      rot = -1.25;
      offsetY = -20;
    } else if (state === 'victory') {
      const b = Math.sin(time * 3.5);
      scaleY = 1.03 + b * 0.016;
      scaleX = 1.03 - b * 0.012;
    }

    ctx.save();
    ctx.translate(x, y + offsetY);
    ctx.scale(facing, 1);
    ctx.rotate(rot);
    ctx.scale(scaleX, scaleY);

    if (img) {
      const targetH = m.h;
      const targetW = (img.naturalWidth / img.naturalHeight) * targetH;
      const drawX = -targetW / 2 + offsetX;
      const drawY = -targetH + 6;

      ctx.save();
      ctx.shadowColor = state === 'ultimate' || fighter.energy >= 100 ? p.accent : p.rimLight;
      ctx.shadowBlur = state === 'ultimate' ? 28 : attackPhase === 'active' ? 16 : fighter.energy >= 100 ? 18 : 8;
      ctx.drawImage(img, drawX, drawY, targetW, targetH);
      ctx.restore();

      if (hitFlash > 0) {
        const whiteImg = this.tintCache[`${charId}_${key}_white`];
        if (whiteImg) {
          ctx.save();
          ctx.globalAlpha = Math.min(0.82, hitFlash * 5.8);
          ctx.drawImage(whiteImg, drawX, drawY, targetW, targetH);
          ctx.restore();
        }
      }
    }

    // 4. Hades Hexagonal Guard / Perfect Parry Barrier
    if (state === 'guard') {
      ctx.save();
      ctx.translate(66, -110);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        const rx = Math.cos(a) * 54;
        const ry = Math.sin(a) * 86;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fillStyle = fighter.parryWindow > 0 ? 'rgba(255, 224, 102, 0.36)' : 'rgba(66, 243, 255, 0.18)';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#07050c';
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.strokeStyle = fighter.parryWindow > 0 ? '#ffe066' : p.rimLight;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  renderVignette(ctx, w, h) {
    const v = ctx.createRadialGradient(w / 2, h / 2, w * 0.35, w / 2, h / 2, w * 0.74);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(5, 3, 10, 0.52)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  }
}
