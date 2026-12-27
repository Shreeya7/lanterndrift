import { PALETTE } from '../core/constants';
import { clamp, createRng } from '../core/math';
import type { AscendingLantern, Lantern, LanternKind, RockObstacle, ShrineGate } from '../core/types';

function lanternPalette(kind: LanternKind) {
  if (kind === 'elder') {
    return {
      glowRgb: '245, 96, 66',
      bodyOuter: '#c43b2c',
      bodyMid: '#f27848',
      bodyCore: '#ffe6ae',
      wood: '#3a1a12',
      rim: '#ffd399',
    };
  }
  if (kind === 'lotus') {
    return {
      glowRgb: '94, 230, 197',
      bodyOuter: '#1c8c7b',
      bodyMid: '#4ed9b8',
      bodyCore: '#e8fff7',
      wood: '#12332e',
      rim: '#c4fff0',
    };
  }
  return {
    glowRgb: '255, 190, 85',
    bodyOuter: '#d98324',
    bodyMid: '#ffc55c',
    bodyCore: '#fff6cc',
    wood: '#452514',
    rim: '#ffe7aa',
  };
}

/** Draws the soft upside-down reflection of a floating lantern on the river water. */
export function drawLanternReflection(ctx: CanvasRenderingContext2D, l: Lantern, time: number): void {
  const warmthRatio = clamp(l.warmth / l.maxWarmth, 0.08, 1);
  const pal = lanternPalette(l.kind);
  const shimmer = Math.sin(time * 3.8 + l.bobPhase) * 2.5;
  const rx = l.x + shimmer;
  const ry = l.y + l.radius * 1.45;
  const alpha = l.spawnAlpha * (0.22 + warmthRatio * 0.28 + l.resonanceGlow * 0.14);

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const grad = ctx.createRadialGradient(rx, ry, 2, rx, ry, l.radius * 2.15);
  grad.addColorStop(0, `rgba(${pal.glowRgb}, ${alpha * 0.72})`);
  grad.addColorStop(0.55, `rgba(${pal.glowRgb}, ${alpha * 0.28})`);
  grad.addColorStop(1, `rgba(${pal.glowRgb}, 0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(rx, ry, l.radius * 1.85, l.radius * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();

  // Horizontal water shimmer bars
  ctx.fillStyle = `rgba(${pal.glowRgb}, ${alpha * 0.35})`;
  for (let i = 0; i < 3; i++) {
    const wy = ry - 6 + i * 8;
    const ww = (l.radius * (1.2 - i * 0.24)) * (0.85 + 0.15 * Math.sin(time * 6 + i + l.bobPhase));
    ctx.fillRect(rx - ww * 0.5 + Math.sin(time * 4 + i * 2) * 3, wy, ww, 2);
  }
  ctx.restore();
}

/** Draws the handcrafted floating paper lantern (Wish, Elder, or Lotus). */
export function drawLantern(ctx: CanvasRenderingContext2D, l: Lantern, time: number): void {
  const warmthRatio = clamp(l.warmth / l.maxWarmth, 0, 1);
  const flicker = 0.9 + Math.sin(l.flickerPhase) * 0.06 + Math.sin(l.flickerPhase * 2.3) * 0.04;
  const glowScale = (0.62 + warmthRatio * 0.68) * flicker + l.resonanceGlow * 0.32;
  const pal = lanternPalette(l.kind);
  const bobY = Math.sin(time * 2.4 + l.bobPhase) * 2.2;

  ctx.save();
  ctx.translate(l.x, l.y + bobY);
  ctx.globalAlpha = l.spawnAlpha;

  // 1. Warm additive halo
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const haloR = l.radius * (2.6 + glowScale * 0.95);
  const halo = ctx.createRadialGradient(0, 0, l.radius * 0.25, 0, 0, haloR);
  halo.addColorStop(0, `rgba(${pal.glowRgb}, ${(0.28 + warmthRatio * 0.32 + l.resonanceGlow * 0.16) * flicker})`);
  halo.addColorStop(0.42, `rgba(${pal.glowRgb}, ${(0.1 + warmthRatio * 0.12) * flicker})`);
  halo.addColorStop(1, `rgba(${pal.glowRgb}, 0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, haloR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Subtle tilt with river velocity
  ctx.rotate(l.tilt);

  // 2. Wooden raft base / lotus petals
  if (l.kind === 'lotus') {
    ctx.save();
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 * i) / 8 + Math.sin(time * 0.7 + l.bobPhase) * 0.04;
      ctx.save();
      ctx.rotate(angle);
      ctx.fillStyle = i % 2 === 0 ? '#1b776a' : '#2ea894';
      ctx.beginPath();
      ctx.ellipse(l.radius * 0.85, 0, l.radius * 0.62, l.radius * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(180, 255, 236, 0.35)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  } else {
    // Floating square cedar tray (Tōrō Nagashi style)
    const trayW = l.radius * 2.15;
    const trayH = l.radius * 0.42;
    ctx.fillStyle = pal.wood;
    roundRect(ctx, -trayW * 0.5, l.radius * 0.52, trayW, trayH, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 215, 150, 0.18)';
    ctx.fillRect(-trayW * 0.42, l.radius * 0.56, trayW * 0.84, 1.8);
  }

  // 3. Paper lantern body
  const w = l.kind === 'elder' ? l.radius * 1.62 : l.kind === 'lotus' ? l.radius * 1.38 : l.radius * 1.48;
  const h = l.kind === 'elder' ? l.radius * 1.78 : l.kind === 'lotus' ? l.radius * 1.32 : l.radius * 1.56;
  const topY = -h * 0.58;

  const bodyGrad = ctx.createRadialGradient(0, -h * 0.02, 2, 0, 0, Math.max(w, h) * 0.72);
  bodyGrad.addColorStop(0, pal.bodyCore);
  bodyGrad.addColorStop(0.55, warmthRatio > 0.35 ? pal.bodyMid : '#8c5d41');
  bodyGrad.addColorStop(1, warmthRatio > 0.25 ? pal.bodyOuter : '#3f2e2b');

  ctx.fillStyle = bodyGrad;
  if (l.kind === 'lotus') {
    ctx.beginPath();
    ctx.arc(0, 0, l.radius * 0.72, 0, Math.PI * 2);
    ctx.fill();
  } else {
    roundRect(ctx, -w * 0.5, topY, w, h, l.kind === 'elder' ? 9 : 6);
    ctx.fill();

    // Subtle paper crease / bamboo frame ribs
    ctx.strokeStyle = 'rgba(72, 32, 16, 0.32)';
    ctx.lineWidth = 1.25;
    roundRect(ctx, -w * 0.5, topY, w, h, l.kind === 'elder' ? 9 : 6);
    ctx.stroke();

    // Vertical ribs
    ctx.beginPath();
    ctx.moveTo(-w * 0.22, topY + 2);
    ctx.lineTo(-w * 0.22, topY + h - 2);
    ctx.moveTo(w * 0.22, topY + 2);
    ctx.lineTo(w * 0.22, topY + h - 2);
    ctx.strokeStyle = 'rgba(85, 38, 16, 0.22)';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Top wooden rim
    ctx.fillStyle = pal.wood;
    roundRect(ctx, -w * 0.56, topY - 3, w * 1.12, 5.5, 2.5);
    ctx.fill();

    // Elder golden ornament ring
    if (l.kind === 'elder') {
      ctx.strokeStyle = 'rgba(255, 224, 150, 0.7)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-w * 0.44, topY + h * 0.5);
      ctx.lineTo(w * 0.44, topY + h * 0.5);
      ctx.stroke();
    }
  }

  // 4. Inner flickering flame core
  if (warmthRatio > 0.05) {
    const flameR = (4.5 + warmthRatio * 5.2) * flicker;
    const fGrad = ctx.createRadialGradient(0, -1, 0.5, 0, -1, flameR);
    fGrad.addColorStop(0, '#ffffff');
    fGrad.addColorStop(0.45, pal.rim);
    fGrad.addColorStop(1, `rgba(${pal.glowRgb}, 0)`);
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.arc(0, -1, flameR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Delicate diegetic warmth ring when getting cold (< 65% warmth)
  if (warmthRatio < 0.68) {
    const ringAlpha = clamp((0.68 - warmthRatio) * 1.4, 0, 0.85);
    ctx.strokeStyle = warmthRatio < 0.3 ? `rgba(255, 110, 90, ${ringAlpha})` : `rgba(255, 220, 145, ${ringAlpha * 0.75})`;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(0, 0, l.radius + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * warmthRatio);
    ctx.stroke();
  }

  // 6. Small harmony crest dot when tethered into a 2+ cluster
  if (l.clusterSize >= 2) {
    ctx.strokeStyle = `rgba(255, 232, 168, ${0.22 + l.resonanceGlow * 0.25})`;
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, l.radius + 11, time * 0.7 + l.bobPhase, time * 0.7 + l.bobPhase + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

/** Draws ascending sky lanterns lifted off the river in Yi Peng celebration. */
export function drawAscendingLantern(ctx: CanvasRenderingContext2D, a: AscendingLantern): void {
  const pal = lanternPalette(a.kind);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.scale(a.scale, a.scale);
  ctx.globalAlpha = a.alpha;

  ctx.globalCompositeOperation = 'screen';
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 46);
  halo.addColorStop(0, `rgba(${pal.glowRgb}, 0.52)`);
  halo.addColorStop(1, `rgba(${pal.glowRgb}, 0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalCompositeOperation = 'source-over';
  const grad = ctx.createRadialGradient(0, 2, 2, 0, 0, 18);
  grad.addColorStop(0, '#fff7d4');
  grad.addColorStop(0.6, pal.bodyMid);
  grad.addColorStop(1, pal.bodyOuter);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-10, -14);
  ctx.quadraticCurveTo(-15, -2, -9, 13);
  ctx.lineTo(9, 13);
  ctx.quadraticCurveTo(15, -2, 10, -14);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/** Draws a sacred Torii Shrine Gate spanning the eastern edge of the river. */
export function drawShrineGate(ctx: CanvasRenderingContext2D, s: ShrineGate, time: number): void {
  const halfH = s.height * 0.5;
  const pulse = s.pulseTimer > 0 ? Math.sin(s.pulseTimer * Math.PI * 2) * 0.5 + 0.5 : 0;
  const isSanctuary = Boolean(s.sanctuary);
  const accentRgb = isSanctuary ? '94, 230, 197' : '255, 188, 92';
  const pillarColor = isSanctuary ? '#1c6d63' : PALETTE.toriiRed;
  const beamColor = isSanctuary ? '#49d6b6' : PALETTE.toriiHighlight;

  ctx.save();
  ctx.translate(s.x, s.y);

  // Soft welcoming light corridor extending upstream
  const corridor = ctx.createLinearGradient(-155, 0, 32, 0);
  corridor.addColorStop(0, `rgba(${accentRgb}, 0)`);
  corridor.addColorStop(0.75, `rgba(${accentRgb}, ${0.09 + pulse * 0.14})`);
  corridor.addColorStop(1, `rgba(${accentRgb}, ${0.22 + pulse * 0.22})`);
  ctx.fillStyle = corridor;
  ctx.beginPath();
  ctx.moveTo(-155, -halfH * 0.85);
  ctx.lineTo(32, -halfH);
  ctx.lineTo(32, halfH);
  ctx.lineTo(-155, halfH * 0.85);
  ctx.closePath();
  ctx.fill();

  // Shimmering threshold water line
  ctx.save();
  ctx.strokeStyle = `rgba(${accentRgb}, ${0.42 + Math.sin(time * 2.5) * 0.12 + pulse * 0.35})`;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 8]);
  ctx.lineDashOffset = -time * 18;
  ctx.beginPath();
  ctx.moveTo(0, -halfH + 8);
  ctx.lineTo(0, halfH - 8);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // North & South Torii pillars
  const pillarPositions = [-halfH, halfH];
  pillarPositions.forEach((py) => {
    // Stone base reflection
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, py + 5, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pillar
    ctx.fillStyle = '#241517';
    roundRect(ctx, -9, py - 11, 18, 22, 4);
    ctx.fill();
    ctx.fillStyle = pillarColor;
    roundRect(ctx, -7, py - 9, 14, 18, 3);
    ctx.fill();

    // Glowing hanging gate lantern
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const lg = ctx.createRadialGradient(0, py, 2, 0, py, 34 + pulse * 14);
    lg.addColorStop(0, `rgba(${accentRgb}, ${0.65 + pulse * 0.25})`);
    lg.addColorStop(1, `rgba(${accentRgb}, 0)`);
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(0, py, 34 + pulse * 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = isSanctuary ? '#c9fff1' : '#ffeeb5';
    ctx.beginPath();
    ctx.arc(0, py, 5.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Top & bottom curved crossbeam caps (overhead stylized Torii bar)
  ctx.fillStyle = beamColor;
  ctx.globalAlpha = 0.25;
  ctx.fillRect(10, -halfH, 8, s.height);
  ctx.globalAlpha = 1;

  // Label badge floating cleanly behind the gate
  ctx.fillStyle = isSanctuary ? 'rgba(182, 255, 236, 0.92)' : 'rgba(255, 232, 180, 0.88)';
  ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(s.label.toUpperCase(), 38, -halfH - 12);
  if (s.multiplier > 1.05) {
    ctx.fillStyle = isSanctuary ? '#6df2d3' : '#ffd27a';
    ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(`×${s.multiplier.toFixed(1)}`, 38, -halfH + 3);
  }

  ctx.restore();
}

/** Draws a mossy basalt river rock with optional glowing stone lantern (Tōrō). */
export function drawRock(ctx: CanvasRenderingContext2D, r: RockObstacle, time: number): void {
  const rng = createRng(r.seed);
  const pts: { x: number; y: number }[] = [];
  const count = 9;
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count;
    const rad = r.radius * (0.86 + rng() * 0.24);
    pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad * 0.92 });
  }

  ctx.save();
  ctx.translate(r.x, r.y);

  // Soft white water wake around rock
  ctx.strokeStyle = 'rgba(185, 215, 240, 0.16)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(-2, 1, r.radius + 7 + Math.sin(time * 2 + r.seed) * 2, r.radius * 0.92 + 6, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Ambient shadow
  ctx.fillStyle = 'rgba(2, 8, 16, 0.55)';
  ctx.beginPath();
  ctx.ellipse(4, 6, r.radius * 1.02, r.radius * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rock silhouette
  ctx.beginPath();
  pts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  const rockGrad = ctx.createRadialGradient(-r.radius * 0.28, -r.radius * 0.3, 4, 0, 0, r.radius * 1.2);
  rockGrad.addColorStop(0, '#3a4b5d');
  rockGrad.addColorStop(0.6, '#212e3d');
  rockGrad.addColorStop(1, '#121b26');
  ctx.fillStyle = rockGrad;
  ctx.fill();

  ctx.strokeStyle = 'rgba(165, 198, 224, 0.2)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Subtle moss patches
  ctx.fillStyle = 'rgba(54, 108, 86, 0.46)';
  ctx.beginPath();
  ctx.ellipse(-r.radius * 0.22, -r.radius * 0.2, r.radius * 0.42, r.radius * 0.26, -0.4, 0, Math.PI * 2);
  ctx.fill();

  // Miniature carved stone lantern (Ishi-dōrō)
  if (r.hasStoneLantern) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const sg = ctx.createRadialGradient(0, -4, 1, 0, -4, 30);
    sg.addColorStop(0, 'rgba(255, 200, 110, 0.45)');
    sg.addColorStop(1, 'rgba(255, 200, 110, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, -4, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#475563';
    ctx.beginPath();
    ctx.arc(0, -4, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd98f';
    ctx.beginPath();
    ctx.arc(0, -4, 3.1 + Math.sin(time * 5 + r.seed) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}
