// Entry point: connects the controls to the converter
import { convertToAscii } from './converter.js';
import { createGpuRenderer } from './gpuRenderer.js';
import { loadMediaFile, createSample } from './mediaLoader.js';
import { startCamera, stopCamera, listCameras, cameraId, virtualCameraListed } from './camera.js';
import { createPng } from './exporter.js';
import { createVirtualCamera } from './virtualCamera.js';
import {
  el, getOptions, showResult, showStats, prepareStage, showLive, fitFont,
  setStreamView, isStreamView, setStatus, showVideoControls, setPlayLabel, setSeek,
  downloadText, downloadBlob, copyText, fillCameraSelect, clearOutput, setCameraButton,
} from './ui.js';

// Draws live video on the graphics card. It is null if WebGL is not available,
// and then the slower text version is used instead.
const gpu = createGpuRenderer(el.gpu);

// The current image, video, or webcam (null until one is chosen)
let source = null;
let isCamera = false;

// Video playback
let lastFrameTime = 0;     // used to limit the slower text version
let draggingSeek = false;  // true while the person drags the progress bar

const isVideo = () => source instanceof HTMLVideoElement;

// The desktop app already has this page, so hide the download note there
if (/Electron/i.test(navigator.userAgent)) {
  el.promo.hidden = true;
  el.installBtn.hidden = true;
}

// The Windows virtual camera only exists in the desktop app
const vcam = window.desktop ? createVirtualCamera(window.desktop.virtualCamera, el.gpu) : null;
if (vcam) el.vcam.hidden = false;

// ---------- Showing the current source ----------

// Shows the current source with the current settings
function render(refit = true) {
  if (!source) return;
  const options = getOptions();

  if (isVideo() && gpu) {
    prepareStage(options.color);
    const size = gpu.draw(source, options);
    if (size) showStats(size);
  } else {
    showResult(convertToAscii(source, options), options.color, refit);
  }
}

// Draws one video frame. This runs for every new frame from the video or camera.
function renderFrame() {
  if (gpu) {
    const options = getOptions();
    gpu.draw(source, options);
    if (vcam && vcam.isOn()) vcam.push(options.color);
  } else {
    // The text version is heavy, so limit it (color mode is heavier still)
    const now = performance.now();
    if (source.paused || now - lastFrameTime < (el.color.checked ? 80 : 50)) return;
    lastFrameTime = now;
    render(false);
  }
  if (!isCamera && !draggingSeek) setSeek(source.currentTime / source.duration);
}

// Calls renderFrame for every new frame of this video, as soon as the frame is ready.
// requestVideoFrameCallback is the lowest-delay way to do that.
function startFrameLoop(video) {
  const next = () => {
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(tick);
    else requestAnimationFrame(tick);
  };
  const tick = () => {
    if (source !== video) return; // another source was chosen, so stop this loop
    renderFrame();
    next();
  };
  next();
}

// ---------- Changing the source ----------

// Pauses the old video and turns the camera off
function stopSource() {
  if (!isVideo()) return;
  source.pause();
  if (isCamera) stopCamera(source);
}

function useSource(newSource, camera = false) {
  stopSource();
  source = newSource;
  isCamera = camera;
  setStatus('');
  setCameraButton(camera);
  if (!isVideo()) stopVirtualCamera(); // a still image has nothing to send

  showVideoControls(isVideo() && !camera);
  showLive(isVideo() && Boolean(gpu));

  if (isVideo()) {
    if (!camera) {
      source.addEventListener('play', () => setPlayLabel(true));
      source.addEventListener('pause', () => setPlayLabel(false));
      source.addEventListener('seeked', () => render(false)); // update the picture after seeking
      source.play().catch(() => {});
      setPlayLabel(true);
    }
    startFrameLoop(source);
  }

  render();
}

async function handleFile(file) {
  try {
    useSource(await loadMediaFile(file));
  } catch (error) {
    setStatus(error.message);
  }
}

// The current picture as text, for copying and downloading
function currentResult() {
  return convertToAscii(source, getOptions());
}

function toggleStreamView(on) {
  setStreamView(on);
  fitFont();
}

// ---------- File selection ----------
el.drop.addEventListener('click', () => el.fileInput.click());
el.drop.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    el.fileInput.click();
  }
});
el.fileInput.addEventListener('change', () => handleFile(el.fileInput.files[0]));

// ---------- Drag and drop ----------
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

// ---------- Webcam and stream view ----------
// The camera used last time is remembered
function savedCamera() {
  try { return localStorage.getItem('camera') || ''; } catch { return ''; }
}

// Looks for connected cameras and shows them in the list
async function refreshCameras(selectedId) {
  fillCameraSelect(await listCameras(), selectedId || el.cameraSelect.value || savedCamera());
}

