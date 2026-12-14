// Sends the live ASCII picture to the Windows virtual camera.
// This only works inside the desktop app, which provides the `api` object.

// The virtual camera has a fixed size (the width and height must be multiples of 4)
export const VCAM_WIDTH = 1280;
export const VCAM_HEIGHT = 720;

// Send at most 30 frames per second
const FRAME_INTERVAL = 1000 / 30;

// api: window.desktop.virtualCamera. source: the canvas with the ASCII picture.
export function createVirtualCamera(api, source) {
  const canvas = document.createElement('canvas');
  canvas.width = VCAM_WIDTH;
  canvas.height = VCAM_HEIGHT;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  // One frame in the order the virtual camera wants: blue, green, red for each pixel
  const frame = new Uint8Array(VCAM_WIDTH * VCAM_HEIGHT * 3);

  let on = false;
  let lastSent = 0;

  return {
    isOn: () => on,

    async start() {
      const result = await api.start(VCAM_WIDTH, VCAM_HEIGHT);
      if (result.ok) on = true;
      return result;
    },

    async stop() {
      on = false;
      await api.stop();
    },

    // Call this right after drawing a new frame on the source canvas
    push(color) {
      const now = performance.now();
      if (now - lastSent < FRAME_INTERVAL) return;
      lastSent = now;

      // Background first, then the picture, scaled to fit without stretching
      ctx.fillStyle = color ? '#0d1117' : '#fbfaf6';
      ctx.fillRect(0, 0, VCAM_WIDTH, VCAM_HEIGHT);
      const scale = Math.min(VCAM_WIDTH / source.width, VCAM_HEIGHT / source.height);
      const w = source.width * scale;
      const h = source.height * scale;
      ctx.drawImage(source, (VCAM_WIDTH - w) / 2, (VCAM_HEIGHT - h) / 2, w, h);

      // Canvas pixels are red, green, blue, alpha. The camera wants blue, green, red.
      const rgba = ctx.getImageData(0, 0, VCAM_WIDTH, VCAM_HEIGHT).data;
      for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
        frame[j] = rgba[i + 2];
        frame[j + 1] = rgba[i + 1];
        frame[j + 2] = rgba[i];
      }
      api.sendFrame(frame);
    },
  };
}
