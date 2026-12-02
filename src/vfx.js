// Hades-style ink-bordered VFX, exact-range Strike Zones, ground dust, projectiles, and Domain Expansions

import { GROUND_Y } from './fighter.js';

export class VfxSystem {
  constructor() {
    this.particles = [];
    this.slashes = [];
    this.strikeZones = [];
    this.rings = [];
    this.callouts = [];
    this.afterimages = [];
    this.projectiles = [];
    this.lightnings = [];
    this.screenFlash = { alpha: 0, color: '#ffffff', invert: false };
    this.activeDomain = null;
  }

  reset() {
    this.particles = [];
    this.slashes = [];
    this.strikeZones = [];
    this.rings = [];
    this.callouts = [];
    this.afterimages = [];
    this.projectiles = [];
    this.lightnings = [];
    this.screenFlash = { alpha: 0, color: '#ffffff', invert: false };
    this.activeDomain = null;
  }

  triggerFlash(color = '#ffffff', alpha = 0.55, invert = false) {
    this.screenFlash = { color, alpha, invert };
  }

  activateDomain(ownerId, type, duration = 5.5) {
    this.activeDomain = {
      ownerId,
      type,
      timer: duration,
      maxTimer: duration,
      intensity: 0,
    };
  }

  spawnGroundDust(x, y, dir = 0, count = 6, accentColor = '#dfb156') {
    for (let i = 0; i < count; i++) {
      const spread = dir === 0 ? (Math.random() - 0.5) * 260 : dir * (90 + Math.random() * 210);
      this.particles.push({
        x: x + (Math.random() - 0.5) * 24,
        y: y - 4 - Math.random() * 8,
        vx: spread,
        vy: -35 - Math.random() * 95,
        size: 5 + Math.random() * 7,
        color: i % 3 === 0 ? accentColor : '#d4c8dc',
        outline: '#07050c',
        life: 0.22 + Math.random() * 0.18,
        maxLife: 0.4,
        shape: 'shard',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        gravity: 260,
      });
    }
  }

  spawnStrikeZone(zone) {
    this.strikeZones.push({
      life: zone.life || 0.22,
      maxLife: zone.life || 0.22,
      ...zone,
    });
  }

