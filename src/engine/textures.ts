import * as THREE from 'three';

export type TextureKey =
  | 'l0_wallpaper'
  | 'l0_carpet'
  | 'l0_ceiling'
  | 'concrete_wall'
  | 'concrete_floor'
  | 'pipe_wall'
  | 'brick_wall'
  | 'office_wall'
  | 'office_carpet'
  | 'blood_wall'
  | 'blood_carpet'
  | 'hotel_wall'
  | 'hotel_carpet'
  | 'dark_metal'
  | 'water_surface'
  | 'azure_water'
  | 'cavern_rock'
  | 'asphalt'
  | 'grass_motion'
  | 'hospital_wall'
  | 'hospital_floor'
  | 'arcade_carpet'
  | 'neon_wall'
  | 'broken_neon_wall'
  | 'synth_grid'
  | 'marble_checker'
  | 'vapor_wall'
  | 'hell_obsidian'
  | 'hell_magma'
  | 'pool_tile_white'
  | 'pool_tile_dark'
  | 'starlight_floor'
  | 'escher_concrete'
  | 'kitty_wall'
  | 'kitty_wood'
  | 'fun_wall'
  | 'fun_floor'
  | 'afterparty_wall'
  | 'metro_tile'
  | 'dark_metro_tile'
  | 'redacted_wall'
  | 'bookshelf_wall'
  | 'zenith_cloud'
  | 'basalt_rock'
  | 'wood_crate'
  | 'house_siding';

const textureCache = new Map<string, THREE.CanvasTexture>();
let maxAnisotropy = 4;

