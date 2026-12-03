import * as THREE from 'three';

function setupTexture(canvas: HTMLCanvasElement, maxAnisotropy: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createFootballFieldTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Mowed grass stripes
  const stripes = 12;
  const stripeW = canvas.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#37b24d';
    ctx.fillRect(i * stripeW, 0, stripeW, canvas.height);
  }

  // Crisp white pitch lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 8;

  const pad = 48;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;

  ctx.strokeRect(pad, pad, w, h);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(canvas.width / 2, pad);
  ctx.lineTo(canvas.width / 2, canvas.height - pad);
  ctx.stroke();

  // Center circle & dot
  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2, 110, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2, 10, 0, Math.PI * 2);
  ctx.fill();

  // Left & Right penalty boxes
  const boxW = 140;
  const boxH = 380;
  ctx.strokeRect(pad, canvas.height / 2 - boxH / 2, boxW, boxH);
  ctx.strokeRect(canvas.width - pad - boxW, canvas.height / 2 - boxH / 2, boxW, boxH);

  // Goal areas
  const goalW = 55;
  const goalH = 190;
  ctx.strokeRect(pad, canvas.height / 2 - goalH / 2, goalW, goalH);
  ctx.strokeRect(canvas.width - pad - goalW, canvas.height / 2 - goalH / 2, goalW, goalH);

  // Penalty arcs
  ctx.beginPath();
  ctx.arc(pad + 100, canvas.height / 2, 75, -0.7, 0.7);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(canvas.width - pad - 100, canvas.height / 2, 75, Math.PI - 0.7, Math.PI + 0.7);
  ctx.stroke();

  // Label "ลาน 10 ปี"
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = 'bold 46px "Noto Sans Thai", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ลาน 10 ปี', canvas.width / 2, canvas.height - 100);

  return setupTexture(canvas, maxAnisotropy);
}

export function createGreenBasketballTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2b9348';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle checkerboard turf
  ctx.fillStyle = '#38a357';
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      if ((x + y) % 2 === 0) {
        ctx.fillRect(x * 64, y * 64, 64, 64);
      }
    }
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 5;
  const pad = 32;
  ctx.strokeRect(pad, pad, 512 - pad * 2, 512 - pad * 2);

  // Center line & circle
  ctx.beginPath();
  ctx.moveTo(256, pad);
  ctx.lineTo(256, 512 - pad);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(256, 256, 55, 0, Math.PI * 2);
  ctx.stroke();

  // Three-point arcs & keys
  ctx.strokeRect(pad, 256 - 65, 85, 130);
  ctx.strokeRect(512 - pad - 85, 256 - 65, 85, 130);

  ctx.beginPath();
  ctx.arc(pad + 20, 256, 130, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(512 - pad - 20, 256, 130, Math.PI / 2, -Math.PI / 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.font = 'bold 34px "Noto Sans Thai", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('สนามบาส', 256, 108);

  return setupTexture(canvas, maxAnisotropy);
}

export function createColorfulCourtTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Green outer surround
  ctx.fillStyle = '#40916c';
  ctx.fillRect(0, 0, 512, 512);

  // Cyan inner court
  const pad = 42;
  ctx.fillStyle = '#06b6d4';
  ctx.fillRect(pad, pad, 512 - pad * 2, 512 - pad * 2);

  // Red key areas (top/bottom)
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(190, pad, 132, 95);
  ctx.fillRect(190, 512 - pad - 95, 132, 95);

  ctx.beginPath();
  ctx.arc(256, 256, 52, 0, Math.PI * 2);
  ctx.fill();

  // White court markings
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(pad, pad, 512 - pad * 2, 512 - pad * 2);
  ctx.beginPath();
  ctx.moveTo(pad, 256);
  ctx.lineTo(512 - pad, 256);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(256, 256, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(190, pad, 132, 95);
  ctx.strokeRect(190, 512 - pad - 95, 132, 95);

  return setupTexture(canvas, maxAnisotropy);
}

export function createSchoolSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  // Maroon brick-red background matching Image 2
  const grad = ctx.createLinearGradient(0, 0, 0, 384);
  grad.addColorStop(0, '#7f1d1d');
  grad.addColorStop(1, '#5c1414');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 384);

  // Gold border trim
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 8;
  ctx.strokeRect(16, 16, 992, 352);

  // Emblem circle at top
  ctx.beginPath();
  ctx.arc(512, 82, 42, 0, Math.PI * 2);
  ctx.fillStyle = '#d97706';
  ctx.fill();
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 24px "Prompt", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CMT', 512, 91);

  // Thai College Title
  ctx.fillStyle = '#fcd34d';
  ctx.font = 'bold 54px "Noto Sans Thai", sans-serif';
  ctx.fillText('วิทยาลัยเทคโนโลยีพณิชยการเชียงใหม่', 512, 206);

  // English subtitle
  ctx.fillStyle = '#fde68a';
  ctx.font = '600 24px "Prompt", sans-serif';
  ctx.fillText('CHIANGMAI COMMERCIAL TECHNOLOGICAL COLLEGE', 512, 272);

  // Bottom decorative gold bar
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(140, 310, 744, 6);

  return setupTexture(canvas, maxAnisotropy);
}

