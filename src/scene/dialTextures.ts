import * as THREE from 'three';
import type { VehicleTelemetry } from '../types/cockpit';

// Shared polar gauge geometry math (matches Three.js +X=0, +Y=PI/2, CCW positive)
export const GAUGE_START_ANGLE = Math.PI * 1.25; // 225 deg (bottom-left)
export const GAUGE_SWEEP_ANGLE = Math.PI * 1.5; // 270 deg clockwise sweep

export function valueToGaugeAngle(value: number, maxValue: number): number {
  const t = Math.max(0, Math.min(1, value / maxValue));
  return GAUGE_START_ANGLE - t * GAUGE_SWEEP_ANGLE;
}

function drawPearlFaceBase(ctx: CanvasRenderingContext2D, size: number): void {
  const c = size / 2;
  const r = size * 0.485;

  ctx.clearRect(0, 0, size, size);

  // Soft pearl radial gradient
  const bg = ctx.createRadialGradient(c, c - size * 0.08, size * 0.04, c, c, r);
  bg.addColorStop(0, '#FFFFFF');
  bg.addColorStop(0.55, '#FCF7FA');
  bg.addColorStop(0.86, '#F4E9EF');
  bg.addColorStop(1, '#EAD9E2');

  ctx.beginPath();
  ctx.arc(c, c, r, 0, Math.PI * 2);
  ctx.fillStyle = bg;
  ctx.fill();

  // Subtle sunburst guilloché rays
  ctx.save();
  ctx.translate(c, c);
  const rayCount = 90;
  for (let i = 0; i < rayCount; i++) {
    const a = (i / rayCount) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(218, 168, 184, 0.09)' : 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }
  ctx.restore();

  // Subtle concentric chapter hairlines
  [0.935, 0.895, 0.67, 0.46].forEach((scale, idx) => {
    ctx.beginPath();
    ctx.arc(c, c, r * scale, 0, Math.PI * 2);
    ctx.strokeStyle =
      idx === 0
        ? 'rgba(196, 134, 148, 0.55)'
        : idx === 1
          ? 'rgba(214, 162, 174, 0.35)'
          : 'rgba(186, 128, 144, 0.2)';
    ctx.lineWidth = idx === 0 ? 3 : 1.5;
    ctx.stroke();
  });
}

function finalizeTexture(canvas: HTMLCanvasElement, anisotropy: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createSpeedDialTexture(anisotropy = 8): THREE.CanvasTexture {
  const size = 1024;
  const c = size / 2;
  const r = size * 0.485;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  drawPearlFaceBase(ctx, size);

  // Subtle high-speed pink-rose accent track (180 - 260 km/h)
  const startHi = -valueToGaugeAngle(180, 260);
  const endHi = -valueToGaugeAngle(260, 260);
  ctx.beginPath();
  ctx.arc(c, c, r * 0.875, startHi, endHi, false);
  ctx.strokeStyle = 'rgba(212, 74, 118, 0.62)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Normal blush track (0 - 180 km/h)
  const startLo = -valueToGaugeAngle(0, 260);
  ctx.beginPath();
  ctx.arc(c, c, r * 0.875, startLo, startHi, false);
  ctx.strokeStyle = 'rgba(220, 152, 170, 0.35)';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Ticks: every 5 km/h minor, 10 medium, 20 major
  for (let v = 0; v <= 260; v += 5) {
    const theta = valueToGaugeAngle(v, 260);
    const cos = Math.cos(theta);
    const sin = -Math.sin(theta); // Canvas Y flips down

    const isMajor = v % 20 === 0;
    const isMid = v % 10 === 0 && !isMajor;
    const outerR = r * 0.84;
    const innerR = isMajor ? r * 0.75 : isMid ? r * 0.79 : r * 0.815;

    ctx.beginPath();
    ctx.moveTo(c + cos * innerR, c + sin * innerR);
    ctx.lineTo(c + cos * outerR, c + sin * outerR);
    if (v >= 200) {
      ctx.strokeStyle = isMajor ? '#C23260' : 'rgba(194, 50, 96, 0.68)';
    } else {
      ctx.strokeStyle = isMajor ? '#4A2434' : 'rgba(116, 68, 86, 0.55)';
    }
    ctx.lineWidth = isMajor ? 5.5 : isMid ? 3 : 2;
    ctx.lineCap = 'round';
    ctx.stroke();

    if (isMajor) {
      const labelR = r * 0.655;
      ctx.font = '600 44px "Outfit", system-ui, sans-serif';
      ctx.fillStyle = v >= 200 ? '#B82D59' : '#3C1D2A';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(v), c + cos * labelR, c + sin * labelR);
    }
  }

  // Quiet bottom legend
  ctx.font = '500 22px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#8F6374';
  ctx.textAlign = 'center';
  ctx.fillText('SPEED', c, c + r * 0.56);
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillStyle = '#B87285';
  ctx.fillText('KM/H', c, c + r * 0.64);

  return finalizeTexture(canvas, anisotropy);
}

export function createRpmDialTexture(anisotropy = 8): THREE.CanvasTexture {
  const size = 1024;
  const c = size / 2;
  const r = size * 0.485;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  drawPearlFaceBase(ctx, size);

  // Track 0 - 6500
  const startAll = -valueToGaugeAngle(0, 8000);
  const startRed = -valueToGaugeAngle(6500, 8000);
  const endRed = -valueToGaugeAngle(8000, 8000);

  ctx.beginPath();
  ctx.arc(c, c, r * 0.875, startAll, startRed, false);
  ctx.strokeStyle = 'rgba(220, 152, 170, 0.35)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Redline zone 6,500 - 8,000
  ctx.beginPath();
  ctx.arc(c, c, r * 0.875, startRed, endRed, false);
  ctx.strokeStyle = '#CF2E5E';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Ticks every 200 RPM
  for (let v = 0; v <= 8000; v += 200) {
    const theta = valueToGaugeAngle(v, 8000);
    const cos = Math.cos(theta);
    const sin = -Math.sin(theta);

    const isMajor = v % 1000 === 0;
    const isMid = v % 500 === 0 && !isMajor;
    const outerR = r * 0.835;
    const innerR = isMajor ? r * 0.74 : isMid ? r * 0.78 : r * 0.805;

    ctx.beginPath();
    ctx.moveTo(c + cos * innerR, c + sin * innerR);
    ctx.lineTo(c + cos * outerR, c + sin * outerR);
    ctx.strokeStyle =
      v >= 6500
        ? '#C22755'
        : isMajor
          ? '#4A2434'
          : 'rgba(116, 68, 86, 0.5)';
    ctx.lineWidth = isMajor ? 6 : isMid ? 3.2 : 2;
    ctx.lineCap = 'round';
    ctx.stroke();

    if (isMajor) {
      const labelR = r * 0.64;
      ctx.font = '600 50px "Outfit", system-ui, sans-serif';
      ctx.fillStyle = v >= 6500 ? '#C22755' : '#3C1D2A';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(v / 1000), c + cos * labelR, c + sin * labelR);
    }
  }

  ctx.font = '500 22px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#8F6374';
  ctx.textAlign = 'center';
  ctx.fillText('RPM', c, c + r * 0.55);
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillStyle = '#B87285';
  ctx.fillText('× 1000 r/min', c, c + r * 0.635);

  return finalizeTexture(canvas, anisotropy);
}

