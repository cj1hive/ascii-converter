// Draws live video as ASCII on the graphics card (WebGL).
// Each video frame goes straight to the GPU, and one small program (a shader)
// turns it into characters. Nothing is read back into JavaScript, which keeps
// the delay as low as possible.

// Size of one character on the output canvas, in pixels
export const CELL_W = 12;
export const CELL_H = 22;

// The character sheet is drawn at double size so the letters stay sharp
const ATLAS_SCALE = 2;

const VERTEX = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5); // (0, 0) is the top left
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uVideo;  // the current video frame
uniform sampler2D uAtlas;  // all characters in one row, dark to light
uniform vec2 uGrid;        // columns and rows
uniform float uCount;      // number of characters in the atlas
uniform float uMirror;     // 1 = flip left and right
uniform float uColor;      // 1 = color mode
uniform vec3 uPaper;       // background color
uniform vec3 uInk;         // text color in plain mode
varying vec2 vUv;

void main() {
  vec2 scaled = vUv * uGrid;
  vec2 cell = floor(scaled);
  vec2 inCell = fract(scaled);

  // Where this cell sits in the video
  vec2 center = (cell + 0.5) / uGrid;
  if (uMirror > 0.5) center.x = 1.0 - center.x;

  // Average four points inside the cell for a smoother result
  vec2 d = 0.25 / uGrid;
  vec3 rgb = (
    texture2D(uVideo, center + vec2(-d.x, -d.y)).rgb +
    texture2D(uVideo, center + vec2( d.x, -d.y)).rgb +
    texture2D(uVideo, center + vec2(-d.x,  d.y)).rgb +
    texture2D(uVideo, center + vec2( d.x,  d.y)).rgb
  ) * 0.25;

  // Brightness picks the character
  float brightness = dot(rgb, vec3(0.299, 0.587, 0.114));
  float index = min(floor(brightness * (uCount - 1.0) + 0.0001), uCount - 1.0);

  // Read that character from the atlas
  float mask = texture2D(uAtlas, vec2((index + inCell.x) / uCount, inCell.y)).r;

  vec3 ink = uColor > 0.5 ? rgb : uInk;
  gl_FragColor = vec4(mix(uPaper, ink, mask), 1.0);
}`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader));
  }
  return shader;
}

// A texture that is not resized or blended with its edges
function createTexture(gl, unit) {
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}

// Returns { draw(video, options) }, or null if WebGL is not available
export function createGpuRenderer(canvas) {
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    desynchronized: true,          // lower delay: skip waiting for the page compositor
    powerPreference: 'high-performance',
  });
  if (!gl) return null;

  let program;
  try {
    program = gl.createProgram();
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  } catch (error) {
    console.error('Shader error:', error);
    return null;
  }
  gl.useProgram(program);

  // One rectangle that covers the whole canvas
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const videoTexture = createTexture(gl, 0);
  const atlasTexture = createTexture(gl, 1);

  const u = {};
  ['uVideo', 'uAtlas', 'uGrid', 'uCount', 'uMirror', 'uColor', 'uPaper', 'uInk']
    .forEach((name) => { u[name] = gl.getUniformLocation(program, name); });
  gl.uniform1i(u.uVideo, 0);
  gl.uniform1i(u.uAtlas, 1);

  let atlasKey = ''; // which characters are in the atlas right now

  // Draws every character once, side by side, white on black
  function buildAtlas(ramp) {
    const w = CELL_W * ATLAS_SCALE;
    const h = CELL_H * ATLAS_SCALE;
    const sheet = document.createElement('canvas');
    sheet.width = w * ramp.length;
    sheet.height = h;

    const ctx = sheet.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${Math.round(w / 0.6)}px "IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace`;
    ramp.forEach((ch, i) => ctx.fillText(ch, i * w + w / 2, h / 2));

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
  }

  // Draws one frame. Returns { cols, rows }, or null if the video has no picture yet.
  function draw(video, { cols, charset, invert, color, mirror }) {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) return null;

    const rows = Math.max(1, Math.round(cols * (vh / vw) * (CELL_W / CELL_H)));
    const width = cols * CELL_W;
    const height = rows * CELL_H;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }

    // Same character order as the CPU version in converter.js
    const ramp = Array.from(charset);
    if (invert !== color) ramp.reverse();
    const key = ramp.join('');
    if (key !== atlasKey) {
      buildAtlas(ramp);
      atlasKey = key;
    }

    // Send the new video frame to the GPU
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, videoTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);

    gl.uniform2f(u.uGrid, cols, rows);
    gl.uniform1f(u.uCount, ramp.length);
    gl.uniform1f(u.uMirror, mirror ? 1 : 0);
    gl.uniform1f(u.uColor, color ? 1 : 0);
    // Same colors as the CSS: dark panel in color mode, light paper otherwise
    if (color) gl.uniform3f(u.uPaper, 13 / 255, 17 / 255, 23 / 255);
    else gl.uniform3f(u.uPaper, 251 / 255, 250 / 255, 246 / 255);
    gl.uniform3f(u.uInk, 21 / 255, 26 / 255, 36 / 255);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return { cols, rows };
  }

  return { draw };
}
