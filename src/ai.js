// Reactive Fighting Game AI with 3 Jujutsu Grades: 准一级 (Easy), 一级 (Normal), 特级 (Hard)

export class FighterAI {
  constructor(difficulty = 'grade1') {
    this.setDifficulty(difficulty);
    this.decisionTimer = 0;
    this.currentIntent = 'approach';
    this.blockTimer = 0;
    this.jumpCooldown = 0;
  }

  setDifficulty(diff) {
    this.difficulty = diff;
    const profiles = {
      semi1: { reaction: 0.32, blockRate: 0.28, aggro: 0.45, specialRate: 0.28, ultRate: 0.55 },
      grade1: { reaction: 0.19, blockRate: 0.52, aggro: 0.68, specialRate: 0.52, ultRate: 0.8 },
      special: { reaction: 0.11, blockRate: 0.76, aggro: 0.86, specialRate: 0.75, ultRate: 0.96 },
    };
    this.profile = profiles[diff] || profiles.grade1;
  }

  computeInput(dt, self, opponent, projectiles) {
    const input = {
      left: false,
      right: false,
      jumpPressed: false,
      guard: false,
      dashPressed: false,
      lightPressed: false,
      heavyPressed: false,
      special1Pressed: false,
      special2Pressed: false,
      ultimatePressed: false,
    };

    if (!opponent || self.hp <= 0 || opponent.hp <= 0) return input;

    this.decisionTimer -= dt;
    if (this.blockTimer > 0) this.blockTimer -= dt;
    if (this.jumpCooldown > 0) this.jumpCooldown -= dt;

    const dx = opponent.x - self.x;
    const dist = Math.abs(dx);
    const towardRight = dx > 0;

    // Check incoming projectile threat
    const incomingProj = projectiles.find(
      (p) =>
        p.ownerSlot !== self.slot &&
        Math.abs(p.x - self.x) < 220 &&
        Math.sign(p.vx || 1) === Math.sign(self.x - p.x)
    );

    if ((incomingProj || (opponent.isAttacking() && dist < 165)) && this.blockTimer <= 0) {
      if (Math.random() < this.profile.blockRate) {
        this.blockTimer = 0.28 + Math.random() * 0.2;
      } else if (incomingProj && this.jumpCooldown <= 0 && Math.random() < 0.45) {
        input.jumpPressed = true;
        this.jumpCooldown = 1.1;
      }
    }

    if (this.blockTimer > 0) {
      input.guard = true;
      return input;
    }

    // Continue light combo chain naturally if mid-combo
    if ((self.state === 'light1' || self.state === 'light2') && dist < 130 && Math.random() < this.profile.aggro) {
      input.lightPressed = true;
      return input;
    }

    // Domain Expansion when ready!
    if (self.energy >= 100 && self.grounded && dist < 680 && Math.random() < this.profile.ultRate * dt * 4) {
      input.ultimatePressed = true;
      return input;
    }

    if (this.decisionTimer <= 0) {
      this.decisionTimer = this.profile.reaction * (0.75 + Math.random() * 0.6);

      if (dist > 340) {
        const roll = Math.random();
        if (roll < this.profile.specialRate * 0.55 && self.sp1Cooldown <= 0 && self.energy >= self.config.skills.special1.cost) {
          input.special1Pressed = true;
        } else if (roll < 0.72 && self.dashCooldown <= 0) {
          this.currentIntent = 'approach';
          input.dashPressed = true;
          if (towardRight) input.right = true;
          else input.left = true;
        } else {
          this.currentIntent = 'approach';
        }
      } else if (dist > 145) {
        const roll = Math.random();
        if (roll < this.profile.specialRate * 0.45 && self.sp2Cooldown <= 0 && self.energy >= self.config.skills.special2.cost) {
          input.special2Pressed = true;
        } else if (roll < this.profile.specialRate * 0.8 && self.sp1Cooldown <= 0 && self.energy >= self.config.skills.special1.cost) {
          input.special1Pressed = true;
        } else if (roll < 0.85) {
          this.currentIntent = 'approach';
        } else {
          this.currentIntent = 'retreat';
        }
      } else {
        // Close combat range
        const roll = Math.random();
        if (roll < this.profile.aggro * 0.55) {
          input.lightPressed = true;
        } else if (roll < this.profile.aggro * 0.82) {
          input.heavyPressed = true;
        } else if (roll < this.profile.aggro && self.sp2Cooldown <= 0 && self.energy >= self.config.skills.special2.cost) {
          input.special2Pressed = true;
        } else if (self.dashCooldown <= 0 && roll > 0.88) {
          this.currentIntent = 'retreat';
          input.dashPressed = true;
        } else {
          this.currentIntent = 'retreat';
        }
      }
    }

    // Apply movement intent
    if (this.currentIntent === 'approach' && dist > 92) {
      if (towardRight) input.right = true;
      else input.left = true;
    } else if (this.currentIntent === 'retreat' && dist < 240) {
      if (towardRight) input.left = true;
      else input.right = true;
    }

    return input;
  }
}
