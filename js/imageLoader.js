// Gets an image ready to be converted

// Reads a file from the file input or drag and drop, and returns an Image
export function loadImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('That file is not an image. Choose a PNG, JPG, GIF, or WebP.'));
      return;
    }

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
