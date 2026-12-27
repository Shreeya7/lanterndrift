import { PALETTE, RIVER_BOTTOM, RIVER_TOP, WORLD_HEIGHT, WORLD_WIDTH } from '../core/constants';
import type { AscendingLantern, FloatingCallout, LanternKind, Particle, RippleWave } from '../core/types';

/**
 * Manages luminous water ripples, floating petals, candle sparks, sky-ascending
 * lanterns (Yi Peng finale effect), and gentle score callouts.
 */
export class ParticleSystem {
  public particles: Particle[] = [];
  public ripples: RippleWave[] = [];
  public ascending: AscendingLantern[] = [];
  public callouts: FloatingCallout[] = [];
  private ambientTimer = 0;

  public clear(): void {
    this.particles = [];
    this.ripples = [];
    this.ascending = [];
    this.callouts = [];
  }

  public addRipple(
    x: number,
    y: number,
    maxRadius: number,
    color = 'rgba(247, 217, 150, 0.55)',
    lineWidth = 2,
    isResonance = false,
  ): void {
    this.ripples.push({
      x,
      y,
      radius: 10,
      maxRadius,
      alpha: isResonance ? 0.95 : 0.65,
      color,
      lineWidth,
      isResonance,
    });
  }

  public spawnStrokeSpark(x: number, y: number, dx: number, dy: number): void {
    if (this.particles.length > 260) return;
    const speed = 18 + Math.random() * 28;
    const spread = (Math.random() - 0.5) * 1.1;
    const angle = Math.atan2(dy, dx) + spread;
    this.particles.push({
      x: x + (Math.random() - 0.5) * 10,
      y: y + (Math.random() - 0.5) * 10,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 1.8 + Math.random() * 2.2,
      alpha: 0.85,
      age: 0,
      life: 0.55 + Math.random() * 0.45,
      color: Math.random() < 0.35 ? '#fff3cf' : PALETTE.silkGold,
      kind: 'spark',
      rotation: 0,
      vRot: 0,
    });
  }

  public spawnDeliveryBurst(x: number, y: number, kind: LanternKind, clusterSize: number): void {
    const color = kind === 'lotus' ? PALETTE.lotusJade : kind === 'elder' ? PALETTE.vermilion : PALETTE.amber;
    const count = 14 + clusterSize * 5;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.25;
      const speed = 35 + Math.random() * 95;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 22,
        size: 2.2 + Math.random() * 3.4,
        alpha: 1,
        age: 0,
        life: 0.75 + Math.random() * 0.65,
        color: i % 3 === 0 ? '#fff5d4' : color,
        kind: i % 4 === 0 ? 'star' : 'ember',
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 4,
      });
    }

    this.addRipple(x, y, 78 + clusterSize * 18, color, 2.2, false);
  }

  public spawnExtinguish(x: number, y: number): void {
    for (let i = 0; i < 12; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 15 + Math.random() * 35;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 18,
        size: 4 + Math.random() * 5,
        alpha: 0.55,
        age: 0,
        life: 0.8 + Math.random() * 0.55,
        color: i % 2 === 0 ? '#9ab0cc' : '#586d8a',
        kind: 'steam',
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 1.2,
      });
    }
    this.addRipple(x, y, 52, 'rgba(130, 160, 200, 0.4)', 1.5, false);
  }

  public spawnAscendingLantern(x: number, y: number, kind: LanternKind, delayScale = 1): void {
    this.ascending.push({
      x,
      y,
      vx: -14 + Math.random() * 28,
      vy: -(48 + Math.random() * 28) * delayScale,
      kind,
      scale: 0.92,
      alpha: 1,
      age: 0,
      life: 4.2 + Math.random() * 1.2,
      swayPhase: Math.random() * Math.PI * 2,
    });
  }

  public addCallout(x: number, y: number, text: string, color: string, subtext?: string, scale = 1): void {
    this.callouts.push({
      x,
      y,
      text,
      subtext,
      color,
      age: 0,
      life: 1.55,
      scale,
    });
  }

  public update(dt: number, elapsedTime: number): void {
    // Gentle drifting sakura petals across the river
    this.ambientTimer += dt;
    if (this.ambientTimer > 0.45 && this.particles.length < 220) {
      this.ambientTimer = 0;
      const onRiver = Math.random() < 0.72;
      this.particles.push({
        x: Math.random() < 0.4 ? -12 : Math.random() * WORLD_WIDTH,
        y: onRiver ? RIVER_TOP + Math.random() * (RIVER_BOTTOM - RIVER_TOP) : Math.random() * RIVER_TOP,
        vx: 16 + Math.random() * 18,
        vy: 5 + Math.random() * 12,
        size: 3.2 + Math.random() * 2.5,
        alpha: 0.48 + Math.random() * 0.25,
        age: 0,
        life: 6 + Math.random() * 4,
        color: Math.random() < 0.68 ? '#ffd3dc' : '#ffe9b8',
        kind: 'petal',
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 1.6,
      });
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life || p.x > WORLD_WIDTH + 40 || p.y > WORLD_HEIGHT + 40) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.kind === 'petal') {
        p.x += (p.vx + Math.sin(elapsedTime * 1.1 + p.rotation) * 10) * dt;
        p.y += p.vy * dt;
      } else if (p.kind === 'ember') {
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.vy -= 14 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else if (p.kind === 'steam') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.size += 8 * dt;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      p.rotation += p.vRot * dt;
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      const speed = r.isResonance ? 310 : 95;
      r.radius += speed * dt;
      r.alpha = Math.max(0, 1 - r.radius / r.maxRadius) * (r.isResonance ? 0.92 : 0.6);
      if (r.radius >= r.maxRadius) {
        this.ripples.splice(i, 1);
      }
    }

    for (let i = this.ascending.length - 1; i >= 0; i--) {
      const a = this.ascending[i];
      a.age += dt;
      if (a.age >= a.life) {
        this.ascending.splice(i, 1);
        continue;
      }
      a.x += (a.vx + Math.sin(a.age * 1.8 + a.swayPhase) * 16) * dt;
      a.y += a.vy * dt;
      a.vy *= 0.992;
      a.scale = Math.max(0.22, 0.92 * (1 - a.age / a.life * 0.72));
      a.alpha = Math.max(0, 1 - Math.pow(a.age / a.life, 2.2));
      if (Math.random() < 0.25 && this.particles.length < 280) {
        this.particles.push({
          x: a.x + (Math.random() - 0.5) * 6,
          y: a.y + 8 * a.scale,
          vx: (Math.random() - 0.5) * 12,
          vy: 12 + Math.random() * 14,
          size: 1.6 + Math.random() * 1.5,
          alpha: 0.75,
          age: 0,
          life: 0.6,
          color: a.kind === 'lotus' ? PALETTE.lotusJade : '#ffdd88',
          kind: 'ember',
          rotation: 0,
          vRot: 0,
        });
      }
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.age += dt;
      c.y -= 24 * dt;
      if (c.age >= c.life) {
        this.callouts.splice(i, 1);
      }
    }
  }
}
