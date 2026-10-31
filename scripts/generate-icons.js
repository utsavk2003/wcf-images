import { PNG } from 'pngjs';
import fs from 'fs';
import path from 'path';

if (!fs.existsSync('public')) {
  fs.mkdirSync('public', { recursive: true });
}

// Generate SVG icon
const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f43f5e" />
      <stop offset="50%" stop-color="#e11d48" />
      <stop offset="100%" stop-color="#9f1239" />
    </linearGradient>
    <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fbbf24" />
      <stop offset="100%" stop-color="#f59e0b" />
    </linearGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="8" stdDeviation="12" flood-opacity="0.3"/>
    </filter>
  </defs>
  <!-- Background with rounded corners -->
  <rect width="512" height="512" rx="112" fill="url(#bg)" />
  
  <!-- Subtle inner border -->
  <rect x="16" y="16" width="480" height="480" rx="96" fill="none" stroke="#ffffff" stroke-opacity="0.15" stroke-width="4" />
  
  <!-- Chef Hat / Crown / W Graphic -->
  <g filter="url(#shadow)" fill="#ffffff">
    <!-- Stylized W & Chef Hat -->
    <path d="M 120 180 C 120 130 160 110 200 130 C 220 90 292 90 312 130 C 352 110 392 130 392 180 C 392 230 360 250 350 260 L 162 260 C 152 250 120 230 120 180 Z" fill="#ffffff" />
    <!-- Hat band -->
    <rect x="156" y="270" width="200" height="34" rx="8" fill="url(#gold)" />
    <!-- Monogram W -->
    <path d="M 170 330 L 205 420 L 256 360 L 307 420 L 342 330 L 312 330 L 285 390 L 256 345 L 227 390 L 200 330 Z" fill="#ffffff" />
  </g>
</svg>`;

fs.writeFileSync('public/favicon.svg', svgContent);
fs.writeFileSync('public/masked-icon.svg', svgContent);

// Function to generate PNG raster image
function createPngIcon(size, filename) {
  const png = new PNG({ width: size, height: size });
  const center = size / 2;
  const radius = size * 0.44;
  const cornerRadius = size * 0.22;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (size * y + x) << 2;

      // Rounded rectangle distance
      const dx = Math.max(Math.abs(x - center) - (center - cornerRadius), 0);
      const dy = Math.max(Math.abs(y - center) - (center - cornerRadius), 0);
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist > cornerRadius) {
        // Outside rounded rect
        png.data[idx] = 0;
        png.data[idx + 1] = 0;
        png.data[idx + 2] = 0;
        png.data[idx + 3] = 0;
        continue;
      }

      // Inside: Wonderchef crimson red gradient
      const gradientFactor = (x + y) / (2 * size);
      const r = Math.round(244 * (1 - gradientFactor) + 159 * gradientFactor);
      const g = Math.round(63 * (1 - gradientFactor) + 18 * gradientFactor);
      const b = Math.round(94 * (1 - gradientFactor) + 57 * gradientFactor);

      // Icon graphics (stylized Chef hat + W)
      const nx = x / size; // 0..1
      const ny = y / size; // 0..1

      let isWhite = false;
      let isGold = false;

      // Hat cloud circles:
      // Left puff: center (0.35, 0.35), r=0.12
      // Middle puff: center (0.50, 0.28), r=0.15
      // Right puff: center (0.65, 0.35), r=0.12
      // Hat base: y between 0.35 and 0.50, x between 0.30 and 0.70
      const dLeft = Math.hypot(nx - 0.36, ny - 0.36);
      const dMid = Math.hypot(nx - 0.50, ny - 0.30);
      const dRight = Math.hypot(nx - 0.64, ny - 0.36);

      if (dLeft < 0.12 || dMid < 0.15 || dRight < 0.12) {
        isWhite = true;
      } else if (ny >= 0.35 && ny <= 0.48 && nx >= 0.30 && nx <= 0.70) {
        isWhite = true;
      }

      // Gold band at ny between 0.50 and 0.55, nx between 0.32 and 0.68
      if (ny >= 0.50 && ny <= 0.55 && nx >= 0.32 && nx <= 0.68) {
        isGold = true;
        isWhite = false;
      }

      // W shape at ny between 0.60 and 0.80
      if (ny >= 0.60 && ny <= 0.80) {
        // Let's create lines for W
        // Legs:
        // Leg 1: (0.32, 0.60) to (0.41, 0.80)
        // Leg 2: (0.41, 0.80) to (0.50, 0.67)
        // Leg 3: (0.50, 0.67) to (0.59, 0.80)
        // Leg 4: (0.59, 0.80) to (0.68, 0.60)
        const t1 = (ny - 0.60) / 0.20; // 0 to 1
        const line1X = 0.33 + 0.08 * t1;
        const line2X = 0.41 + 0.09 * (1 - ((ny - 0.67) / 0.13));
        const line3X = 0.50 + 0.09 * ((ny - 0.67) / 0.13);
        const line4X = 0.67 - 0.08 * t1;

        const strokeWidth = 0.035;
        if (Math.abs(nx - line1X) < strokeWidth) isWhite = true;
        if (ny >= 0.67 && Math.abs(nx - line2X) < strokeWidth) isWhite = true;
        if (ny >= 0.67 && Math.abs(nx - line3X) < strokeWidth) isWhite = true;
        if (Math.abs(nx - line4X) < strokeWidth) isWhite = true;
      }

      if (isGold) {
        png.data[idx] = 251;
        png.data[idx + 1] = 191;
        png.data[idx + 2] = 36;
        png.data[idx + 3] = 255;
      } else if (isWhite) {
        png.data[idx] = 255;
        png.data[idx + 1] = 255;
        png.data[idx + 2] = 255;
        png.data[idx + 3] = 255;
      } else {
        png.data[idx] = r;
        png.data[idx + 1] = g;
        png.data[idx + 2] = b;
        png.data[idx + 3] = 255;
      }
    }
  }

  const buffer = PNG.sync.write(png);
  fs.writeFileSync(path.join('public', filename), buffer);
  console.log(`Generated ${filename} (${size}x${size})`);
}

createPngIcon(192, 'pwa-192x192.png');
createPngIcon(512, 'pwa-512x512.png');
createPngIcon(180, 'apple-touch-icon.png');
createPngIcon(64, 'favicon.ico');
