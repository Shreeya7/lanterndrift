import {
  FLOW_BRUSH_RADIUS,
  FLOW_CELL_H,
  FLOW_CELL_W,
  FLOW_COLS,
  FLOW_DECAY,
  FLOW_MAX_FORCE,
  FLOW_ROWS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../core/constants';
import { clamp } from '../core/math';
import type { FlowRibbon, Vec2 } from '../core/types';

/**
 * Smooth 2D vector field capturing the currents painted by the player.
 * Also maintains luminous silk ribbons that visually communicate direction & fade.
 */
export class FlowField {
  private vx: Float32Array;
  private vy: Float32Array;
  public ribbons: FlowRibbon[] = [];
  private nextRibbonId = 1;
  private activeRibbon: FlowRibbon | null = null;

  constructor() {
    this.vx = new Float32Array(FLOW_COLS * FLOW_ROWS);
    this.vy = new Float32Array(FLOW_COLS * FLOW_ROWS);
  }

  public clear(): void {
    this.vx.fill(0);
    this.vy.fill(0);
    this.ribbons = [];
    this.activeRibbon = null;
  }

  public beginStroke(x: number, y: number): void {
    this.activeRibbon = {
      id: this.nextRibbonId++,
      points: [{ x, y, dx: 0, dy: 0, age: 0, life: 1.9 }],
      alpha: 1,
    };
    this.ribbons.push(this.activeRibbon);
    if (this.ribbons.length > 18) {
      this.ribbons.shift();
    }
  }

  public endStroke(): void {
    this.activeRibbon = null;
  }

  /**
   * Inject directional flow along a drag segment using a smooth radial falloff kernel.
   */
  public applyStroke(fromX: number, fromY: number, toX: number, toY: number): void {
    const dx = toX - fromX;
    const dy = toY - fromY;
    const segLen = Math.hypot(dx, dy);
    if (segLen < 1.2) return;

    const dirX = dx / segLen;
    const dirY = dy / segLen;
    const force = clamp(segLen * 10.5, 48, FLOW_MAX_FORCE);

    const minCol = clamp(Math.floor((Math.min(fromX, toX) - FLOW_BRUSH_RADIUS) / FLOW_CELL_W), 0, FLOW_COLS - 1);
    const maxCol = clamp(Math.ceil((Math.max(fromX, toX) + FLOW_BRUSH_RADIUS) / FLOW_CELL_W), 0, FLOW_COLS - 1);
    const minRow = clamp(Math.floor((Math.min(fromY, toY) - FLOW_BRUSH_RADIUS) / FLOW_CELL_H), 0, FLOW_ROWS - 1);
    const maxRow = clamp(Math.ceil((Math.max(fromY, toY) + FLOW_BRUSH_RADIUS) / FLOW_CELL_H), 0, FLOW_ROWS - 1);

    for (let r = minRow; r <= maxRow; r++) {
      const cy = (r + 0.5) * FLOW_CELL_H;
      for (let c = minCol; c <= maxCol; c++) {
        const cx = (c + 0.5) * FLOW_CELL_W;
        const d = pointToSegmentDistance(cx, cy, fromX, fromY, toX, toY);
        if (d >= FLOW_BRUSH_RADIUS) continue;
        const falloff = Math.pow(1 - d / FLOW_BRUSH_RADIUS, 1.45);
        const idx = r * FLOW_COLS + c;
        this.vx[idx] = clamp(this.vx[idx] + dirX * force * falloff * 0.42, -FLOW_MAX_FORCE, FLOW_MAX_FORCE);
        this.vy[idx] = clamp(this.vy[idx] + dirY * force * falloff * 0.42, -FLOW_MAX_FORCE, FLOW_MAX_FORCE);
      }
    }

    if (this.activeRibbon) {
      const last = this.activeRibbon.points[this.activeRibbon.points.length - 1];
      if (!last || Math.hypot(toX - last.x, toY - last.y) >= 8) {
        this.activeRibbon.points.push({
          x: toX,
          y: toY,
          dx: dirX,
          dy: dirY,
          age: 0,
          life: 1.9,
        });
        if (this.activeRibbon.points.length > 52) {
          this.activeRibbon.points.shift();
        }
      }
    }
  }

  /** Bilinear sample of the painted flow field at world coordinate (x, y). */
  public sample(x: number, y: number): Vec2 {
    const gx = clamp(x / FLOW_CELL_W - 0.5, 0, FLOW_COLS - 1.001);
    const gy = clamp(y / FLOW_CELL_H - 0.5, 0, FLOW_ROWS - 1.001);

    const c0 = Math.floor(gx);
    const r0 = Math.floor(gy);
    const c1 = Math.min(FLOW_COLS - 1, c0 + 1);
    const r1 = Math.min(FLOW_ROWS - 1, r0 + 1);
    const fx = gx - c0;
    const fy = gy - r0;

    const i00 = r0 * FLOW_COLS + c0;
    const i10 = r0 * FLOW_COLS + c1;
    const i01 = r1 * FLOW_COLS + c0;
    const i11 = r1 * FLOW_COLS + c1;

    const topX = this.vx[i00] * (1 - fx) + this.vx[i10] * fx;
    const botX = this.vx[i01] * (1 - fx) + this.vx[i11] * fx;
    const topY = this.vy[i00] * (1 - fx) + this.vy[i10] * fx;
    const botY = this.vy[i01] * (1 - fx) + this.vy[i11] * fx;

    return {
      x: topX * (1 - fy) + botX * fy,
      y: topY * (1 - fy) + botY * fy,
    };
  }

  /** Exponential decay of water currents & silk ribbons. */
  public update(dt: number): void {
    const decayFactor = Math.exp(-FLOW_DECAY * dt);
    for (let i = 0; i < this.vx.length; i++) {
      this.vx[i] *= decayFactor;
      this.vy[i] *= decayFactor;
      if (Math.abs(this.vx[i]) < 0.25) this.vx[i] = 0;
      if (Math.abs(this.vy[i]) < 0.25) this.vy[i] = 0;
    }

    for (let i = this.ribbons.length - 1; i >= 0; i--) {
      const ribbon = this.ribbons[i];
      for (let j = ribbon.points.length - 1; j >= 0; j--) {
        const pt = ribbon.points[j];
        pt.age += dt;
        // Gently drift the ribbon with the river so it feels liquid
        pt.x += pt.dx * 16 * dt;
        pt.y += pt.dy * 10 * dt;
        if (pt.x < -40 || pt.x > WORLD_WIDTH + 40 || pt.y < -40 || pt.y > WORLD_HEIGHT + 40) {
          pt.age = pt.life;
        }
        if (pt.age >= pt.life) {
          ribbon.points.splice(j, 1);
        }
      }
      if (ribbon.points.length < 2 && ribbon !== this.activeRibbon) {
        this.ribbons.splice(i, 1);
      }
    }
  }
}

function pointToSegmentDistance(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = clamp(((px - ax) * vx + (py - ay) * vy) / lenSq, 0, 1);
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}