export function createStatusDialTexture(anisotropy = 8): THREE.CanvasTexture {
  const size = 1024;
  const c = size / 2;
  const r = size * 0.485;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  drawPearlFaceBase(ctx, size);

  // Subtle decorative outer ticks
  for (let i = 0; i < 60; i++) {
    const theta = (i / 60) * Math.PI * 2;
    const isMajor = i % 5 === 0;
    const cos = Math.cos(theta);
    const sin = -Math.sin(theta);
    ctx.beginPath();
    ctx.moveTo(c + cos * r * (isMajor ? 0.85 : 0.88), c + sin * r * (isMajor ? 0.85 : 0.88));
    ctx.lineTo(c + cos * r * 0.905, c + sin * r * 0.905);
    ctx.strokeStyle = isMajor ? 'rgba(196, 124, 144, 0.55)' : 'rgba(206, 152, 166, 0.28)';
    ctx.lineWidth = isMajor ? 3 : 1.5;
    ctx.stroke();
  }

  // Soft legend markings along top & bottom arc
  ctx.font = '600 22px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#926778';
  ctx.textAlign = 'center';
  ctx.fillText('VEHICLE STATUS', c, c - r * 0.68);
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillStyle = '#B87285';
  ctx.fillText('HYBRID · GT', c, c + r * 0.72);

  return finalizeTexture(canvas, anisotropy);
}