  spawnHitSparks(x, y, color, count = 14, heavy = false) {
    const speedMult = heavy ? 1.55 : 1.0;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (150 + Math.random() * 360) * speedMult;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (heavy ? 70 : 25),
        size: (heavy ? 9 : 5.5) + Math.random() * (heavy ? 10 : 6),
        color: i % 3 === 0 ? '#ffffff' : color,
        outline: '#07050c',
        life: 0.22 + Math.random() * 0.22,
        maxLife: 0.44,
        shape: i % 2 === 0 ? 'diamond' : 'shard',
        rot: angle,
        vrot: (Math.random() - 0.5) * 14,
        gravity: 420,
      });
    }
    this.rings.push({
      x,
      y,
      radius: heavy ? 20 : 12,
      maxRadius: heavy ? 128 : 72,
      color,
      life: heavy ? 0.26 : 0.18,
      maxLife: heavy ? 0.26 : 0.18,
      lineWidth: heavy ? 8 : 4.5,
    });
  }

  spawnBlackFlash(x, y) {
    this.triggerFlash('#ff1e3c', 0.65, true);
    for (let i = 0; i < 9; i++) {
      const angle = (Math.PI * 2 * i) / 9 + (Math.random() - 0.5) * 0.4;
      const len = 145 + Math.random() * 155;
      this.spawnLightning(x, y, x + Math.cos(angle) * len, y + Math.sin(angle) * len, '#ff1e3c', '#050408', 0.36, 7);
    }
    this.spawnHitSparks(x, y, '#ff1e3c', 26, true);
    this.rings.push({
      x,
      y,
      radius: 22,
      maxRadius: 210,
      color: '#ff1e3c',
      life: 0.36,
      maxLife: 0.36,
      lineWidth: 11,
      isBlackFlash: true,
    });
    this.spawnCallout(x, y - 75, '黑 闪 !!', '#ff2442', 1.48);
  }

  spawnLightning(x1, y1, x2, y2, glowColor = '#ff2442', coreColor = '#07050a', life = 0.28, segments = 6) {
    const pts = [{ x: x1, y: y1 }];
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const jitter = (1 - Math.abs(t - 0.5) * 1.4) * 36;
      pts.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * jitter,
      });
    }
    pts.push({ x: x2, y: y2 });
    this.lightnings.push({ pts, glowColor, coreColor, life, maxLife: life });
  }

  spawnSlashArc(x, y, facing, radius, startAngle, endAngle, color, thickness = 18, life = 0.18) {
    this.slashes.push({
      x, y, facing, radius, startAngle, endAngle, color, thickness, life, maxLife: life,
    });
  }

  spawnCallout(x, y, text, color = '#ffd257', scale = 1.0) {
    this.callouts.push({
      x, y, vy: -75, text, color, scale, life: 0.95, maxLife: 0.95,
    });
  }

  spawnAfterimage(fighter, color) {
    this.afterimages.push({
      x: fighter.x,
      y: fighter.y,
      facing: fighter.facing,
      charId: fighter.charId,
      state: fighter.state,
      stateTime: fighter.stateTime,
      color,
      life: 0.24,
      maxLife: 0.24,
    });
  }

  spawnProjectile(proj) {
    this.projectiles.push({
      id: Math.random().toString(36).slice(2),
      hitTargets: new Set(),
      age: 0,
      ...proj,
    });
  }

  update(dt, fighters, onProjectileHit) {
    if (this.screenFlash.alpha > 0) {
      this.screenFlash.alpha = Math.max(0, this.screenFlash.alpha - dt * 2.4);
      if (this.screenFlash.alpha < 0.15) this.screenFlash.invert = false;
    }

    if (this.activeDomain) {
      this.activeDomain.timer -= dt;
      this.activeDomain.intensity = Math.min(1, this.activeDomain.intensity + dt * 3.5);
      if (this.activeDomain.timer <= 0.6) {
        this.activeDomain.intensity = Math.max(0, this.activeDomain.timer / 0.6);
      }
      if (this.activeDomain.timer <= 0) {
        this.activeDomain = null;
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.vy += (p.gravity || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.rot += p.vrot * dt;
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }

    for (let i = this.strikeZones.length - 1; i >= 0; i--) {
      this.strikeZones[i].life -= dt;
      if (this.strikeZones[i].life <= 0) this.strikeZones.splice(i, 1);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) { this.rings.splice(i, 1); continue; }
      const progress = 1 - r.life / r.maxLife;
      r.radius = r.maxRadius * (0.2 + 0.8 * Math.pow(progress, 0.55));
    }

    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      this.lightnings[i].life -= dt;
      if (this.lightnings[i].life <= 0) this.lightnings.splice(i, 1);
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      if (c.life <= 0) { this.callouts.splice(i, 1); continue; }
      c.y += c.vy * dt;
      c.vy *= 0.92;
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.age += dt;
      pr.life -= dt;

      if (pr.behavior === 'delayed_burst') {
        if (pr.life <= 0) {
          this.spawnHitSparks(pr.x, pr.y, pr.color, 22, true);
          for (const f of fighters) {
            if (f.slot !== pr.ownerSlot && f.hp > 0) {
              const dx = f.x - pr.x;
              const dy = (f.y - 95) - pr.y;
              if (Math.hypot(dx, dy) < pr.radius + 45) {
                onProjectileHit(pr, f);
              }
            }
          }
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      if (pr.life <= 0) {
        if (pr.explodeOnEnd) this.spawnHitSparks(pr.x, pr.y, pr.color, 18, true);
        this.projectiles.splice(i, 1);
        continue;
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (Math.random() < 0.6) {
        this.particles.push({
          x: pr.x + (Math.random() - 0.5) * pr.radius * 0.85,
          y: pr.y + (Math.random() - 0.5) * pr.radius * 0.85,
          vx: -pr.vx * 0.14 + (Math.random() - 0.5) * 65,
          vy: (Math.random() - 0.5) * 65,
          size: 4.5 + Math.random() * 5,
          color: pr.color,
          outline: '#07050c',
          life: 0.2,
          maxLife: 0.2,
          shape: 'diamond',
          rot: Math.random() * Math.PI,
          vrot: 6,
          gravity: 0,
        });
      }

      if (pr.pullStrength) {
        const pullR = pr.pullRadius || 290;
        for (const f of fighters) {
          if (f.slot !== pr.ownerSlot && f.hp > 0) {
            const dx = pr.x - f.x;
            const dy = pr.y - (f.y - 95);
            const dist = Math.hypot(dx, dy);
            if (dist < pullR && dist > 16) {
              f.vx += (dx / dist) * pr.pullStrength * dt;
            }
          }
        }
      }

      for (const f of fighters) {
        if (f.slot === pr.ownerSlot || f.hp <= 0) continue;
        if (pr.multiHitInterval) {
          const lastHit = pr.lastHitMap?.[f.slot] ?? -99;
          if (pr.age - lastHit < pr.multiHitInterval) continue;
        } else if (pr.hitTargets.has(f.slot)) {
          continue;
        }

        const hurtX = f.x;
        const hurtY = f.y - 96;
        const halfW = pr.radius;
        const halfH = pr.radius;

        if (Math.abs(pr.x - hurtX) < halfW + 40 && Math.abs(pr.y - hurtY) < halfH + 86) {
          if (pr.multiHitInterval) {
            pr.lastHitMap = pr.lastHitMap || {};
            pr.lastHitMap[f.slot] = pr.age;
          } else {
            pr.hitTargets.add(f.slot);
          }
          onProjectileHit(pr, f);
          if (!pr.piercing) {
            this.spawnHitSparks(pr.x, pr.y, pr.color, 16, true);
            this.projectiles.splice(i, 1);
            break;
          }
        }
      }
    }
  }

  renderDomainBackdrop(ctx, w, h, time) {
    if (!this.activeDomain) return;
    const { type, intensity } = this.activeDomain;
    ctx.save();
    ctx.globalAlpha = intensity * 0.9;

    if (type === 'gojo') {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.35, 30, w * 0.5, h * 0.4, w * 0.8);
      grad.addColorStop(0, '#0c2345');
      grad.addColorStop(0.45, '#070a1c');
      grad.addColorStop(1, '#020208');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(130, 238, 255, 0.55)';
      for (let i = 0; i < 42; i++) {
        const angle = (i / 42) * Math.PI * 2 + time * 0.15;
        const r1 = 110 + ((i * 53 + time * 180) % 450);
        const r2 = r1 + 65;
        ctx.lineWidth = 1.5 + (i % 3);
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + Math.cos(angle) * r1, h * 0.36 + Math.sin(angle) * r1 * 0.65);
        ctx.lineTo(w * 0.5 + Math.cos(angle) * r2, h * 0.36 + Math.sin(angle) * r2 * 0.65);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.36, 92, 0, Math.PI * 2);
      ctx.fillStyle = '#02040a';
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#6cf6ff';
      ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.36, 108 + Math.sin(time * 6) * 4, 0, Math.PI * 2);
      ctx.stroke();
    } else if (type === 'sukuna') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#4f0711');
      grad.addColorStop(0.55, '#1e0308');
      grad.addColorStop(1, '#080104');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#090205';
      ctx.strokeStyle = '#ff2442';
      ctx.lineWidth = 3;
      const cx = w * 0.5;
      const baseY = h * 0.82;
      for (let tier = 0; tier < 2; tier++) {
        const y = baseY - 220 - tier * 95;
        const rw = 260 - tier * 65;
        ctx.beginPath();
        ctx.moveTo(cx - rw, y + 35);
        ctx.quadraticCurveTo(cx - rw * 0.5, y + 10, cx, y - 35);
        ctx.quadraticCurveTo(cx + rw * 0.5, y + 10, cx + rw, y + 35);
        ctx.lineTo(cx + rw * 0.72, y + 52);
        ctx.lineTo(cx - rw * 0.72, y + 52);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillRect(cx - 125, baseY - 170, 32, 170);
      ctx.fillRect(cx + 93, baseY - 170, 32, 170);
      ctx.strokeRect(cx - 125, baseY - 170, 32, 170);
      ctx.strokeRect(cx + 93, baseY - 170, 32, 170);

      ctx.strokeStyle = 'rgba(255, 45, 72, 0.55)';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 18; i++) {
        const sx = ((i * 197 + time * 900) % (w + 200)) - 100;
        const sy = (i * 113 + time * 500) % (h * 0.85);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 65, sy - 42);
        ctx.stroke();
      }
    } else if (type === 'mahito') {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.75);
      grad.addColorStop(0, '#2e114c');
      grad.addColorStop(0.55, '#120821');
      grad.addColorStop(1, '#05030b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const drawGiantHand = (hx, flip) => {
        ctx.save();
        ctx.translate(hx, h * 0.84);
        ctx.scale(flip, 1);
        ctx.fillStyle = '#0b0614';
        ctx.strokeStyle = '#6cf7c5';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-60, 0);
        ctx.lineTo(-95, -210);
        ctx.lineTo(-55, -240);
        ctx.lineTo(-30, -150);
        ctx.lineTo(-10, -280);
        ctx.lineTo(30, -285);
        ctx.lineTo(35, -155);
        ctx.lineTo(65, -250);
        ctx.lineTo(100, -230);
        ctx.lineTo(70, -90);
        ctx.lineTo(60, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      };
      drawGiantHand(w * 0.2, 1);
      drawGiantHand(w * 0.8, -1);
    } else if (type === 'yuji') {
      ctx.fillStyle = 'rgba(12, 4, 10, 0.78)';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#ff2442';
      ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const bx = (w / 6) * i + ((time * 90) % 120);
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + 35, h * 0.28);
        ctx.lineTo(bx - 22, h * 0.56);
        ctx.lineTo(bx + 42, h * 0.85);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  renderWorldVfx(ctx) {
    // 1. Exact-Hitbox Hades Strike Zones (Unmistakable Attack Reach!)
    for (const z of this.strikeZones) {
      const t = z.life / z.maxLife;
      const hw = z.w / 2;
      const hh = z.h / 2;
      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 1.45);

      // Subtle translucent hitbox energy wash + crisp Hades ground reach bar
      ctx.fillStyle = z.color;
      ctx.globalAlpha = 0.16 * t;
      ctx.fillRect(z.x - hw, z.y - hh, z.w, z.h);

      // Ground reach gauge directly under the exact hitbox span
      ctx.globalAlpha = Math.min(1, t * 1.6);
      ctx.fillStyle = '#07050c';
      ctx.fillRect(z.x - hw - 2, GROUND_Y - 2, z.w + 4, 8);
      ctx.fillStyle = z.color;
      ctx.fillRect(z.x - hw, GROUND_Y, z.w, 4);
      // Forward diamond tip showing max reach edge!
      const tipX = z.x + z.facing * hw;
      ctx.beginPath();
      ctx.moveTo(tipX, GROUND_Y - 7);
      ctx.lineTo(tipX + z.facing * 10, GROUND_Y + 2);
      ctx.lineTo(tipX, GROUND_Y + 11);
      ctx.lineTo(tipX - z.facing * 6, GROUND_Y + 2);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#07050c';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Bold graphic ink-bordered strike edge matching exact hitbox bounds (never obscures character chest!)
      ctx.translate(z.x, z.y);
      ctx.scale(z.facing, 1);

      if (z.kind === 'edge_slash' || z.kind === 'thrust') {
        // Sleek Hades crescent shockwave hugging the EXACT leading edge (+hw) of the hitbox!
        ctx.beginPath();
        ctx.moveTo(hw * 0.2, -hh * 0.88);
        ctx.quadraticCurveTo(hw * 1.18, 0, hw * 0.2, hh * 0.88);
        ctx.quadraticCurveTo(hw * 0.72, 0, hw * 0.2, -hh * 0.88);
        ctx.closePath();
        ctx.fillStyle = z.color;
        ctx.fill();
        ctx.lineWidth = 5.5;
        ctx.strokeStyle = '#07050c';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(hw * 0.42, -hh * 0.6);
        ctx.quadraticCurveTo(hw * 1.04, 0, hw * 0.42, hh * 0.6);
        ctx.quadraticCurveTo(hw * 0.8, 0, hw * 0.42, -hh * 0.6);
        ctx.closePath();
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      } else if (z.kind === 'upper_arc') {
        // Sweeping upward Hades crescent hugging the exact top-front hitbox arc
        ctx.beginPath();
        ctx.moveTo(-hw * 0.25, hh * 0.85);
        ctx.quadraticCurveTo(hw * 1.18, hh * 0.05, hw * 0.35, -hh * 0.96);
        ctx.quadraticCurveTo(hw * 0.72, -hh * 0.05, -hw * 0.25, hh * 0.85);
        ctx.closePath();
        ctx.fillStyle = z.color;
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#07050c';
        ctx.stroke();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      } else if (z.kind === 'heavy_arc') {
        // Wide Hades heavy crescent right along the front edge [+0.1*hw .. +hw]
        ctx.beginPath();
        ctx.moveTo(-hw * 0.1, -hh * 0.95);
        ctx.quadraticCurveTo(hw * 1.25, 0, -hw * 0.1, hh * 0.95);
        ctx.quadraticCurveTo(hw * 0.62, 0, -hw * 0.1, -hh * 0.95);
        ctx.closePath();
        ctx.fillStyle = z.color;
        ctx.fill();
        ctx.lineWidth = 6.5;
        ctx.strokeStyle = '#07050c';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(hw * 0.2, -hh * 0.7);
        ctx.quadraticCurveTo(hw * 1.06, 0, hw * 0.2, hh * 0.7);
        ctx.quadraticCurveTo(hw * 0.72, 0, hw * 0.2, -hh * 0.7);
        ctx.closePath();
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      } else if (z.kind === 'cleave_grid') {
        // Sukuna's unmistakable crisscrossing razor slash web covering exact hitbox!
        const lines = [
          [-hw, -hh * 0.8, hw, hh * 0.6],
          [-hw * 0.8, hh * 0.85, hw, -hh * 0.7],
          [-hw * 0.9, 0, hw, -hh * 0.15],
          [-hw * 0.3, -hh, hw * 0.4, hh],
          [hw * 0.55, -hh * 0.9, -hw * 0.25, hh * 0.9],
        ];
        for (const [x1, y1, x2, y2] of lines) {
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.strokeStyle = '#07050c';
          ctx.lineWidth = 11 * t;
          ctx.stroke();
          ctx.strokeStyle = z.color;
          ctx.lineWidth = 6 * t;
          ctx.stroke();
          ctx.strokeStyle = '#fff3f5';
          ctx.lineWidth = 2 * t;
          ctx.stroke();
        }
        // Corner brackets framing the Cleave kill zone
        ctx.strokeStyle = z.color;
        ctx.lineWidth = 3;
        ctx.strokeRect(-hw, -hh, z.w, z.h);
      }

      ctx.restore();
    }

    // 2. Projectiles (with crystal-clear range/pull rings!)
    for (const pr of this.projectiles) {
      ctx.save();
      if (pr.kind === 'blue_orb') {
        // Explicit rotating dashed Gravitational Pull Radius Ring!
        const pullR = pr.pullRadius || 290;
        ctx.save();
        ctx.translate(pr.x, pr.y);
        ctx.rotate(pr.age * 1.4);
        ctx.setLineDash([16, 12]);
        ctx.beginPath();
        ctx.arc(0, 0, pullR, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(66, 243, 255, 0.45)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        const pulse = 1 + Math.sin(pr.age * 24) * 0.12;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius * 1.5 * pulse, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(40, 231, 255, 0.28)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius * pulse, 0, Math.PI * 2);
        ctx.fillStyle = '#081838';
        ctx.fill();
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#05070e';
        ctx.stroke();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#42f3ff';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius * 0.44, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      } else if (pr.kind === 'red_blast') {
        const pulse = 1 + Math.sin(pr.age * 30) * 0.14;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius * 1.5 * pulse, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 45, 100, 0.35)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#ff2957';
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#0a050b';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius * 0.48, 0, Math.PI * 2);
        ctx.fillStyle = '#fff5f8';
        ctx.fill();
      } else if (pr.kind === 'hollow_purple') {
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius * 1.4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(196, 77, 255, 0.42)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#7e22ce';
        ctx.fill();
        ctx.lineWidth = 10;
        ctx.strokeStyle = '#07040d';
        ctx.stroke();
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = '#f0abfc';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius * 0.54, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      } else if (pr.kind === 'dismantle_slash') {
        const dir = pr.vx >= 0 ? 1 : -1;
        ctx.translate(pr.x, pr.y);
        ctx.scale(dir, 1);
        ctx.beginPath();
        ctx.moveTo(-22, -pr.radius * 1.4);
        ctx.quadraticCurveTo(pr.radius * 1.25, 0, -22, pr.radius * 1.4);
        ctx.quadraticCurveTo(pr.radius * 0.38, 0, -22, -pr.radius * 1.4);
        ctx.closePath();
        ctx.fillStyle = '#ff2442';
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#090308';
        ctx.stroke();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#ffe0e5';
        ctx.stroke();
      } else if (pr.kind === 'fuga_arrow') {
        const dir = pr.vx >= 0 ? 1 : -1;
        ctx.translate(pr.x, pr.y);
        ctx.scale(dir, 1);
        ctx.beginPath();
        ctx.moveTo(pr.radius * 1.75, 0);
        ctx.lineTo(-pr.radius * 1.5, -pr.radius * 0.68);
        ctx.lineTo(-pr.radius * 0.9, 0);
        ctx.lineTo(-pr.radius * 1.5, pr.radius * 0.68);
        ctx.closePath();
        ctx.fillStyle = '#ff7b1c';
        ctx.fill();
        ctx.lineWidth = 6.5;
        ctx.strokeStyle = '#0c0406';
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(pr.radius * 1.35, 0);
        ctx.lineTo(-pr.radius * 1.0, -pr.radius * 0.28);
        ctx.lineTo(-pr.radius * 1.0, pr.radius * 0.28);
        ctx.closePath();
        ctx.fillStyle = '#fff5cc';
        ctx.fill();
      } else if (pr.kind === 'soul_whip') {
        const dir = pr.vx >= 0 ? 1 : -1;
        ctx.translate(pr.x, pr.y);
        ctx.scale(dir, 1);
        ctx.beginPath();
        ctx.moveTo(-54, -22);
        ctx.lineTo(14, -34);
        ctx.lineTo(64, 0);
        ctx.lineTo(14, 34);
        ctx.lineTo(-54, 22);
        ctx.lineTo(-24, 0);
        ctx.closePath();
        ctx.fillStyle = '#9b4dff';
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#08050d';
        ctx.stroke();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#49f2b8';
        ctx.stroke();
      } else if (pr.kind === 'delayed_burst') {
        // Explicit Outer Blast Range Ring + Shrinking Detonation Ring!
        const prog = 1 - pr.life / pr.maxLife;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(50, 224, 255, 0.16)';
        ctx.fill();
        ctx.setLineDash([12, 8]);
        ctx.strokeStyle = '#32e0ff';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(pr.x, pr.y, Math.max(8, pr.radius * (1 - prog)), 0, Math.PI * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Slash Arcs
    for (const s of this.slashes) {
      const t = s.life / s.maxLife;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(s.facing, 1);
      ctx.globalAlpha = Math.min(1, t * 1.4);
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, s.startAngle, s.endAngle);
      ctx.strokeStyle = '#07050c';
      ctx.lineWidth = s.thickness * t + 8;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, s.startAngle, s.endAngle);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.thickness * t;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, s.radius - s.thickness * 0.16, s.startAngle, s.endAngle);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, s.thickness * 0.32 * t);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Shockwave Rings
    for (const r of this.rings) {
      const t = r.life / r.maxLife;
      ctx.save();
      ctx.globalAlpha = t;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.strokeStyle = '#07050c';
      ctx.lineWidth = r.lineWidth * t + 5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth * t;
      ctx.stroke();
      ctx.restore();
    }

    // 5. Lightning arcs
    for (const l of this.lightnings) {
      const t = l.life / l.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 1.4);
      ctx.lineJoin = 'miter';
      ctx.beginPath();
      l.pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = l.glowColor;
      ctx.lineWidth = 10 * t;
      ctx.stroke();
      ctx.beginPath();
      l.pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = l.coreColor;
      ctx.lineWidth = 4.5 * t;
      ctx.stroke();
      ctx.restore();
    }

    // 6. Diamond & Shard Particles
    for (const p of this.particles) {
      const t = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, t * 1.6);
      const sz = p.size * (0.4 + 0.6 * t);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.outline;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      if (p.shape === 'diamond') {
        ctx.moveTo(0, -sz);
        ctx.lineTo(sz * 0.55, 0);
        ctx.lineTo(0, sz);
        ctx.lineTo(-sz * 0.55, 0);
      } else {
        ctx.moveTo(sz * 1.4, 0);
        ctx.lineTo(-sz * 0.7, -sz * 0.45);
        ctx.lineTo(-sz * 0.4, sz * 0.45);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 7. Floating Combat Callouts
    for (const c of this.callouts) {
      const t = c.life / c.maxLife;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.transform(1, -0.06, -0.14, 1, 0, 0);
      const pop = t > 0.85 ? 1 + (t - 0.85) * 3.5 : 1;
      ctx.scale(c.scale * pop, c.scale * pop);
      ctx.globalAlpha = Math.min(1, t * 2.2);
      ctx.font = '900 28px "Noto Serif SC", "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#07050c';
      ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, 0, 0);
      ctx.restore();
    }
  }

  renderScreenOverlay(ctx, w, h) {
    if (this.screenFlash.alpha > 0.01) {
      ctx.save();
      if (this.screenFlash.invert) {
        ctx.globalCompositeOperation = 'difference';
        ctx.fillStyle = `rgba(255, 45, 75, ${Math.min(0.65, this.screenFlash.alpha)})`;
        ctx.fillRect(0, 0, w, h);
      } else {
        ctx.globalAlpha = this.screenFlash.alpha;
        ctx.fillStyle = this.screenFlash.color;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
    }
  }
}
