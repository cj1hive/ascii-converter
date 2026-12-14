// The conversion logic. It only deals with pixels and text, not the page.
import { CHAR_ASPECT } from './config.js';

// A small hidden canvas used to shrink the image and read its pixels
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });

// Escape characters that would break the HTML in color mode
function escapeHtml(ch) {
  return ch
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Turns an image, a video frame, or a canvas into ASCII.
// options: { cols, charset, invert, color, mirror }
// Returns { text, html, cols, rows, colors, color }
export function convertToAscii(source, { cols, charset, invert, color, mirror }) {
  const srcWidth = source.naturalWidth || source.videoWidth || source.width;
  const srcHeight = source.naturalHeight || source.videoHeight || source.height;
  const rows = Math.max(1, Math.round(cols * (srcHeight / srcWidth) * CHAR_ASPECT));

  // Draw the image small: one pixel on this canvas becomes one character
  canvas.width = cols;
  canvas.height = rows;
  ctx.clearRect(0, 0, cols, rows);
  ctx.save();
  if (mirror) {
    // Flip left and right
    ctx.translate(cols, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, 0, 0, cols, rows);
  ctx.restore();
  const data = ctx.getImageData(0, 0, cols, rows).data; // r, g, b, a, r, g, b, a, ...

  // Color mode has a dark background, so bright pixels get the dense characters.
  // That means the order is flipped (and "invert" flips it back).
  const ramp = Array.from(charset);
  if (invert !== color) ramp.reverse();

  // Transparent pixels count as black in color mode and white otherwise
  const background = color ? 0 : 255;

  const colors = new Uint8ClampedArray(cols * rows * 3); // r, g, b of every character
  let text = ''; // plain characters, used for copying
  let html = ''; // the same characters wrapped in colored spans

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4;
      const alpha = data[i + 3] / 255;
      const r = data[i] * alpha + background * (1 - alpha);
      const g = data[i + 1] * alpha + background * (1 - alpha);
      const b = data[i + 2] * alpha + background * (1 - alpha);

      // How bright the pixel looks to the human eye
      const brightness = 0.299 * r + 0.587 * g + 0.114 * b;

      // Pick the character that matches the brightness
      const index = Math.floor((brightness / 255) * (ramp.length - 1));
      const ch = ramp[index];

      // Remember the color so it can be drawn into an image later
      const c = (y * cols + x) * 3;
      colors[c] = r;
      colors[c + 1] = g;
      colors[c + 2] = b;

      text += ch;
      if (color) {
        html += ch === ' '
          ? ' '
          : `<span style="color:rgb(${r | 0},${g | 0},${b | 0})">${escapeHtml(ch)}</span>`;
      }
    }
    text += '\n';
    html += '\n';
  }

  return { text, html, cols, rows, colors, color };
}
