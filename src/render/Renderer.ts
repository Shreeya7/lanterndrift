import {
  PALETTE,
  RIVER_BOTTOM,
  RIVER_TOP,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../core/constants';
import { clamp, createRng, easeOutCubic } from '../core/math';
import type {
  MistBank,
  ResonanceLink,
  ShadowVortex,
  ShrineGate,
  WindSquall,
} from '../core/types';
import type { FlowField } from '../game/FlowField';
import type { HazardSystem } from '../game/HazardSystem';
import type { LanternSystem } from '../game/LanternSystem';
import type { ParticleSystem } from '../game/ParticleSystem';
import { drawAscendingLantern, drawLantern, drawLanternReflection, drawRock, drawShrineGate } from './lanternArt';

export interface RenderContextData {
  elapsedTime: number;
  skyTop: string;
  skyBottom: string;
  riverTop: string;
  riverBottom: string;
  lanterns: LanternSystem;
  hazards: HazardSystem;
  flowField: FlowField;
  particles: ParticleSystem;
  shrines: ShrineGate[];
  showGuideHint: boolean;
  isTitle: boolean;
  screenShake: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  twinkleSpeed: number;
  phase: number;
}

interface ShoreTree {
  x: number;
  height: number;
  width: number;
  layer: number;
}

/**
 * Full-bleed painterly HTML5 Canvas 2D renderer.
 * Maps the 1280×720 logical river seamlessly to any viewport aspect ratio,
 * extending sky & shoreline ink-wash gradients edge-to-edge so there are no black bars.
 */
export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private viewW = 1280;
  private viewH = 720;
  private scale = 1;
  private offsetX = 0;
  private offsetY = 0;
  private stars: Star[] = [];
  private northTrees: ShoreTree[] = [];
  private southReeds: { x: number; h: number; sway: number }[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.initScenery();
    this.resize();
  }

  private initScenery(): void {
    const rng = createRng(20261227);
    for (let i = 0; i < 90; i++) {
      this.stars.push({
        x: rng() * WORLD_WIDTH,
        y: rng() * (RIVER_TOP - 8),
        r: 0.7 + rng() * 1.5,
        twinkleSpeed: 0.9 + rng() * 2.1,
        phase: rng() * Math.PI * 2,
      });
    }
    for (let x = -40; x <= WORLD_WIDTH + 40; x += 28) {
      this.northTrees.push({
        x: x + (rng() - 0.5) * 14,
        height: 22 + rng() * 34,
        width: 18 + rng() * 16,
        layer: rng() < 0.5 ? 0 : 1,
      });
    }
    for (let x = -20; x <= WORLD_WIDTH + 20; x += 22) {
      this.southReeds.push({
        x: x + (rng() - 0.5) * 10,
        h: 18 + rng() * 36,
        sway: rng() * Math.PI * 2,
      });
    }
  }

  public resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.viewW = w;
    this.viewH = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Fit entire 1280×720 arena comfortably while filling margins with atmosphere
    this.scale = Math.min(w / WORLD_WIDTH, h / WORLD_HEIGHT);
    this.offsetX = (w - WORLD_WIDTH * this.scale) * 0.5;
    this.offsetY = (h - WORLD_HEIGHT * this.scale) * 0.5;
  }

  public screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    return {
      x: (clientX - this.offsetX) / this.scale,
      y: (clientY - this.offsetY) / this.scale,
    };
  }

  public render(data: RenderContextData): void {
    const ctx = this.ctx;
    const t = data.elapsedTime;

    // 1. Full-bleed background backdrop (matches current sky & river theme)
    const bgGrad = ctx.createLinearGradient(0, 0, 0, this.viewH);
    bgGrad.addColorStop(0, data.skyTop);
    bgGrad.addColorStop(0.22, data.skyBottom);
    bgGrad.addColorStop(0.32, data.riverTop);
    bgGrad.addColorStop(1, data.riverBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Subtle micro-shake when big cluster triggers or ripple casts
    const shakeX = data.screenShake > 0.01 ? (Math.random() - 0.5) * data.screenShake * 7 : 0;
    const shakeY = data.screenShake > 0.01 ? (Math.random() - 0.5) * data.screenShake * 5 : 0;

    ctx.save();
    ctx.translate(this.offsetX + shakeX, this.offsetY + shakeY);
    ctx.scale(this.scale, this.scale);

    // 2. Sky, stars, moon, and distant ink-wash mountains
    this.drawSkyAndShore(ctx, data, t);

    // 3. River water surface & moonlight reflection path
    this.drawRiverSurface(ctx, data, t);

    // 4. Shadow vortices (below ripples & lanterns)
    for (const v of data.hazards.vortices) {
      this.drawVortex(ctx, v, t);
    }

    // 5. Player-painted luminous current ribbons
    this.drawFlowRibbons(ctx, data.flowField, t);

    // 6. Expanding ripples (including player's Golden Resonance Ripple)
    for (const r of data.particles.ripples) {
      ctx.save();
      ctx.globalAlpha = r.alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.isResonance ? r.lineWidth + 1.2 : r.lineWidth;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();

      if (r.isResonance) {
        ctx.strokeStyle = 'rgba(255, 246, 210, 0.5)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(r.x, r.y, Math.max(2, r.radius - 11), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 7. Lantern water reflections & subtle wake lines
    for (const l of data.lanterns.lanterns) {
      this.drawLanternWake(ctx, l.wake, l.kind);
      drawLanternReflection(ctx, l, t);
    }

    // 8. Sacred Torii Shrine Gates
    for (const s of data.shrines) {
      drawShrineGate(ctx, s, t);
    }

    // 9. Mossy basalt river rocks
    for (const rock of data.hazards.rocks) {
      drawRock(ctx, rock, t);
    }

    // 10. Flame-sharing Resonance silk links
    for (const link of data.lanterns.links) {
      this.drawResonanceLink(ctx, link, t);
    }

    // 11. Floating paper lanterns (sorted slightly by Y for gentle depth overlap)
    const sorted = [...data.lanterns.lanterns].sort((a, b) => a.y - b.y);
    for (const l of sorted) {
      drawLantern(ctx, l, t);
    }

    // 12. Cold Mist Banks & Telegraphed Wind Squalls
    for (const m of data.hazards.mist) {
      this.drawMistBank(ctx, m, t);
    }
    for (const s of data.hazards.squalls) {
      this.drawWindSquall(ctx, s, t);
    }

    // 13. Diegetic Stage I hint gesture (fades out once player drags)
    if (data.showGuideHint && !data.isTitle) {
      this.drawGuideGesture(ctx, t);
    }

    // 14. Ascending sky lanterns (Yi Peng celebration)
    for (const a of data.particles.ascending) {
      drawAscendingLantern(ctx, a);
    }

    // 15. Particles (sparks, embers, petals, steam)
    this.drawParticles(ctx, data.particles);

    // 16. Foreground shoreline reeds & warm festival ambiance vignette
    this.drawForegroundReeds(ctx, t);

    // 17. Floating score & harmony callouts
    this.drawCallouts(ctx, data.particles);

    ctx.restore();
  }

  private drawSkyAndShore(ctx: CanvasRenderingContext2D, data: RenderContextData, t: number): void {
    // Twinkling stars
    for (const s of this.stars) {
      const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * s.twinkleSpeed + s.phase));
      ctx.fillStyle = `rgba(232, 240, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Luminous full moon
    const moonX = WORLD_WIDTH * 0.72;
    const moonY = 54;
    const moonHalo = ctx.createRadialGradient(moonX, moonY, 16, moonX, moonY, 145);
    moonHalo.addColorStop(0, 'rgba(255, 240, 198, 0.34)');
    moonHalo.addColorStop(0.45, 'rgba(255, 224, 160, 0.08)');
    moonHalo.addColorStop(1, 'rgba(255, 224, 160, 0)');
    ctx.fillStyle = moonHalo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 145, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = PALETTE.moonGold;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 26, 0, Math.PI * 2);
    ctx.fill();

    // Distant ink-wash mountain ridge
    ctx.fillStyle = 'rgba(7, 14, 26, 0.65)';
    ctx.beginPath();
    ctx.moveTo(-200, RIVER_TOP);
    ctx.lineTo(140, RIVER_TOP - 46);
    ctx.lineTo(340, RIVER_TOP - 18);
    ctx.lineTo(540, RIVER_TOP - 58);
    ctx.lineTo(790, RIVER_TOP - 22);
    ctx.lineTo(1040, RIVER_TOP - 52);
    ctx.lineTo(WORLD_WIDTH + 200, RIVER_TOP - 26);
    ctx.lineTo(WORLD_WIDTH + 200, RIVER_TOP + 2);
    ctx.lineTo(-200, RIVER_TOP + 2);
    ctx.closePath();
    ctx.fill();

    // North bank dark earth lip + pine silhouettes
    for (const tr of this.northTrees) {
      ctx.fillStyle = tr.layer === 0 ? '#07121f' : '#0b1829';
      ctx.beginPath();
      ctx.moveTo(tr.x, RIVER_TOP - tr.height);
      ctx.lineTo(tr.x - tr.width * 0.5, RIVER_TOP + 2);
      ctx.lineTo(tr.x + tr.width * 0.5, RIVER_TOP + 2);
      ctx.closePath();
      ctx.fill();
    }

    // Distant festival bank string lights
    ctx.save();
    for (let x = 90; x < WORLD_WIDTH - 120; x += 72) {
      const ly = RIVER_TOP - 6 + Math.sin(x * 0.03) * 2;
      const pulse = 0.55 + 0.3 * Math.sin(t * 2 + x * 0.1);
      ctx.fillStyle = `rgba(255, 198, 110, ${pulse * 0.35})`;
      ctx.beginPath();
      ctx.arc(x, ly, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 232, 168, ${pulse})`;
      ctx.beginPath();
      ctx.arc(x, ly, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Suppress unused param warning while keeping theme-responsive signature
    void data;
  }

  private drawRiverSurface(ctx: CanvasRenderingContext2D, data: RenderContextData, t: number): void {
    // River body gradient clipped cleanly with soft bank glow
    const rGrad = ctx.createLinearGradient(0, RIVER_TOP, 0, RIVER_BOTTOM);
    rGrad.addColorStop(0, data.riverTop);
    rGrad.addColorStop(0.5, data.riverBottom);
    rGrad.addColorStop(1, data.riverTop);
    ctx.fillStyle = rGrad;
    ctx.fillRect(-200, RIVER_TOP, WORLD_WIDTH + 400, RIVER_BOTTOM - RIVER_TOP);

    // Moonlight shimmer column on water
    const moonX = WORLD_WIDTH * 0.72;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 18; i++) {
      const y = RIVER_TOP + 16 + i * 28;
      const spread = 24 + i * 4.8;
      const drift = Math.sin(t * 1.6 + i * 0.7) * 14;
      const alpha = (0.045 + 0.025 * Math.sin(t * 2.4 + i)) * (1 - i / 22);
      ctx.fillStyle = `rgba(255, 236, 188, ${alpha})`;
      ctx.beginPath();
      ctx.ellipse(moonX + drift, y, spread, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Flowing water current sheen lines
    ctx.save();
    ctx.strokeStyle = 'rgba(175, 212, 245, 0.08)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 14; i++) {
      const baseY = RIVER_TOP + 26 + ((i * 37) % (RIVER_BOTTOM - RIVER_TOP - 44));
      const speed = 26 + (i % 4) * 9;
      const xStart = ((i * 193 + t * speed) % (WORLD_WIDTH + 220)) - 110;
      const len = 70 + (i % 3) * 38;
      ctx.beginPath();
      ctx.moveTo(xStart, baseY);
      ctx.bezierCurveTo(
        xStart + len * 0.35,
        baseY + Math.sin(t + i) * 5,
        xStart + len * 0.7,
        baseY - Math.sin(t + i) * 5,
        xStart + len,
        baseY,
      );
      ctx.stroke();
    }
    ctx.restore();

    // Subtle shoreline foam edges
    ctx.strokeStyle = 'rgba(180, 215, 245, 0.16)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-200, RIVER_TOP + 2);
    ctx.lineTo(WORLD_WIDTH + 200, RIVER_TOP + 2);
    ctx.moveTo(-200, RIVER_BOTTOM - 2);
    ctx.lineTo(WORLD_WIDTH + 200, RIVER_BOTTOM - 2);
    ctx.stroke();
  }

  private drawFlowRibbons(ctx: CanvasRenderingContext2D, flowField: FlowField, t: number): void {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const ribbon of flowField.ribbons) {
      const pts = ribbon.points;
      if (pts.length < 2) continue;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const lifeT = clamp(1 - b.age / b.life, 0, 1);
        const taper = Math.sin((i / pts.length) * Math.PI);
        const alpha = lifeT * taper * 0.56;
        if (alpha <= 0.01) continue;

        ctx.strokeStyle = `rgba(247, 217, 150, ${alpha})`;
        ctx.lineWidth = 2.2 + taper * 5.2 * lifeT;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        // Luminous inner core
        ctx.strokeStyle = `rgba(255, 248, 224, ${alpha * 0.85})`;
        ctx.lineWidth = 1.1 + taper * 1.8 * lifeT;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        // Subtle chevron arrow along active silk current to reinforce direction
        if (i % 7 === 0 && lifeT > 0.25) {
          const ang = Math.atan2(b.dy, b.dx);
          const pulse = 0.8 + 0.2 * Math.sin(t * 7 + i);
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(ang);
          ctx.strokeStyle = `rgba(255, 238, 186, ${alpha * 0.9 * pulse})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-5, -4);
          ctx.lineTo(2, 0);
          ctx.lineTo(-5, 4);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }

  private drawLanternWake(ctx: CanvasRenderingContext2D, wake: { x: number; y: number }[], kind: string): void {
    if (wake.length < 2) return;
    ctx.save();
    for (let i = 1; i < wake.length; i++) {
      const a = wake[i - 1];
      const b = wake[i];
      const ratio = i / wake.length;
      ctx.strokeStyle =
        kind === 'lotus'
          ? `rgba(110, 230, 200, ${ratio * 0.14})`
          : `rgba(255, 215, 145, ${ratio * 0.14})`;
      ctx.lineWidth = 1 + ratio * 2.2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawResonanceLink(ctx: CanvasRenderingContext2D, link: ResonanceLink, t: number): void {
    const midX = (link.ax + link.bx) * 0.5;
    const midY = (link.ay + link.by) * 0.5 + Math.sin(t * 4.2 + link.aId * 1.3) * 8;
    const alpha = 0.28 + link.strength * 0.52;
    const strokeRgb = link.hasLotus ? '110, 240, 205' : link.hasElder ? '255, 145, 98' : '255, 224, 148';

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // Outer warm aura line
    ctx.strokeStyle = `rgba(${strokeRgb}, ${alpha * 0.45})`;
    ctx.lineWidth = 4 + link.strength * 3;
    ctx.beginPath();
    ctx.moveTo(link.ax, link.ay);
    ctx.quadraticCurveTo(midX, midY, link.bx, link.by);
    ctx.stroke();

    // Inner bright silk thread
    ctx.strokeStyle = `rgba(255, 248, 222, ${alpha * 0.9})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(link.ax, link.ay);
    ctx.quadraticCurveTo(midX, midY, link.bx, link.by);
    ctx.stroke();

    // Traveling warmth spark along the tether
    const flowT = (t * 0.85 + (link.aId + link.bId) * 0.21) % 1;
    const inv = 1 - flowT;
    const sx = inv * inv * link.ax + 2 * inv * flowT * midX + flowT * flowT * link.bx;
    const sy = inv * inv * link.ay + 2 * inv * flowT * midY + flowT * flowT * link.by;
    ctx.fillStyle = '#fff9df';
    ctx.beginPath();
    ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawMistBank(ctx: CanvasRenderingContext2D, m: MistBank, t: number): void {
    const alpha = (1 - m.dispersed * 0.78) * 0.62;
    if (alpha <= 0.04) return;
    ctx.save();
    ctx.translate(m.x, m.y);
    for (let i = 0; i < 3; i++) {
      const ox = Math.sin(t * 0.55 + i * 2.2 + m.phase) * 22;
      const oy = Math.cos(t * 0.4 + i * 1.9) * 10;
      const grad = ctx.createRadialGradient(ox, oy, 10, ox, oy, m.rx * (0.9 - i * 0.14));
      grad.addColorStop(0, `rgba(116, 152, 198, ${alpha * 0.42})`);
      grad.addColorStop(0.55, `rgba(74, 108, 152, ${alpha * 0.24})`);
      grad.addColorStop(1, 'rgba(60, 88, 130, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(ox, oy, m.rx * (1 - i * 0.12), m.ry * (1 - i * 0.08), 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle chill snowflake/mist indicator ring when dense
    if (m.dispersed < 0.35) {
      ctx.strokeStyle = `rgba(165, 208, 250, ${0.14 * (1 - m.dispersed * 2)})`;
      ctx.lineWidth = 1.1;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.ellipse(0, 0, m.rx * 0.88, m.ry * 0.82, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  private drawWindSquall(ctx: CanvasRenderingContext2D, s: WindSquall, t: number): void {
    if (!s.isTelegraphing && s.intensity <= 0.01) return;
    ctx.save();
    ctx.translate(s.x, s.y);

    const hw = s.width * 0.5;
    const hh = s.height * 0.5;

    // Soft dashed gust zone boundary
    const boxAlpha = s.isTelegraphing ? 0.18 + 0.12 * Math.sin(t * 10) : 0.24 * s.intensity;
    ctx.strokeStyle = `rgba(176, 224, 255, ${boxAlpha})`;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([7, 7]);
    ctx.strokeRect(-hw, -hh, s.width, s.height);
    ctx.setLineDash([]);

    // Moving wind streaks indicating push direction
    const streakAlpha = s.isTelegraphing ? 0.28 : 0.62 * s.intensity;
    const ang = Math.atan2(s.dirY, s.dirX);
    ctx.rotate(ang);
    ctx.strokeStyle = `rgba(205, 234, 255, ${streakAlpha})`;
    ctx.lineWidth = s.isTelegraphing ? 1.4 : 2.1;

    const count = 6;
    for (let i = 0; i < count; i++) {
      const lane = ((i / (count - 1)) - 0.5) * (s.width * 0.72);
      const prog = ((t * (s.isTelegraphing ? 0.7 : 2.2) + i * 0.37) % 1) - 0.5;
      const px = prog * s.height * 0.85;
      ctx.beginPath();
      ctx.moveTo(px - 22, lane);
      ctx.lineTo(px + 22, lane);
      ctx.stroke();

      // Tiny arrow tip
      ctx.beginPath();
      ctx.moveTo(px + 15, lane - 4);
      ctx.lineTo(px + 23, lane);
      ctx.lineTo(px + 15, lane + 4);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawVortex(ctx: CanvasRenderingContext2D, v: ShadowVortex, _t: number): void {
    const active = 1 - v.calmed * 0.75;
    ctx.save();
    ctx.translate(v.x, v.y);

    // Deep indigo sinkhole gradient
    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, v.radius);
    g.addColorStop(0, `rgba(10, 6, 24, ${0.85 * active})`);
    g.addColorStop(0.45, `rgba(48, 30, 88, ${0.38 * active})`);
    g.addColorStop(1, 'rgba(20, 14, 42, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, v.radius, 0, Math.PI * 2);
    ctx.fill();

    // Rotating spiral arms
    ctx.rotate(v.spinAngle);
    for (let arm = 0; arm < 3; arm++) {
      ctx.save();
      ctx.rotate((Math.PI * 2 * arm) / 3);
      ctx.strokeStyle =
        v.calmed > 0.35
          ? `rgba(165, 215, 245, ${0.28})`
          : `rgba(155, 118, 224, ${0.38 * active})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let step = 0; step <= 26; step++) {
        const f = step / 26;
        const rad = 10 + f * (v.radius * 0.88);
        const theta = f * 2.55;
        const x = Math.cos(theta) * rad;
        const y = Math.sin(theta) * rad;
        if (step === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawGuideGesture(ctx: CanvasRenderingContext2D, t: number): void {
    const prog = (t * 0.55) % 1;
    const x0 = 260;
    const y0 = 330;
    const x1 = 520;
    const y1 = 385;
    const cx = x0 + (x1 - x0) * prog;
    const cy = y0 + (y1 - y0) * prog + Math.sin(prog * Math.PI) * -42;
    const alpha = Math.sin(prog * Math.PI) * 0.72;

    ctx.save();
    ctx.strokeStyle = `rgba(255, 232, 168, ${alpha * 0.65})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 9]);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) * 0.5, 280, x1, y1);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = `rgba(255, 242, 198, ${alpha})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 224, 148, ${alpha * 0.8})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, ps: ParticleSystem): void {
    for (const p of ps.particles) {
      const lifeT = clamp(1 - p.age / p.life, 0, 1);
      ctx.save();
      ctx.globalAlpha = p.alpha * lifeT;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);

      if (p.kind === 'petal') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'star') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (Math.PI * 0.5) * k;
          ctx.lineTo(Math.cos(a) * p.size * 1.4, Math.sin(a) * p.size * 1.4);
          ctx.lineTo(Math.cos(a + 0.785) * p.size * 0.45, Math.sin(a + 0.785) * p.size * 0.45);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        if (p.kind === 'spark' || p.kind === 'ember') {
          ctx.globalCompositeOperation = 'screen';
        }
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private drawForegroundReeds(ctx: CanvasRenderingContext2D, t: number): void {
    // Dark foreground embankment strip
    const bankGrad = ctx.createLinearGradient(0, RIVER_BOTTOM, 0, WORLD_HEIGHT + 160);
    bankGrad.addColorStop(0, '#071221');
    bankGrad.addColorStop(1, '#040812');
    ctx.fillStyle = bankGrad;
    ctx.fillRect(-200, RIVER_BOTTOM, WORLD_WIDTH + 400, 260);

    // Swaying river reeds along foreground shore
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 32, 48, 0.92)';
    ctx.lineWidth = 2.6;
    for (const reed of this.southReeds) {
      const sway = Math.sin(t * 1.15 + reed.sway) * 6;
      ctx.beginPath();
      ctx.moveTo(reed.x, RIVER_BOTTOM + 6);
      ctx.quadraticCurveTo(reed.x + sway * 0.4, RIVER_BOTTOM - reed.h * 0.45, reed.x + sway, RIVER_BOTTOM - reed.h);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawCallouts(ctx: CanvasRenderingContext2D, ps: ParticleSystem): void {
    for (const c of ps.callouts) {
      const prog = clamp(c.age / c.life, 0, 1);
      const pop = easeOutCubic(Math.min(1, prog * 4));
      const alpha = prog < 0.7 ? 1 : 1 - (prog - 0.7) / 0.3;

      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.scale * (0.85 + 0.15 * pop), c.scale * (0.85 + 0.15 * pop));
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.textAlign = 'center';

      ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(5, 10, 20, 0.72)';
      ctx.fillText(c.text, 1.5, 1.5);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, 0, 0);

      if (c.subtext) {
        ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillStyle = 'rgba(255, 240, 200, 0.92)';
        ctx.fillText(c.subtext, 0, 15);
      }

      ctx.restore();
    }
  }
}