// Starts the camera that is selected in the list
async function startSelectedCamera() {
  setStatus('Starting the camera...');
  try {
    const video = await startCamera(el.cameraSelect.value);
    useSource(video, true);
    if (vcamWanted) await startVirtualCamera();
    // Now that the camera was allowed, the list has real names
    const id = cameraId(video);
    try { localStorage.setItem('camera', id); } catch { /* storage is not available */ }
    await refreshCameras(id);
  } catch (error) {
    setStatus(error.message);
  }
}

// The button starts the selected camera, or releases it when it is running
el.camera.addEventListener('click', () => (isCamera ? releaseWebcam() : startSelectedCamera()));
// Choosing another camera while one is running switches to it
el.cameraSelect.addEventListener('change', () => { if (isCamera) startSelectedCamera(); });
// Plugging in or removing a camera updates the list
if (navigator.mediaDevices) navigator.mediaDevices.addEventListener('devicechange', () => refreshCameras());
refreshCameras();

el.streamView.addEventListener('click', () => toggleStreamView(true));
el.stage.addEventListener('dblclick', () => { if (isStreamView()) toggleStreamView(false); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isStreamView()) toggleStreamView(false);
});

// ---------- Virtual camera (desktop app) ----------
// The "ASCII Camera" device is turned on automatically when the webcam starts,
// unless the person turned it off with the button.
let vcamWanted = true;

async function startVirtualCamera() {
  if (!vcam || vcam.isOn()) return;
  if (!gpu) {
    setStatus('The virtual camera needs WebGL, which is not available here.');
    return;
  }
  const result = await vcam.start();
  if (!result.ok) {
    setStatus(result.error);
    return;
  }
  el.vcam.textContent = 'Stop virtual camera';

  // Check that Windows really lists the device (the installer adds it)
  if ((await virtualCameraListed()) === false) {
    setStatus('ASCII Camera is running, but Windows does not list it as a camera yet. '
      + 'Reinstall the app and accept the administrator prompt, then restart Discord.');
    return;
  }
  setStatus(isVideo()
    ? 'ASCII Camera is on. In Discord, choose "ASCII Camera" as your camera.'
    : 'ASCII Camera is on. Click Use webcam to send video. In Discord, choose "ASCII Camera".');
}

// Turns the virtual camera off. Apps that use it see no signal.
async function stopVirtualCamera() {
  if (!vcam || !vcam.isOn()) return;
  await vcam.stop();
  el.vcam.textContent = 'Start virtual camera';
}

// Turns the webcam off: the camera light goes out and other apps can use the camera again
async function releaseWebcam() {
  if (!isCamera) return;
  await stopVirtualCamera();
  stopSource();
  source = null;
  isCamera = false;
  setCameraButton(false);
  showLive(false);
  clearOutput();
  setStatus('The camera was released.');
}

if (vcam) {
  el.vcam.addEventListener('click', async () => {
    if (vcam.isOn()) {
      vcamWanted = false;
      await vcam.stop();
      el.vcam.textContent = 'Start virtual camera';
      setStatus('Virtual camera stopped.');
    } else {
      vcamWanted = true;
      await startVirtualCamera();
    }
  });
}

// ---------- Settings ----------
el.width.addEventListener('input', () => {
  el.widthOut.textContent = el.width.value;
  render();
});
el.charset.addEventListener('change', () => render());
el.invert.addEventListener('change', () => render());
el.color.addEventListener('change', () => render());
el.mirror.addEventListener('change', () => render());

// ---------- Video controls ----------
el.playPause.addEventListener('click', () => {
  if (!isVideo()) return;
  if (source.paused) source.play();
  else source.pause();
});

el.seek.addEventListener('pointerdown', () => { draggingSeek = true; });
el.seek.addEventListener('pointerup', () => { draggingSeek = false; });
el.seek.addEventListener('input', () => {
  if (!isVideo()) return;
  source.currentTime = (Number(el.seek.value) / 1000) * source.duration;
});

// ---------- Buttons ----------
el.sample.addEventListener('click', () => useSource(createSample()));

el.copy.addEventListener('click', () => {
  if (!source) {
    setStatus('Choose an image, video, or webcam first.');
    return;
  }
  copyText(currentResult().text);
});

el.download.addEventListener('click', () => {
  if (!source) {
    setStatus('Choose an image, video, or webcam first.');
    return;
  }
  downloadText(currentResult().text, 'ascii-art.txt');
  setStatus('Downloaded.');
});

el.downloadPng.addEventListener('click', async () => {
  if (!source) {
    setStatus('Choose an image, video, or webcam first.');
    return;
  }
  const blob = await createPng(currentResult());
  downloadBlob(blob, 'ascii-art.png');
  setStatus('Downloaded.');
});

// Refit the text when the window changes size
window.addEventListener('resize', () => {
  if (source) fitFont();
});

// Closing the window releases the camera and the virtual camera
window.addEventListener('pagehide', () => {
  if (isCamera) stopCamera(source);
  if (vcam) vcam.stop();
});
