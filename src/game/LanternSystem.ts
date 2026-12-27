import {
  LANTERN_BASE_RADIUS,
  LANTERN_DAMPING,
  LANTERN_ELDER_RADIUS,
  LANTERN_LOTUS_RADIUS,
  LANTERN_MAX_SPEED,
  LANTERN_SOFT_REPULSION_DIST,
  RESONANCE_RANGE,
  RIVER_BOTTOM,
  RIVER_HEIGHT,
  RIVER_TOP,
  WORLD_WIDTH,
} from '../core/constants';
import { clamp, dist } from '../core/math';
import type { Lantern, LanternKind, ResonanceLink, RockObstacle, ShrineGate } from '../core/types';
import type { FlowField } from './FlowField';
import type { HazardSystem } from './HazardSystem';

export interface LanternUpdateEvents {
  delivered: { lantern: Lantern; shrine: ShrineGate; clusterSize: number }[];
  extinguished: Lantern[];
  newLinksCount: number;
  activeClusters: number;
  currentMaxCluster: number;
}

/**
 * Handles lantern spawning, river & painted-current physics, rock deflection,
 * and the signature Flame-Sharing Resonance clustering system.
 */
export class LanternSystem {
  public lanterns: Lantern[] = [];
  public links: ResonanceLink[] = [];
  private nextId = 1;
  private prevLinkKeys = new Set<string>();

  public clear(): void {
    this.lanterns = [];
    this.links = [];
    this.prevLinkKeys.clear();
  }

  public spawn(kind: LanternKind, yNorm: number, x = -28): Lantern {
    const radius =
      kind === 'elder'
        ? LANTERN_ELDER_RADIUS
        : kind === 'lotus'
          ? LANTERN_LOTUS_RADIUS
          : LANTERN_BASE_RADIUS;

    const maxWarmth = kind === 'elder' ? 128 : kind === 'lotus' ? 88 : 100;
    const clampedNorm = clamp(yNorm, 0.08, 0.92);
    const y = RIVER_TOP + 34 + clampedNorm * (RIVER_HEIGHT - 68);

    const lantern: Lantern = {
      id: this.nextId++,
      kind,
      x,
      y,
      vx: 36,
      vy: 0,
      radius,
      warmth: maxWarmth,
      maxWarmth,
      bobPhase: Math.random() * Math.PI * 2,
      flickerPhase: Math.random() * Math.PI * 2,
      tilt: 0,
      clusterId: 0,
      clusterSize: 1,
      age: 0,
      resonanceGlow: 0,
      spawnAlpha: 0,
      wake: [],
    };
    this.lanterns.push(lantern);
    return lantern;
  }

  public applyRippleBoost(rx: number, ry: number, waveRadius: number, boostWarmth: number): void {
    for (const l of this.lanterns) {
      const d = dist(rx, ry, l.x, l.y);
      if (Math.abs(d - waveRadius) < 38) {
        l.warmth = Math.min(l.maxWarmth, l.warmth + boostWarmth * 0.55);
        // Gentle outward nudge
        if (d > 4) {
          const nx = (l.x - rx) / d;
          const ny = (l.y - ry) / d;
          l.vx += nx * 18;
          l.vy += ny * 18;
        }
      }
    }
  }

