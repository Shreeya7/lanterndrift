import { RIVER_BOTTOM, RIVER_TOP } from '../core/constants';
import { clamp, dist } from '../core/math';
import type { MistBank, RockObstacle, ShadowVortex, StageDefinition, WindSquall } from '../core/types';

export interface HazardSample {
  fx: number;
  fy: number;
  chillRate: number;
}

/**
 * Manages river obstacles (rocks with stone lanterns), cold mist banks,
 * telegraphed monsoon crosswinds, and swirling shadow vortices.
 */
export class HazardSystem {
  public rocks: RockObstacle[] = [];
  public mist: MistBank[] = [];
  public squalls: WindSquall[] = [];
  public vortices: ShadowVortex[] = [];

  public loadFromStage(stage: StageDefinition): void {
    this.rocks = stage.rocks.map((r) => ({ ...r }));
    this.mist = stage.mist.map((m, i) => ({
      ...m,
      id: i + 1,
      baseY: m.y,
      dispersed: 0,
    }));
    this.squalls = stage.squalls.map((s, i) => ({
      ...s,
      id: i + 1,
      timer: i * 3.1,
      intensity: 0,
      isTelegraphing: false,
    }));
    this.vortices = stage.vortices.map((v, i) => ({
      ...v,
      id: i + 1,
      spinAngle: Math.random() * Math.PI * 2,
      calmed: 0,
    }));
  }

  public loadEndlessLayout(phaseIndex: number): void {
    this.rocks = [
      { x: 460, y: 270, radius: 34, seed: 31 + phaseIndex * 7, hasStoneLantern: true },
      { x: 740, y: 490, radius: 38, seed: 91 + phaseIndex * 5, hasStoneLantern: phaseIndex % 2 === 0 },
    ];
    this.mist = [
      {
        id: 1,
        x: 620,
        y: phaseIndex % 2 === 0 ? 255 : 495,
        baseY: phaseIndex % 2 === 0 ? 255 : 495,
        rx: 138,
        ry: 82,
        driftSpeed: 0.45,
        phase: 0.5,
        dispersed: 0,
        chillRate: 12.5 + Math.min(5, phaseIndex * 1.1),
      },
    ];
    this.squalls =
      phaseIndex >= 1
        ? [
            {
              id: 1,
              x: 560,
              y: 350,
              width: 215,
              height: 225,
              dirX: -0.2,
              dirY: phaseIndex % 2 === 0 ? 0.98 : -0.98,
              strength: 120 + Math.min(45, phaseIndex * 10),
              timer: 0,
              cycleDuration: 9.0,
              activeDuration: 3.1,
              telegraphDuration: 1.7,
              intensity: 0,
              isTelegraphing: false,
            },
          ]
        : [];
    this.vortices =
      phaseIndex >= 2
        ? [
            {
              id: 1,
              x: 860,
              y: 370,
              radius: 108,
              pullStrength: 125 + Math.min(35, (phaseIndex - 2) * 12),
              spinAngle: 0,
              calmed: 0,
            },
          ]
        : [];
  }

  public applyRippleCalm(rx: number, ry: number, waveRadius: number): void {
    for (const m of this.mist) {
      const d = dist(rx, ry, m.x, m.y);
      if (Math.abs(d - waveRadius) < m.rx * 0.7) {
        m.dispersed = Math.min(1, m.dispersed + 0.85);
      }
    }
    for (const v of this.vortices) {
      const d = dist(rx, ry, v.x, v.y);
      if (Math.abs(d - waveRadius) < v.radius * 0.8) {
        v.calmed = Math.min(1, v.calmed + 0.9);
      }
    }
  }

  public update(dt: number, elapsedTime: number): void {
    for (const m of this.mist) {
      m.y = clamp(
        m.baseY + Math.sin(elapsedTime * m.driftSpeed + m.phase) * 28,
        RIVER_TOP + 52,
        RIVER_BOTTOM - 52,
      );
      m.dispersed = Math.max(0, m.dispersed - dt * 0.24);
    }

    for (const s of this.squalls) {
      s.timer = (s.timer + dt) % s.cycleDuration;
      const startActive = s.cycleDuration - s.activeDuration;
      const startTelegraph = startActive - s.telegraphDuration;

      if (s.timer >= startActive) {
        const activeT = (s.timer - startActive) / s.activeDuration;
        // Smooth bell envelope
        s.intensity = Math.sin(activeT * Math.PI);
        s.isTelegraphing = false;
      } else if (s.timer >= startTelegraph) {
        s.intensity = 0;
        s.isTelegraphing = true;
      } else {
        s.intensity = 0;
        s.isTelegraphing = false;
      }
    }

    for (const v of this.vortices) {
      const activeFactor = 1 - v.calmed * 0.72;
      v.spinAngle += dt * (2.4 * activeFactor);
      v.calmed = Math.max(0, v.calmed - dt * 0.22);
    }
  }

  public sampleForcesAndChill(x: number, y: number, clusterSize: number): HazardSample {
    let fx = 0;
    let fy = 0;
    let chillRate = 0;

    // Cold Mist Banks
    for (const m of this.mist) {
      const dx = (x - m.x) / m.rx;
      const dy = (y - m.y) / m.ry;
      const dSq = dx * dx + dy * dy;
      if (dSq < 1) {
        const falloff = 1 - Math.sqrt(dSq);
        const dispersionFactor = 1 - m.dispersed * 0.85;
        chillRate += m.chillRate * falloff * dispersionFactor;
      }
    }

    // Monsoon Crosswind Squalls
    for (const s of this.squalls) {
      if (s.intensity <= 0.01) continue;
      if (
        Math.abs(x - s.x) <= s.width * 0.5 &&
        Math.abs(y - s.y) <= s.height * 0.5
      ) {
        fx += s.dirX * s.strength * s.intensity;
        fy += s.dirY * s.strength * s.intensity;
        chillRate += 3.5 * s.intensity;
      }
    }

    // Shadow Vortices (swirl & inward pull; harmony clusters resist pull better)
    for (const v of this.vortices) {
      const dx = v.x - x;
      const dy = v.y - y;
      const d = Math.hypot(dx, dy);
      if (d < v.radius && d > 8) {
        const nx = dx / d;
        const ny = dy / d;
        // Tangential swirl direction
        const tx = -ny;
        const ty = nx;
        const falloff = Math.pow(1 - d / v.radius, 0.85);
        const resist = clusterSize >= 2 ? 0.62 : 1.0;
        const active = (1 - v.calmed * 0.85) * resist;
        fx += (nx * 0.62 + tx * 0.78) * v.pullStrength * falloff * active;
        fy += (ny * 0.62 + ty * 0.78) * v.pullStrength * falloff * active;
        if (d < v.radius * 0.48) {
          chillRate += 10 * falloff * active;
        }
      }
    }

    return { fx, fy, chillRate };
  }
}