export function setTextureAnisotropy(aniso: number) {
  maxAnisotropy = Math.max(1, Math.min(aniso, 16));
  textureCache.forEach((tex) => {
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
  });
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function addNoise(ctx: CanvasRenderingContext2D, size: number, amount: number, alpha = 0.08) {
  for (let i = 0; i < amount; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 1 + Math.random() * 4;
    const h = 1 + Math.random() * 4;
    const v = Math.random() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha * Math.random()})`;
    ctx.fillRect(x, y, w, h);
  }
}

function drawPattern(key: TextureKey, ctx: CanvasRenderingContext2D, s: number) {
  switch (key) {
    case 'l0_wallpaper': {
      ctx.fillStyle = '#d4c377';
      ctx.fillRect(0, 0, s, s);
      // Iconic vertical stripes & chevron/arrow vintage wallpaper
      for (let x = 0; x < s; x += 32) {
        ctx.fillStyle = 'rgba(163, 140, 62, 0.34)';
        ctx.fillRect(x, 0, 14, s);
        ctx.strokeStyle = 'rgba(128, 108, 42, 0.35)';
        ctx.lineWidth = 2;
        for (let y = 0; y < s; y += 32) {
          ctx.beginPath();
          ctx.moveTo(x + 16, y + 6);
          ctx.lineTo(x + 24, y + 16);
          ctx.lineTo(x + 16, y + 26);
          ctx.lineTo(x + 8, y + 16);
          ctx.closePath();
          ctx.stroke();
        }
      }
      // Damp stain near bottom baseboard
      const grad = ctx.createLinearGradient(0, s * 0.72, 0, s);
      grad.addColorStop(0, 'rgba(72, 58, 22, 0)');
      grad.addColorStop(0.75, 'rgba(72, 58, 22, 0.25)');
      grad.addColorStop(1, 'rgba(48, 38, 16, 0.55)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, s * 0.72, s, s * 0.28);
      // Baseboard trim
      ctx.fillStyle = '#7c6b35';
      ctx.fillRect(0, s - 14, s, 14);
      addNoise(ctx, s, 900, 0.09);
      break;
    }

    case 'l0_carpet': {
      ctx.fillStyle = '#a89452';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 2400; i++) {
        const x = Math.random() * s;
        const y = Math.random() * s;
        ctx.fillStyle =
          Math.random() > 0.5 ? 'rgba(74, 62, 24, 0.26)' : 'rgba(210, 192, 120, 0.2)';
        ctx.fillRect(x, y, 2, 2);
      }
      // Damp mildew patches
      for (let i = 0; i < 6; i++) {
        const rx = Math.random() * s;
        const ry = Math.random() * s;
        const r = 18 + Math.random() * 28;
        const g = ctx.createRadialGradient(rx, ry, 2, rx, ry, r);
        g.addColorStop(0, 'rgba(58, 49, 20, 0.35)');
        g.addColorStop(1, 'rgba(58, 49, 20, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(rx, ry, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'l0_ceiling': {
      ctx.fillStyle = '#cfc599';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#998f68';
      ctx.lineWidth = 4;
      for (let i = 0; i <= s; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, s);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(s, i);
        ctx.stroke();
      }
      addNoise(ctx, s, 1200, 0.12);
      break;
    }

    case 'concrete_wall': {
      ctx.fillStyle = '#73787d';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = 'rgba(40,44,48,0.35)';
      ctx.lineWidth = 2;
      for (let y = 0; y < s; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
      }
      // Water streaks
      for (let i = 0; i < 12; i++) {
        const x = Math.random() * s;
        ctx.fillStyle = 'rgba(30,36,42,0.16)';
        ctx.fillRect(x, 0, 3 + Math.random() * 6, s * (0.4 + Math.random() * 0.6));
      }
      addNoise(ctx, s, 1400, 0.14);
      break;
    }

    case 'concrete_floor': {
      ctx.fillStyle = '#5c6166';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = 'rgba(30,33,36,0.4)';
      ctx.lineWidth = 2;
      ctx.strokeRect(2, 2, s - 4, s - 4);
      addNoise(ctx, s, 1600, 0.14);
      break;
    }

    case 'pipe_wall': {
      ctx.fillStyle = '#3d342e';
      ctx.fillRect(0, 0, s, s);
      // Horizontal industrial pipes baked on wall
      for (let y = 26; y < s; y += 52) {
        const g = ctx.createLinearGradient(0, y - 10, 0, y + 10);
        g.addColorStop(0, '#211a16');
        g.addColorStop(0.45, '#7a5a42');
        g.addColorStop(1, '#1a1410');
        ctx.fillStyle = g;
        ctx.fillRect(0, y - 10, s, 20);
        // Pipe flange rings
        ctx.fillStyle = '#523b2a';
        for (let x = 24; x < s; x += 64) {
          ctx.fillRect(x, y - 13, 8, 26);
        }
      }
      addNoise(ctx, s, 900, 0.12);
      break;
    }

    case 'brick_wall': {
      ctx.fillStyle = '#403430';
      ctx.fillRect(0, 0, s, s);
      const bh = 24;
      const bw = 48;
      for (let row = 0; row < s / bh; row++) {
        const offset = (row % 2) * (bw / 2);
        for (let col = -1; col < s / bw + 1; col++) {
          const shade = 75 + Math.floor(Math.random() * 30);
          ctx.fillStyle = `rgb(${shade + 24}, ${shade - 10}, ${shade - 16})`;
          ctx.fillRect(col * bw + offset + 2, row * bh + 2, bw - 4, bh - 4);
        }
      }
      addNoise(ctx, s, 900, 0.12);
      break;
    }

    case 'office_wall': {
      ctx.fillStyle = '#cfd6dc';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#b4bfc9';
      ctx.fillRect(0, s * 0.55, s, 6);
      ctx.fillStyle = '#8b96a0';
      ctx.fillRect(0, s - 16, s, 16);
      addNoise(ctx, s, 600, 0.05);
      break;
    }

    case 'office_carpet': {
      ctx.fillStyle = '#7d8891';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      for (let i = 0; i < s; i += 64) {
        ctx.strokeRect(i, 0, 64, s);
        ctx.strokeRect(0, i, s, 64);
      }
      addNoise(ctx, s, 1800, 0.1);
      break;
    }

    case 'blood_wall': {
      ctx.fillStyle = '#736464';
      ctx.fillRect(0, 0, s, s);
      // Crimson smears and drips
      for (let i = 0; i < 20; i++) {
        const x = Math.random() * s;
        const y = Math.random() * s * 0.7;
        ctx.fillStyle = `rgba(${110 + Math.random() * 60}, 10, 14, ${0.4 + Math.random() * 0.45})`;
        ctx.beginPath();
        ctx.arc(x, y, 8 + Math.random() * 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x - 3, y, 6, s - y);
      }
      addNoise(ctx, s, 1200, 0.15);
      break;
    }

    case 'blood_carpet': {
      ctx.fillStyle = '#4a3537';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 12; i++) {
        const x = Math.random() * s;
        const y = Math.random() * s;
        const r = 16 + Math.random() * 34;
        const g = ctx.createRadialGradient(x, y, 2, x, y, r);
        g.addColorStop(0, 'rgba(130, 12, 16, 0.75)');
        g.addColorStop(1, 'rgba(80, 8, 12, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      addNoise(ctx, s, 1400, 0.12);
      break;
    }

    case 'hotel_wall': {
      ctx.fillStyle = '#5c2b1e';
      ctx.fillRect(0, 0, s, s);
      // Gold damask wallpaper upper + mahogany wainscot lower
      ctx.strokeStyle = 'rgba(218, 174, 92, 0.35)';
      ctx.lineWidth = 2;
      for (let x = 16; x < s; x += 48) {
        for (let y = 16; y < s * 0.62; y += 48) {
          ctx.beginPath();
          ctx.ellipse(x, y, 12, 18, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.fillStyle = '#361a10';
      ctx.fillRect(0, s * 0.65, s, s * 0.35);
      ctx.fillStyle = '#c49641';
      ctx.fillRect(0, s * 0.64, s, 6);
      addNoise(ctx, s, 800, 0.08);
      break;
    }

    case 'hotel_carpet': {
      ctx.fillStyle = '#6e191c';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#c7973e';
      ctx.lineWidth = 3;
      for (let x = 0; x < s; x += 64) {
        for (let y = 0; y < s; y += 64) {
          ctx.strokeRect(x + 8, y + 8, 48, 48);
          ctx.beginPath();
          ctx.moveTo(x + 32, y + 12);
          ctx.lineTo(x + 52, y + 32);
          ctx.lineTo(x + 32, y + 52);
          ctx.lineTo(x + 12, y + 32);
          ctx.closePath();
          ctx.stroke();
        }
      }
      addNoise(ctx, s, 1000, 0.09);
      break;
    }

    case 'dark_metal': {
      ctx.fillStyle = '#1b1e24';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#2d333d';
      ctx.lineWidth = 3;
      ctx.strokeRect(4, 4, s - 8, s - 8);
      for (let x = 16; x < s; x += 32) {
        ctx.fillStyle = '#363d4a';
        ctx.beginPath();
        ctx.arc(x, 14, 3, 0, Math.PI * 2);
        ctx.arc(x, s - 14, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      addNoise(ctx, s, 900, 0.12);
      break;
    }

    case 'water_surface': {
      ctx.fillStyle = '#0d2638';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 45; i++) {
        ctx.strokeStyle = `rgba(110, 185, 230, ${0.08 + Math.random() * 0.18})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        const y = Math.random() * s;
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(s * 0.33, y + 8, s * 0.66, y - 8, s, y);
        ctx.stroke();
      }
      break;
    }

    case 'azure_water': {
      ctx.fillStyle = '#0c98cf';
      ctx.fillRect(0, 0, s, s);
      // Bright caustics
      ctx.strokeStyle = 'rgba(204, 245, 255, 0.45)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 28; i++) {
        ctx.beginPath();
        ctx.arc(Math.random() * s, Math.random() * s, 12 + Math.random() * 28, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case 'cavern_rock': {
      ctx.fillStyle = '#3b332c';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 50; i++) {
        const shade = 35 + Math.random() * 45;
        ctx.fillStyle = `rgb(${shade + 10}, ${shade + 4}, ${shade})`;
        ctx.beginPath();
        ctx.arc(Math.random() * s, Math.random() * s, 8 + Math.random() * 24, 0, Math.PI * 2);
        ctx.fill();
      }
      addNoise(ctx, s, 1800, 0.16);
      break;
    }

    case 'asphalt': {
      ctx.fillStyle = '#24272c';
      ctx.fillRect(0, 0, s, s);
      addNoise(ctx, s, 2600, 0.18);
      // Faint road line
      ctx.fillStyle = 'rgba(214, 178, 66, 0.45)';
      ctx.fillRect(s * 0.47, 16, s * 0.06, s * 0.38);
      break;
    }

    case 'grass_motion': {
      ctx.fillStyle = '#5bb34b';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 500; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? '#6ec95d' : '#4a993c';
        ctx.fillRect(Math.random() * s, Math.random() * s, 3, 7);
      }
      break;
    }

    case 'hospital_wall': {
      ctx.fillStyle = '#c9bdbd';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#8f1d1d';
      ctx.fillRect(0, s * 0.54, s, 18);
      ctx.fillStyle = '#8a7e7e';
      ctx.fillRect(0, s * 0.62, s, s * 0.38);
      addNoise(ctx, s, 900, 0.1);
      break;
    }

    case 'hospital_floor': {
      ctx.fillStyle = '#a39999';
      ctx.fillRect(0, 0, s, s);
      const ts = 32;
      for (let x = 0; x < s; x += ts) {
        for (let y = 0; y < s; y += ts) {
          ctx.fillStyle = (x / ts + y / ts) % 2 === 0 ? '#b8adad' : '#968b8b';
          ctx.fillRect(x + 1, y + 1, ts - 2, ts - 2);
        }
      }
      addNoise(ctx, s, 700, 0.08);
      break;
    }

    case 'arcade_carpet': {
      ctx.fillStyle = '#150c2e';
      ctx.fillRect(0, 0, s, s);
      const colors = ['#ff2a9d', '#00f5d4', '#facc15', '#8b5cf6'];
      for (let i = 0; i < 65; i++) {
        ctx.strokeStyle = colors[i % colors.length];
        ctx.lineWidth = 3;
        const x = Math.random() * s;
        const y = Math.random() * s;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (Math.random() - 0.5) * 26, y + (Math.random() - 0.5) * 26);
        ctx.stroke();
      }
      break;
    }

    case 'neon_wall': {
      ctx.fillStyle = '#1d1038';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#00f5d4';
      ctx.fillRect(0, s * 0.25, s, 5);
      ctx.fillStyle = '#ff2a9d';
      ctx.fillRect(0, s * 0.72, s, 5);
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.25)';
      for (let x = 0; x < s; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, s);
        ctx.stroke();
      }
      break;
    }

    case 'broken_neon_wall': {
      ctx.fillStyle = '#140814';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#ff1e56';
      ctx.fillRect(0, s * 0.3, s * 0.45, 5);
      ctx.fillRect(s * 0.65, s * 0.32, s * 0.25, 4);
      // Cracks & glitch rectangles
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,0,90,0.45)' : 'rgba(0,255,220,0.28)';
        ctx.fillRect(Math.random() * s, Math.random() * s, 10 + Math.random() * 45, 4 + Math.random() * 8);
      }
      addNoise(ctx, s, 1200, 0.14);
      break;
    }

    case 'synth_grid': {
      ctx.fillStyle = '#12082e';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#00f5d4';
      ctx.lineWidth = 3;
      for (let i = 0; i <= s; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, s);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(s, i);
        ctx.stroke();
      }
      break;
    }

    case 'marble_checker': {
      const ts = 64;
      for (let x = 0; x < s; x += ts) {
        for (let y = 0; y < s; y += ts) {
          ctx.fillStyle = (x / ts + y / ts) % 2 === 0 ? '#f2edf7' : '#261c33';
          ctx.fillRect(x, y, ts, ts);
        }
      }
      addNoise(ctx, s, 600, 0.06);
      break;
    }

    case 'vapor_wall': {
      const g = ctx.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0, '#f9a8d4');
      g.addColorStop(0.5, '#c4b5fd');
      g.addColorStop(1, '#67e8f9');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 3;
      ctx.strokeRect(12, 12, s - 24, s - 24);
      break;
    }

    case 'hell_obsidian': {
      ctx.fillStyle = '#1c1212';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#ff3b00';
      ctx.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        ctx.beginPath();
        const x = Math.random() * s;
        ctx.moveTo(x, 0);
        ctx.lineTo(x + (Math.random() - 0.5) * 40, s);
        ctx.stroke();
      }
      addNoise(ctx, s, 1400, 0.16);
      break;
    }

    case 'hell_magma': {
      ctx.fillStyle = '#991b00';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 30; i++) {
        const x = Math.random() * s;
        const y = Math.random() * s;
        const r = 12 + Math.random() * 28;
        const g = ctx.createRadialGradient(x, y, 2, x, y, r);
        g.addColorStop(0, '#ffdd55');
        g.addColorStop(0.5, '#ff5500');
        g.addColorStop(1, 'rgba(153, 27, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'pool_tile_white': {
      ctx.fillStyle = '#e8f4fa';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#b4d6e8';
      ctx.lineWidth = 2;
      for (let i = 0; i <= s; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, s);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(s, i);
        ctx.stroke();
      }
      break;
    }

    case 'pool_tile_dark': {
      ctx.fillStyle = '#0e2d4f';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#1e5082';
      ctx.lineWidth = 2;
      for (let i = 0; i <= s; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, s);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(s, i);
        ctx.stroke();
      }
      addNoise(ctx, s, 800, 0.08);
      break;
    }

    case 'starlight_floor': {
      ctx.fillStyle = '#0f1636';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, s - 8, s - 8);
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = `rgba(220, 230, 255, ${0.3 + Math.random() * 0.7})`;
        ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
      }
      break;
    }

    case 'escher_concrete': {
      ctx.fillStyle = '#d4d8de';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#9aa1ab';
      ctx.lineWidth = 3;
      for (let i = 0; i < s; i += 64) {
        ctx.strokeRect(i, 0, 64, s);
        ctx.strokeRect(0, i, s, 64);
      }
      addNoise(ctx, s, 900, 0.07);
      break;
    }

    case 'kitty_wall': {
      ctx.fillStyle = '#ffd1e8';
      ctx.fillRect(0, 0, s, s);
      // Soft pink stripes + white hearts/stars
      ctx.fillStyle = 'rgba(255, 166, 211, 0.4)';
      for (let x = 0; x < s; x += 32) ctx.fillRect(x, 0, 14, s);
      ctx.fillStyle = '#ffffff';
      for (let x = 24; x < s; x += 64) {
        for (let y = 24; y < s; y += 64) {
          ctx.beginPath();
          ctx.arc(x - 5, y, 6, 0, Math.PI * 2);
          ctx.arc(x + 5, y, 6, 0, Math.PI * 2);
          ctx.moveTo(x - 10, y + 3);
          ctx.lineTo(x, y + 14);
          ctx.lineTo(x + 10, y + 3);
          ctx.fill();
        }
      }
      break;
    }

    case 'kitty_wood': {
      ctx.fillStyle = '#f2d9e6';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#d9b4c7';
      ctx.lineWidth = 2;
      for (let y = 0; y < s; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
      }
      break;
    }

    case 'fun_wall': {
      ctx.fillStyle = '#fff3cf';
      ctx.fillRect(0, 0, s, s);
      // Primary color stripes + creepy "=)" graffiti
      const stripeColors = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4'];
      stripeColors.forEach((c, idx) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, s - 48 + idx * 12, s, 12);
      });
      ctx.fillStyle = '#b91c1c';
      ctx.font = 'bold 46px monospace';
      ctx.fillText('=)', 90, 128);
      for (let i = 0; i < 30; i++) {
        ctx.fillStyle = stripeColors[i % 4];
        ctx.beginPath();
        ctx.arc(Math.random() * s, Math.random() * (s - 60), 4 + Math.random() * 5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'fun_floor': {
      const colors = ['#ff595e', '#ffca3a', '#1982c4', '#8ac926'];
      const ts = 64;
      for (let x = 0; x < s; x += ts) {
        for (let y = 0; y < s; y += ts) {
          ctx.fillStyle = colors[((x / ts) + (y / ts) * 2) % colors.length];
          ctx.fillRect(x, y, ts, ts);
        }
      }
      addNoise(ctx, s, 600, 0.06);
      break;
    }

    case 'afterparty_wall': {
      ctx.fillStyle = '#6e6454';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = 'rgba(130, 50, 45, 0.45)';
      ctx.fillRect(0, s - 36, s, 14);
      ctx.fillStyle = 'rgba(60, 20, 20, 0.55)';
      ctx.font = 'bold 40px monospace';
      ctx.fillText('=(', 96, 128);
      addNoise(ctx, s, 1600, 0.16);
      break;
    }

    case 'metro_tile': {
      ctx.fillStyle = '#dce4eb';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#9db0c2';
      ctx.lineWidth = 2;
      for (let y = 0; y < s; y += 24) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
        const off = (y / 24) % 2 === 0 ? 0 : 24;
        for (let x = off; x < s; x += 48) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 24);
          ctx.stroke();
        }
      }
      // Classic subway blue/yellow accent stripe
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(0, s * 0.46, s, 16);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, s * 0.54, s, 6);
      break;
    }

    case 'dark_metro_tile': {
      ctx.fillStyle = '#26232e';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#14111a';
      ctx.lineWidth = 2;
      for (let y = 0; y < s; y += 24) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
      }
      ctx.fillStyle = '#581c87';
      ctx.fillRect(0, s * 0.48, s, 14);
      addNoise(ctx, s, 1800, 0.18);
      break;
    }

    case 'redacted_wall': {
      ctx.fillStyle = '#141414';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#e5e5e5';
      ctx.lineWidth = 2;
      for (let i = 0; i <= s; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, s);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(s, i);
        ctx.stroke();
      }
      ctx.fillStyle = '#000000';
      ctx.fillRect(20, 96, s - 40, 44);
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 26px monospace';
      ctx.fillText('[REDACTED]', 48, 128);
      break;
    }

    case 'bookshelf_wall': {
      ctx.fillStyle = '#3b2414';
      ctx.fillRect(0, 0, s, s);
      const bookColors = ['#7f1d1d', '#1e3a8a', '#14532d', '#78350f', '#581c87', '#334155', '#9a3412'];
      for (let shelf = 0; shelf < 4; shelf++) {
        const sy = shelf * 64;
        ctx.fillStyle = '#5c3a21';
        ctx.fillRect(0, sy + 56, s, 8);
        let x = 4;
        while (x < s - 8) {
          const bw = 10 + Math.floor(Math.random() * 14);
          const bh = 36 + Math.floor(Math.random() * 18);
          ctx.fillStyle = bookColors[Math.floor(Math.random() * bookColors.length)];
          ctx.fillRect(x, sy + 56 - bh, bw - 2, bh);
          ctx.fillStyle = 'rgba(255,230,170,0.35)';
          ctx.fillRect(x + 2, sy + 56 - bh + 6, bw - 6, 3);
          x += bw;
        }
      }
      break;
    }

    case 'zenith_cloud': {
      ctx.fillStyle = '#b4c0cc';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 20; i++) {
        const x = Math.random() * s;
        const y = Math.random() * s;
        const r = 20 + Math.random() * 44;
        const g = ctx.createRadialGradient(x, y, 4, x, y, r);
        g.addColorStop(0, 'rgba(255,255,255,0.48)');
        g.addColorStop(1, 'rgba(180,192,204,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      addNoise(ctx, s, 900, 0.08);
      break;
    }

    case 'basalt_rock': {
      ctx.fillStyle = '#241c2e';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 36; i++) {
        ctx.fillStyle = i % 3 === 0 ? '#342645' : '#18121f';
        ctx.fillRect(Math.random() * s, Math.random() * s, 16 + Math.random() * 28, 16 + Math.random() * 28);
      }
      addNoise(ctx, s, 1500, 0.14);
      break;
    }

    case 'wood_crate': {
      ctx.fillStyle = '#8c653b';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#52381c';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, s - 10, s - 10);
      ctx.beginPath();
      ctx.moveTo(10, 10);
      ctx.lineTo(s - 10, s - 10);
      ctx.moveTo(s - 10, 10);
      ctx.lineTo(10, s - 10);
      ctx.stroke();
      addNoise(ctx, s, 800, 0.1);
      break;
    }

    case 'house_siding': {
      ctx.fillStyle = '#d9d4c7';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = 'rgba(80,75,65,0.3)';
      ctx.lineWidth = 2;
      for (let y = 0; y < s; y += 20) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
      }
      addNoise(ctx, s, 600, 0.06);
      break;
    }
  }
}

export function getProceduralTexture(key: TextureKey, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const cacheKey = `${key}_${repeatX}_${repeatY}`;
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const size = 256;
  const [canvas, ctx] = makeCanvas(size);
  drawPattern(key, ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;

  textureCache.set(cacheKey, tex);
  return tex;
}

export function makeSignTexture(
  title: string,
  subtitle: string,
  bgColor = '#111418',
  accentColor = '#38bdf8'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 192);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 176);

  ctx.fillStyle = accentColor;
  ctx.font = 'bold 42px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.slice(0, 20), 256, 74);

  ctx.fillStyle = '#e5e7eb';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(subtitle.slice(0, 26), 256, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function disposeAllCachedTextures() {
  textureCache.forEach((tex) => tex.dispose());
  textureCache.clear();
}