  public update(
    dt: number,
    elapsedTime: number,
    baseCurrent: number,
    baseDrain: number,
    flowField: FlowField,
    hazards: HazardSystem,
    shrines: ShrineGate[],
  ): LanternUpdateEvents {
    const events: LanternUpdateEvents = {
      delivered: [],
      extinguished: [],
      newLinksCount: 0,
      activeClusters: 0,
      currentMaxCluster: this.lanterns.length > 0 ? 1 : 0,
    };

    // 1. Compute Resonance Graph & Connected Clusters
    const { activeClusters, maxCluster, newLinks } = this.solveResonanceClusters();
    events.activeClusters = activeClusters;
    events.currentMaxCluster = maxCluster;
    events.newLinksCount = newLinks;

    // 2. Pairwise soft separation & gentle cluster cohesion
    for (let i = 0; i < this.lanterns.length; i++) {
      const a = this.lanterns[i];
      for (let j = i + 1; j < this.lanterns.length; j++) {
        const b = this.lanterns[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.01) continue;
        const nx = dx / d;
        const ny = dy / d;

        if (d < LANTERN_SOFT_REPULSION_DIST) {
          const push = (1 - d / LANTERN_SOFT_REPULSION_DIST) * 145 * dt;
          a.vx -= nx * push;
          a.vy -= ny * push;
          b.vx += nx * push;
          b.vy += ny * push;
        } else if (d < RESONANCE_RANGE) {
          // Subtle harmonic attraction keeps clusters gliding together gracefully
          const pull = (1 - d / RESONANCE_RANGE) * 19 * dt;
          a.vx += nx * pull;
          a.vy += ny * pull;
          b.vx -= nx * pull;
          b.vy -= ny * pull;

          // Flame-sharing warmth exchange!
          this.shareWarmth(a, b, dt);
        }
      }
    }

    // 3. Integrate physics, flow field, hazards, warmth, and shrine checks
    for (let i = this.lanterns.length - 1; i >= 0; i--) {
      const l = this.lanterns[i];
      l.age += dt;
      l.spawnAlpha = Math.min(1, l.spawnAlpha + dt * 2.2);
      l.bobPhase += dt * (l.kind === 'lotus' ? 2.8 : 2.1);
      l.flickerPhase += dt * 7.5;

      // Smoothly ramp visual resonance halo
      const targetGlow = l.clusterSize > 1 ? Math.min(1.2, 0.35 + (l.clusterSize - 1) * 0.28) : 0;
      l.resonanceGlow += (targetGlow - l.resonanceGlow) * Math.min(1, dt * 6);

      // Weight factor (Elder is steadier; Lotus glides quickly)
      const mobility = l.kind === 'elder' ? 0.84 : l.kind === 'lotus' ? 1.18 : 1.0;

      // Ambient river flow (gentle meandering wave)
      const riverWaveY = Math.sin(l.x * 0.008 + elapsedTime * 0.65) * 11;
      let ax = (baseCurrent - l.vx) * 0.72;
      let ay = (riverWaveY - l.vy) * 0.65;

      // Player-painted Silk Current Field
      const painted = flowField.sample(l.x, l.y);
      ax += painted.x * 2.15 * mobility;
      ay += painted.y * 2.15 * mobility;

      // Soft attraction toward nearby Shrine Gate when close (feels generous & magnetic)
      for (const s of shrines) {
        const dx = s.x - l.x;
        const dy = s.y - l.y;
        const d = Math.hypot(dx, dy);
        if (dx > -20 && d < 165 && Math.abs(dy) < s.height * 0.65) {
          ax += (dx / Math.max(20, d)) * 45;
          ay += (dy / Math.max(20, d)) * 55;
        }
      }

      // Apply Hazards (mist chill, wind squall push, shadow vortex swirl)
      const hazardEffect = hazards.sampleForcesAndChill(l.x, l.y, l.clusterSize);
      ax += hazardEffect.fx * mobility;
      ay += hazardEffect.fy * mobility;

      l.vx += ax * dt;
      l.vy += ay * dt;

      // Water damping
      const damp = Math.pow(LANTERN_DAMPING, dt * 60 * 0.14);
      l.vx *= damp;
      l.vy *= damp;

      // Speed cap
      const speed = Math.hypot(l.vx, l.vy);
      if (speed > LANTERN_MAX_SPEED) {
        l.vx = (l.vx / speed) * LANTERN_MAX_SPEED;
        l.vy = (l.vy / speed) * LANTERN_MAX_SPEED;
      }

      l.x += l.vx * dt;
      l.y += l.vy * dt;

      // Visual tilt following horizontal/vertical velocity
      const targetTilt = clamp(l.vy * 0.0028, -0.24, 0.24);
      l.tilt += (targetTilt - l.tilt) * Math.min(1, dt * 8);

      // Keep inside river channel with soft bank cushions
      const minY = RIVER_TOP + l.radius + 8;
      const maxY = RIVER_BOTTOM - l.radius - 8;
      if (l.y < minY) {
        l.y = minY;
        l.vy = Math.abs(l.vy) * 0.45 + 10;
      } else if (l.y > maxY) {
        l.y = maxY;
        l.vy = -Math.abs(l.vy) * 0.45 - 10;
      }

      // Soft left wall cushion once spawned inside
      if (l.age > 1.2 && l.x < 18) {
        l.x = 18;
        l.vx = Math.max(l.vx, 28);
      }

      // Rock obstacle deflection
      this.deflectFromRocks(l, hazards.rocks);

      // Record gentle wake trail
      if (l.wake.length === 0 || Math.hypot(l.x - l.wake[l.wake.length - 1].x, l.y - l.wake[l.wake.length - 1].y) > 9) {
        l.wake.push({ x: l.x, y: l.y });
        if (l.wake.length > 10) l.wake.shift();
      }

      // Warmth calculation — clusters strongly shield lanterns from ambient chill!
      const clusterShield = l.clusterSize > 1 ? Math.max(0.28, 1 - (l.clusterSize - 1) * 0.24) : 1.0;
      const elderKindFactor = l.kind === 'elder' ? 0.65 : l.kind === 'lotus' ? 1.12 : 1.0;
      const totalDrain = (baseDrain * elderKindFactor + hazardEffect.chillRate) * clusterShield;
      l.warmth = Math.max(0, l.warmth - totalDrain * dt);

      // Check Shrine Gate delivery
      let deliveredTo: ShrineGate | null = null;
      for (const s of shrines) {
        if (
          l.x >= s.x - 28 &&
          l.x <= s.x + 42 &&
          Math.abs(l.y - s.y) <= s.height * 0.56
        ) {
          deliveredTo = s;
          break;
        }
      }

      if (deliveredTo) {
        events.delivered.push({ lantern: l, shrine: deliveredTo, clusterSize: l.clusterSize });
        this.lanterns.splice(i, 1);
        continue;
      }

      // Check Extinguished or drifted past river end
      if (l.warmth <= 0.1 || l.x > WORLD_WIDTH + 48) {
        events.extinguished.push(l);
        this.lanterns.splice(i, 1);
      }
    }

    return events;
  }

