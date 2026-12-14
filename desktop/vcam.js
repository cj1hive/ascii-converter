// Controls the Windows virtual camera from the main process.
// The virtual camera is "softcam", a DirectShow driver. Apps like Discord list it as
// a normal camera named "DirectShow Softcam". We send it frames through koffi,
// a library that lets JavaScript call functions inside a DLL.
const { app } = require('electron');
const fs = require('fs');
const path = require('path');

let api = null;     // the DLL functions, loaded the first time they are needed
let camera = null;  // the running virtual camera (null when it is off)
let frameSize = 0;  // bytes in one frame: width * height * 3

function dllPath() {
  // Lets the DLL location be replaced when testing
  if (process.env.ASCII_VCAM_LIB) return process.env.ASCII_VCAM_LIB;

  const folder = process.arch === 'ia32' ? 'Win32' : 'x64';
  const base = app.isPackaged
    ? path.join(process.resourcesPath, 'softcam')
    : path.join(__dirname, 'vcam');
  return path.join(base, folder, 'softcam.dll');
}

function load() {
  if (api) return api;
  if (process.platform !== 'win32' && !process.env.ASCII_VCAM_LIB) {
    throw new Error('The virtual camera only works on Windows.');
  }

  const file = dllPath();
  if (!fs.existsSync(file)) {
    throw new Error('The virtual camera driver was not found. Try reinstalling ASCII Camera.');
  }

  const koffi = require('koffi');
  const lib = koffi.load(file);
  api = {
    create: lib.func('scCreateCamera', 'void *', ['int', 'int', 'float']),
    remove: lib.func('scDeleteCamera', 'void', ['void *']),
    send: lib.func('scSendFrame', 'void', ['void *', 'void *']),
  };
  return api;
}

function start(width, height) {
  try {
    if (camera) return { ok: true };
    // A frame rate of 0 means every frame is delivered immediately (lowest delay)
    camera = load().create(width, height, 0);
    if (!camera) {
      return { ok: false, error: 'Could not start the virtual camera. Another app may already be using it.' };
    }
    frameSize = width * height * 3;
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

// data: one frame of blue, green, red bytes
function sendFrame(data) {
  // Check the size first, the driver would read past the end of a short frame
  if (!camera || !data || data.byteLength !== frameSize) return;
  api.send(camera, data);
}

function stop() {
  if (camera) {
    api.remove(camera);
    camera = null;
  }
  return { ok: true };
}

module.exports = { start, sendFrame, stop };
