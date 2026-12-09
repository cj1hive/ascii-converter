// Everything that touches the page: reading controls and showing results
import { CHARSETS } from './config.js';

const $ = (id) => document.getElementById(id);

export const el = {
  drop: $('drop'),
  fileInput: $('file'),
  width: $('width'),
  widthOut: $('widthOut'),
  charset: $('charset'),
  invert: $('invert'),
  color: $('color'),
  copy: $('copy'),
  download: $('download'),
  sample: $('sample'),
  status: $('status'),
  stats: $('stats'),
  stage: $('stage'),
  out: $('out'),
};

// Reads the current values of the controls
export function getOptions() {
  return {
    cols: Number(el.width.value),
    charset: CHARSETS[el.charset.value],
    invert: el.invert.checked,
    color: el.color.checked,
  };
}

// Sizes the font so the art always fills the width of the panel.
// With fewer characters the letters get bigger, with more they get smaller.
export function fitFont() {
  const style = getComputedStyle(el.stage);
  const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
  const available = el.stage.clientWidth - padding;

  // Measure how wide the art is at a test size, then scale to fit
  const testSize = 10;
  el.out.style.fontSize = `${testSize}px`;
  const naturalWidth = el.out.offsetWidth;
  if (!naturalWidth) return;

  const size = Math.max(2, (testSize * available) / naturalWidth);
  el.out.style.fontSize = `${size}px`;
}

// Shows the converted result
export function showResult(result, color) {
  el.stage.classList.add('filled');
  el.stage.classList.toggle('dark', color);
  if (color) el.out.innerHTML = result.html;
  else el.out.textContent = result.text;
  fitFont();
  showStats(result);
}

// Shows how many characters the art has (new lines are not counted)
function showStats({ cols, rows }) {
  const total = cols * rows;
  el.stats.textContent = `${cols} × ${rows} = ${total.toLocaleString()} characters`;
}

// Saves the text as a .txt file
export function downloadText(text, filename) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function setStatus(message) {
  el.status.textContent = message;
}

// Copies the text. If the browser blocks it, select the text instead.
export async function copyOutput() {
  try {
    await navigator.clipboard.writeText(el.out.textContent);
    setStatus('Copied.');
  } catch {
    const range = document.createRange();
    range.selectNodeContents(el.out);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    setStatus('Text selected. Press Ctrl+C or Cmd+C to copy.');
  }
}