/**
 * Generates a subtle brushed pearl-rose micro-texture for PBR roughness/color detail.
 */
export function createBrushedMetalTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const shade = 116 + Math.floor(Math.sin(y * 1.9) * 10 + Math.random() * 14);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, size, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft radial studio shadow beneath the floating/pedestal cluster.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size * 0.48);
  g.addColorStop(0, 'rgba(130, 82, 100, 0.32)');
  g.addColorStop(0.42, 'rgba(155, 108, 126, 0.16)');
  g.addColorStop(0.75, 'rgba(190, 152, 168, 0.05)');
  g.addColorStop(1, 'rgba(249, 244, 247, 0)');

  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/* -------------------------------------------------------------------------- */
/* Dynamic Center Digital Displays (updated cleanly on canvas texture)        */
/* -------------------------------------------------------------------------- */

export function drawSpeedCenterDisplay(
  ctx: CanvasRenderingContext2D,
  size: number,
  state: VehicleTelemetry
): void {
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);

  // Subtle recessed glass disc fill
  const disc = ctx.createRadialGradient(c, c - size * 0.12, size * 0.05, c, c, size * 0.49);
  disc.addColorStop(0, '#FFFFFF');
  disc.addColorStop(0.85, '#FBF3F7');
  disc.addColorStop(1, '#F1E2EA');
  ctx.beginPath();
  ctx.arc(c, c, size * 0.485, 0, Math.PI * 2);
  ctx.fillStyle = disc;
  ctx.fill();

  ctx.strokeStyle = 'rgba(202, 138, 156, 0.4)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Mini steering trajectory curve at top of center display
  const steerNorm = state.steeringAngle / 180; // -1..1
  ctx.save();
  ctx.beginPath();
  const baseY = c - size * 0.17;
  ctx.moveTo(c - 70, baseY + 18);
  ctx.quadraticCurveTo(c - 42 + steerNorm * 38, baseY - 26, c - 26 + steerNorm * 72, baseY - 64);
  ctx.moveTo(c + 70, baseY + 18);
  ctx.quadraticCurveTo(c + 42 + steerNorm * 38, baseY - 26, c + 26 + steerNorm * 72, baseY - 64);
  ctx.strokeStyle = state.engineOn ? 'rgba(204, 90, 127, 0.52)' : 'rgba(180, 150, 162, 0.25)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Center directional arrow tip
  ctx.beginPath();
  ctx.arc(c + steerNorm * 42, baseY - 40, 7, 0, Math.PI * 2);
  ctx.fillStyle = state.engineOn ? '#CC5A7F' : '#BFA3AF';
  ctx.fill();
  ctx.restore();

  // Giant razor-sharp speed numeral
  const speedInt = Math.round(state.speedKmh);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 132px "Outfit", system-ui, sans-serif';
  ctx.fillStyle = state.engineOn ? '#341824' : '#A98E99';
  ctx.fillText(String(speedInt), c, c + 12);

  // Unit
  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.fillStyle = '#A8647B';
  ctx.fillText('KM/H', c, c + 84);

  // Gear indicator row (P R N D) inside crisp borderless strip
  const gears: Array<'P' | 'R' | 'N' | 'D'> = ['P', 'R', 'N', 'D'];
  const startX = c - 96;
  const gearY = c + 138;
  gears.forEach((g, idx) => {
    const active = state.gear === g;
    const x = startX + idx * 64;
    if (active) {
      ctx.beginPath();
      ctx.roundRect(x - 22, gearY - 22, 44, 44, 12);
      ctx.fillStyle = state.engineOn ? '#CC5A7F' : '#9B808C';
      ctx.fill();
    }
    ctx.font = active ? '700 26px "Outfit", sans-serif' : '500 22px "Outfit", sans-serif';
    ctx.fillStyle = active ? '#FFFFFF' : '#9E7987';
    ctx.fillText(g === 'D' && active && state.engineOn ? `D${state.autoGearNumber}` : g, x, gearY + 1);
  });

  // Compact engine/brake/warning line at bottom
  if (state.warningText) {
    ctx.font = '600 20px "DM Sans", sans-serif';
    ctx.fillStyle = '#C22755';
    ctx.fillText(state.warningText, c, c + 190);
  } else if (state.brake > 0.2) {
    ctx.font = '600 20px "DM Sans", sans-serif';
    ctx.fillStyle = '#C22755';
    ctx.fillText('BRAKING', c, c + 190);
  } else {
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillStyle = '#926778';
    const steerLabel = `${state.steeringAngle > 0 ? '+' : ''}${Math.round(state.steeringAngle)}°`;
    ctx.fillText(state.engineOn ? `STEER ${steerLabel}` : 'STANDBY', c, c + 190);
  }
}

