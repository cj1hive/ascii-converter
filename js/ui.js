// Everything that touches the page: reading controls and showing results
import { CHARSETS } from './config.js';

const $ = (id) => document.getElementById(id);

export const el = {
  drop: $('drop'),
  fileInput: $('file'),
  camera: $('camera'),
  cameraSelect: $('cameraSelect'),
  streamView: $('streamView'),
  vcam: $('vcam'),
  width: $('width'),
  widthOut: $('widthOut'),
  charset: $('charset'),
  color: $('color'),
  mirror: $('mirror'),
  invert: $('invert'),
  copy: $('copy'),
  download: $('download'),
  downloadPng: $('downloadPng'),
  sample: $('sample'),
  videoControls: $('videoControls'),
  playPause: $('playPause'),
  seek: $('seek'),
  status: $('status'),
  stats: $('stats'),
  stage: $('stage'),
  out: $('out'),
  gpu: $('gpu'),
  promo: $('appPromo'),
};

// Reads the current values of the controls
export function getOptions() {
  return {
    cols: Number(el.width.value),
    charset: CHARSETS[el.charset.value],
    invert: el.invert.checked,
    color: el.color.checked,
    mirror: el.mirror.checked,
  };
}

// ----- Output panel -----

// Shrinks or grows the font so the text always fills the width of the panel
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

// Panel style: dark in color mode so the colors stand out
export function prepareStage(color) {
  el.stage.classList.add('filled');
  el.stage.classList.toggle('dark', color);
}

// Shows a converted result as text (used for images)
export function showResult(result, color, refit = true) {
  prepareStage(color);
  if (color) el.out.innerHTML = result.html;
  else el.out.textContent = result.text;
  if (refit) fitFont();
  showStats(result);
}

// Shows how many characters the art has (new lines are not counted)
export function showStats({ cols, rows }) {
  const total = cols * rows;
  el.stats.textContent = `${cols} × ${rows} = ${total.toLocaleString()} characters`;
}

// Switches between the text output (images) and the canvas output (live video)
export function showLive(on) {
  el.gpu.hidden = !on;
  el.out.hidden = on;
}

// Stream view hides everything except the art, so the window is clean to share
export function setStreamView(on) {
  document.body.classList.toggle('stream', on);
}

export function isStreamView() {
  return document.body.classList.contains('stream');
}

// The webcam button switches between starting and stopping the camera
export function setCameraButton(running) {
  el.camera.textContent = running ? 'Stop webcam' : 'Use webcam';
}

// Shows the empty message again
export function clearOutput() {
  el.stage.classList.remove('filled', 'dark');
  el.out.innerHTML = '<span class="empty">Your ASCII art will appear here.</span>';
  el.stats.textContent = '';
}

// Fills the camera list with the connected cameras and selects the given one
export function fillCameraSelect(cameras, selectedId) {
  el.cameraSelect.replaceChildren(new Option('Default camera', ''));
  cameras.forEach((camera, i) => {
    el.cameraSelect.append(new Option(camera.label || `Camera ${i + 1}`, camera.deviceId));
  });
  // Only select a camera that is still in the list
  const found = cameras.some((camera) => camera.deviceId === selectedId);
  el.cameraSelect.value = found ? selectedId : '';
}

// ----- Messages and video controls -----

export function setStatus(message) {
  el.status.textContent = message;
}

// Shows or hides the play button and progress bar (only used for video files)
export function showVideoControls(show) {
  el.videoControls.hidden = !show;
}

export function setPlayLabel(playing) {
  el.playPause.textContent = playing ? 'Pause' : 'Play';
}

// fraction is a number from 0 to 1
export function setSeek(fraction) {
  el.seek.value = Math.round(fraction * 1000) || 0;
}

// ----- Copy and download -----

// Saves any file (a Blob) to the computer
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

// Saves the text as a .txt file
export function downloadText(text, filename) {
  downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), filename);
}

// Copies text to the clipboard, with an older method as a backup
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    setStatus('Copied.');
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    setStatus(ok ? 'Copied.' : 'Could not copy. Use Download .txt instead.');
  }
}
