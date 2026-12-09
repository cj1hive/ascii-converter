// Entry point: connects the controls to the converter
import { convertToAscii } from './converter.js';
import { loadImageFile, createSample } from './imageLoader.js';
import { el, getOptions, showResult, setStatus, copyOutput, downloadText, fitFont } from './ui.js';

// The current image (null until one is chosen)
let source = null;

// The most recent conversion result (used for downloading)
let lastResult = null;

// Convert the current image with the current settings and show it
function render() {
  if (!source) return;
  const options = getOptions();
  const result = convertToAscii(source, options);
  lastResult = result;
  showResult(result, options.color);
}

// Load a file, then render it
async function handleFile(file) {
  try {
    source = await loadImageFile(file);
    setStatus('');
    render();
  } catch (error) {
    setStatus(error.message);
  }
}

// ----- File selection -----
el.drop.addEventListener('click', () => el.fileInput.click());
el.drop.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    el.fileInput.click();
  }
});
el.fileInput.addEventListener('change', () => handleFile(el.fileInput.files[0]));

// ----- Drag and drop -----
['dragenter', 'dragover'].forEach((type) =>
  el.drop.addEventListener(type, (e) => {
    e.preventDefault();
    el.drop.classList.add('over');
  })
);
['dragleave', 'drop'].forEach((type) =>
  el.drop.addEventListener(type, (e) => {
    e.preventDefault();
    el.drop.classList.remove('over');
  })
);
el.drop.addEventListener('drop', (e) => handleFile(e.dataTransfer.files[0]));

// ----- Settings -----
el.width.addEventListener('input', () => {
  el.widthOut.textContent = el.width.value;
  render();
});
el.charset.addEventListener('change', render);
el.invert.addEventListener('change', render);
el.color.addEventListener('change', render);

// ----- Buttons -----
el.sample.addEventListener('click', () => {
  source = createSample();
  setStatus('');
  render();
});

el.copy.addEventListener('click', () => {
  if (!source) {
    setStatus('Choose an image first.');
    return;
  }
  copyOutput();
});

el.download.addEventListener('click', () => {
  if (!lastResult) {
    setStatus('Choose an image first.');
    return;
  }
  downloadText(lastResult.text, 'ascii-art.txt');
  setStatus('Downloaded.');
});

// Refit the text when the window changes size
window.addEventListener('resize', () => {
  if (source) fitFont();
});
