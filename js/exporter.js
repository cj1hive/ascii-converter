// Draws the result onto a canvas and exports it as a PNG image.
// A text file cannot hold colors, but an image can.

const FONT_SIZE = 16;
const FONT = `${FONT_SIZE}px "IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace`;

// result: what convertToAscii returned. Gives back a Promise with the PNG file.
export function createPng({ text, cols, rows, colors, color }) {
  const lines = text.split('\n');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  // Measure one character to get the size of every cell
  ctx.font = FONT;
  const cellWidth = ctx.measureText('M').width;
  const cellHeight = FONT_SIZE;

  canvas.width = Math.ceil(cellWidth * cols);
  canvas.height = cellHeight * rows;

  // Changing the canvas size resets it, so set the font again
  ctx.font = FONT;
  ctx.textBaseline = 'top';

  // Same backgrounds as the page: dark for color mode, light otherwise
  ctx.fillStyle = color ? '#0d1117' : '#fbfaf6';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // In plain mode every character has the same ink color
  ctx.fillStyle = '#151a24';

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const ch = lines[y][x];
      if (ch === ' ') continue;

      if (color) {
        const c = (y * cols + x) * 3;
        ctx.fillStyle = `rgb(${colors[c]},${colors[c + 1]},${colors[c + 2]})`;
      }
      ctx.fillText(ch, x * cellWidth, y * cellHeight);
    }
  }

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
