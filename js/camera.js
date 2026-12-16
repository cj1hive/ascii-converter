// Finds the cameras connected to the computer, and starts one

// Our own virtual camera shows up in the camera list too. It must never be used as
// the source, because it would film its own output.
const isVirtualCamera = (label) => /softcam|ascii camera/i.test(label || '');

// Lists the connected cameras. Names are only known after the camera was allowed once.
export async function listCameras() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return [];
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter((d) => d.kind === 'videoinput' && !isVirtualCamera(d.label));
}

// Does Windows list "ASCII Camera" as a camera? That means the installer registered it.
// Gives back true or false, or null when camera names are not known yet
// (they only appear after a camera was allowed once).
export async function virtualCameraListed() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return null;
  const cameras = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
  if (!cameras.some((d) => d.label)) return null;
  return cameras.some((d) => /ascii camera/i.test(d.label));
}

// Opens one camera. An empty deviceId means the default camera.
async function open(deviceId) {
  // A small picture and a high frame rate keep the delay low.
  // The ASCII output has far fewer pixels than the camera anyway.
  const video = { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 60 } };
  if (deviceId) video.deviceId = { exact: deviceId };
  return navigator.mediaDevices.getUserMedia({ video, audio: false });
}

// Starts a camera and gives back a playing <video> element
export async function startCamera(deviceId = '') {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('The camera needs a secure page (https or localhost).');
  }

  let stream;
  try {
    try {
      stream = await open(deviceId);
    } catch (error) {
      // The saved camera is not connected any more, so use the default one
      if (error.name !== 'OverconstrainedError' || !deviceId) throw error;
      stream = await open('');
    }

    // If the default camera turned out to be the virtual one, pick a real camera instead
    if (isVirtualCamera(stream.getVideoTracks()[0].label)) {
      stream.getTracks().forEach((track) => track.stop());
      const real = (await listCameras())[0];
      if (!real) {
        const message = new Error('No camera was found. The virtual camera cannot be used as the source.');
        message.friendly = true; // already a readable message
        throw message;
      }
      stream = await open(real.deviceId);
    }
  } catch (error) {
    throw error.friendly ? error : new Error(friendlyMessage(error));
  }

  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  await video.play();
  return video;
}

// Which camera a running video is using
export function cameraId(video) {
  const track = video.srcObject && video.srcObject.getVideoTracks()[0];
  return track ? track.getSettings().deviceId || '' : '';
}

// Stops the camera so its light turns off
export function stopCamera(video) {
  if (video.srcObject) video.srcObject.getTracks().forEach((track) => track.stop());
  video.srcObject = null;
}

function friendlyMessage(error) {
  switch (error.name) {
    case 'NotAllowedError': return 'Camera access was blocked. Allow the camera and try again.';
    case 'NotFoundError': return 'No camera was found.';
    case 'NotReadableError': return 'The camera is busy. Close other apps that use it and try again.';
    default: return 'Could not start the camera.';
  }
}