export function createRoofLabelTexture(
  title: string,
  roofColor: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = roofColor;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle roof tile ribs
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 4;
  for (let x = 24; x < 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  // Highlight ridge line
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(0, 122, 512, 12);

  // Crisp roof text with shadow for legibility
  ctx.font = 'bold 42px "Noto Sans Thai", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.fillText(title, 258, 130);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(title, 256, 128);

  return setupTexture(canvas, maxAnisotropy);
}

export function createRoadTexture(
  maxAnisotropy: number,
  isVertical = false,
  labelText?: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grain
  ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
  for (let i = 0; i < 400; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    ctx.fillRect(x, y, 4, 4);
  }

  // Road edges & center dashed line
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  if (!isVertical) {
    ctx.beginPath();
    ctx.moveTo(0, 24);
    ctx.lineTo(512, 24);
    ctx.moveTo(0, 488);
    ctx.lineTo(512, 488);
    ctx.stroke();

    ctx.setLineDash([40, 32]);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, 256);
    ctx.lineTo(512, 256);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(24, 512);
    ctx.moveTo(488, 0);
    ctx.lineTo(488, 512);
    ctx.stroke();

    ctx.setLineDash([40, 32]);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.lineTo(256, 512);
    ctx.stroke();
  }

  if (labelText) {
    ctx.setLineDash([]);
    ctx.save();
    ctx.translate(256, 256);
    if (isVertical) ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.fillRect(-130, -30, 260, 60);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 34px "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, 0, 2);
    ctx.restore();
  }

  return setupTexture(canvas, maxAnisotropy);
}

export function createFacadeWindowTexture(
  wallHex: string,
  floors: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 512, 512);

  const rowH = 512 / Math.max(floors, 1);
  for (let r = 0; r < floors; r++) {
    const yBase = r * rowH;
    // Floor slab ledge
    ctx.fillStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.fillRect(0, yBase + rowH - 12, 512, 12);

    // Window strip
    const cols = 6;
    const winW = 54;
    const winH = rowH * 0.46;
    const gap = (512 - cols * winW) / (cols + 1);
    for (let c = 0; c < cols; c++) {
      const wx = gap + c * (winW + gap);
      const wy = yBase + rowH * 0.24;
      // Frame
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(wx - 3, wy - 3, winW + 6, winH + 6);
      // Dark blue-teal glass
      ctx.fillStyle = '#1e3a5f';
      ctx.fillRect(wx, wy, winW, winH);
      // Cute diagonal reflection highlight
      ctx.fillStyle = 'rgba(186, 230, 253, 0.32)';
      ctx.beginPath();
      ctx.moveTo(wx + 4, wy + 4);
      ctx.lineTo(wx + 24, wy + 4);
      ctx.lineTo(wx + 4, wy + winH - 6);
      ctx.closePath();
      ctx.fill();
    }
  }

  return setupTexture(canvas, maxAnisotropy);
}