export function drawRpmCenterDisplay(
  ctx: CanvasRenderingContext2D,
  size: number,
  state: VehicleTelemetry
): void {
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);

  const disc = ctx.createRadialGradient(c, c - size * 0.1, size * 0.05, c, c, size * 0.49);
  disc.addColorStop(0, '#FFFFFF');
  disc.addColorStop(0.85, '#FBF3F7');
  disc.addColorStop(1, '#F1E2EA');
  ctx.beginPath();
  ctx.arc(c, c, size * 0.485, 0, Math.PI * 2);
  ctx.fillStyle = disc;
  ctx.fill();

  ctx.strokeStyle = 'rgba(202, 138, 156, 0.35)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Engine state text
  ctx.font = '600 22px "DM Sans", sans-serif';
  ctx.fillStyle = state.engineOn ? '#059669' : '#9B7C88';
  ctx.fillText(state.engineOn ? 'ENGINE READY' : 'ENGINE OFF', c, c - 92);

  // RPM numeric
  ctx.font = '700 84px "Outfit", sans-serif';
  ctx.fillStyle = state.rpm > 6500 ? '#C22755' : '#3A1C29';
  ctx.fillText(Math.round(state.rpm).toLocaleString(), c, c - 12);

  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillStyle = '#A8647B';
  ctx.fillText('RPM', c, c + 44);

  // Throttle bar
  const bw = 200;
  const bh = 14;
  const bx = c - bw / 2;
  const by = c + 92;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 7);
  ctx.fillStyle = 'rgba(204, 158, 174, 0.25)';
  ctx.fill();
  if (state.throttle > 0.01) {
    ctx.beginPath();
    ctx.roundRect(bx, by, Math.max(12, bw * state.throttle), bh, 7);
    ctx.fillStyle = '#CC5A7F';
    ctx.fill();
  }
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillStyle = '#8F6374';
  ctx.fillText(`THROTTLE ${Math.round(state.throttle * 100)}%`, c, by + 38);

  // Headlight state
  ctx.font = '600 18px "DM Sans", sans-serif';
  ctx.fillStyle = state.headlights === 'HIGH' ? '#1D4ED8' : state.headlights === 'LOW' ? '#2563EB' : '#A1828E';
  const beamLabel = state.headlights === 'HIGH' ? 'HIGH BEAM' : state.headlights === 'LOW' ? 'LOW BEAM' : 'LIGHTS OFF';
  ctx.fillText(beamLabel, c, c + 174);
}

