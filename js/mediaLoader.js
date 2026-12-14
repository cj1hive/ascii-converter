// Gets an image or a video ready to be converted

// Remember the address of the last video so we can free it later
let currentVideoUrl = null;

// Loads a file chosen by the person. Gives back an Image or a <video> element.
export function loadMediaFile(file) {
  if (file && file.type.startsWith('image/')) return loadImageFile(file);
  if (file && file.type.startsWith('video/')) return loadVideoFile(file);
  return Promise.reject(new Error('That file is not an image or a video.'));
}

// Reads an image file and returns an Image
function loadImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not read that image. Try another file.'));
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// Loads a video file into a <video> element (it stays hidden, we only read its frames)
function loadVideoFile(file) {
  return new Promise((resolve, reject) => {
    if (currentVideoUrl) URL.revokeObjectURL(currentVideoUrl);
    currentVideoUrl = URL.createObjectURL(file);

    const video = document.createElement('video');
    video.muted = true; // browsers only allow autoplay when the video is muted
    video.loop = true;
    video.playsInline = true;
    video.onloadeddata = () => resolve(video); // the first frame is ready
    video.onerror = () => reject(new Error('Could not play that video. Try an MP4 or WebM file.'));
    video.src = currentVideoUrl;
  });
}

// Draws a simple gradient circle so there is something to try right away
export function createSample() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 400;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 400, 400);

  const gradient = ctx.createRadialGradient(150, 150, 20, 200, 200, 170);
  gradient.addColorStop(0, '#fff');
  gradient.addColorStop(0.5, '#777');
  gradient.addColorStop(1, '#000');

  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(200, 200, 170, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}