  private shareWarmth(a: Lantern, b: Lantern, dt: number): void {
    // Both lanterns passively gain a faint harmony warmth bonus
    const harmonyHeal = 1.65 * dt;
    a.warmth = Math.min(a.maxWarmth, a.warmth + harmonyHeal);
    b.warmth = Math.min(b.maxWarmth, b.warmth + harmonyHeal);

    // Elder lanterns radiate extra warmth to weaker neighbors
    if (a.kind === 'elder' && b.warmth < b.maxWarmth) {
      b.warmth = Math.min(b.maxWarmth, b.warmth + 6.2 * dt);
    }
    if (b.kind === 'elder' && a.warmth < a.maxWarmth) {
      a.warmth = Math.min(a.maxWarmth, a.warmth + 6.2 * dt);
    }

    // Standard warmth equalization
    const ratioA = a.warmth / a.maxWarmth;
    const ratioB = b.warmth / b.maxWarmth;
    const diff = ratioA - ratioB;
    if (Math.abs(diff) > 0.03) {
      const flow = diff * 6.0 * dt;
      a.warmth = clamp(a.warmth - flow, 0, a.maxWarmth);
      b.warmth = clamp(b.warmth + flow, 0, b.maxWarmth);
    }
  }

  private deflectFromRocks(l: Lantern, rocks: RockObstacle[]): void {
    for (const r of rocks) {
      const dx = l.x - r.x;
      const dy = l.y - r.y;
      const minDist = r.radius + l.radius + 3;
      const d = Math.hypot(dx, dy);
      if (d < minDist && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        const overlap = minDist - d;
        l.x += nx * overlap;
        l.y += ny * overlap;

        // Slide smoothly along the rock edge rather than bouncing harshly
        const vn = l.vx * nx + l.vy * ny;
        if (vn < 0) {
          l.vx -= nx * vn * 1.25;
          l.vy -= ny * vn * 1.25;
        }
        // Gentle eddy bump forward so lanterns don't stall on the upstream nose
        l.vy += (dy >= 0 ? 1 : -1) * 14 * 0.06;
      }
    }
  }

  private solveResonanceClusters(): { activeClusters: number; maxCluster: number; newLinks: number } {
    const n = this.lanterns.length;
    const parent = new Int32Array(n);
    for (let i = 0; i < n; i++) parent[i] = i;

    const find = (i: number): number => {
      while (parent[i] !== i) {
        parent[i] = parent[parent[i]];
        i = parent[i];
      }
      return i;
    };

    const union = (a: number, b: number): void => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) parent[rb] = ra;
    };

    this.links = [];
    const currentKeys = new Set<string>();
    let newLinks = 0;

    for (let i = 0; i < n; i++) {
      const a = this.lanterns[i];
      for (let j = i + 1; j < n; j++) {
        const b = this.lanterns[j];
        const d = dist(a.x, a.y, b.x, b.y);
        if (d < RESONANCE_RANGE) {
          union(i, j);
          const strength = clamp(1 - d / RESONANCE_RANGE, 0.08, 1);
          this.links.push({
            aId: a.id,
            bId: b.id,
            ax: a.x,
            ay: a.y,
            bx: b.x,
            by: b.y,
            strength,
            hasElder: a.kind === 'elder' || b.kind === 'elder',
            hasLotus: a.kind === 'lotus' || b.kind === 'lotus',
          });
          const key = a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`;
          currentKeys.add(key);
          if (!this.prevLinkKeys.has(key)) {
            newLinks++;
          }
        }
      }
    }

    this.prevLinkKeys = currentKeys;

    // Count sizes
    const sizeMap = new Map<number, number>();
    for (let i = 0; i < n; i++) {
      const root = find(i);
      sizeMap.set(root, (sizeMap.get(root) ?? 0) + 1);
    }

    let activeClusters = 0;
    let maxCluster = n > 0 ? 1 : 0;
    for (const sz of sizeMap.values()) {
      if (sz >= 2) activeClusters++;
      if (sz > maxCluster) maxCluster = sz;
    }

    for (let i = 0; i < n; i++) {
      const root = find(i);
      this.lanterns[i].clusterId = root;
      this.lanterns[i].clusterSize = sizeMap.get(root) ?? 1;
    }

    return { activeClusters, maxCluster, newLinks };
  }
}