export function drawStatusCenterDisplay(
  ctx: CanvasRenderingContext2D,
  size: number,
  state: VehicleTelemetry
): void {
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);

  const disc = ctx.createRadialGradient(c, c - size * 0.1, size * 0.05, c, c, size * 0.49);
  disc.addColorStop(0, '#FFFFFF');
  disc.addColorStop(0.88, '#FBF3F7');
  disc.addColorStop(1, '#F1E2EA');
  ctx.beginPath();
  ctx.arc(c, c, size * 0.485, 0, Math.PI * 2);
  ctx.fillStyle = disc;
  ctx.fill();

  ctx.strokeStyle = 'rgba(202, 138, 156, 0.35)';
  ctx.lineWidth = 4;
  ctx.stroke();

  const drawMeterBar = (
    y: number,
    label: string,
    valueText: string,
    pct: number,
    fill: string
  ) => {
    const left = c - 155;
    const width = 310;
    ctx.textAlign = 'left';
    ctx.font = '600 22px "DM Sans", sans-serif';
    ctx.fillStyle = '#734B5B';
    ctx.fillText(label, left, y - 22);

    ctx.textAlign = 'right';
    ctx.font = '600 24px "JetBrains Mono", monospace';
    ctx.fillStyle = '#381C28';
    ctx.fillText(valueText, left + width, y - 22);

    ctx.beginPath();
    ctx.roundRect(left, y, width, 16, 8);
    ctx.fillStyle = 'rgba(204, 158, 174, 0.24)';
    ctx.fill();

    const clamped = Math.max(0.03, Math.min(1, pct));
    ctx.beginPath();
    ctx.roundRect(left, y, width * clamped, 16, 8);
    ctx.fillStyle = fill;
    ctx.fill();
  };

  // Temperature (40..120 °C)
  const tempPct = (state.coolantTempC - 40) / 80;
  drawMeterBar(
    c - 102,
    'TEMP',
    `${Math.round(state.coolantTempC)}°C`,
    tempPct,
    state.coolantTempC > 102 ? '#C22755' : '#D9809A'
  );

  // Fuel
  drawMeterBar(
    c - 22,
    'FUEL',
    `${Math.round(state.fuelPct)}%`,
    state.fuelPct / 100,
    state.fuelPct < 18 ? '#C22755' : '#C98A90'
  );

  // Battery
  drawMeterBar(
    c + 58,
    state.regenActive ? 'BATTERY · REGEN' : 'BATTERY',
    `${Math.round(state.batteryPct)}%`,
    state.batteryPct / 100,
    state.regenActive ? '#059669' : '#CC5A7F'
  );

  // Divider hairline
  ctx.beginPath();
  ctx.moveTo(c - 135, c + 106);
  ctx.lineTo(c + 135, c + 106);
  ctx.strokeStyle = 'rgba(196, 134, 150, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // ODO & TRIP
  ctx.textAlign = 'center';
  ctx.font = '500 18px "DM Sans", sans-serif';
  ctx.fillStyle = '#8F6374';
  ctx.fillText('ODO', c - 78, c + 134);
  ctx.fillText('TRIP', c + 78, c + 134);

  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.fillStyle = '#381C28';
  ctx.fillText(state.odoKm.toFixed(1), c - 78, c + 164);
  ctx.fillText(`${state.tripKm.toFixed(1)} km`, c + 78, c + 164);
}
