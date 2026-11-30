var recoilOffset = 0, muzzleTimer = 0, walkBobPhase = 0;

const VS_SRC = `
  attribute vec3 aPos;
  attribute vec2 aUV;
  attribute float aLight;
  uniform mat4 uProj;
  uniform mat4 uView;
  varying vec2 vUV;
  varying float vLight;
  varying float vDepth;
  void main() {
    vec4 viewPos = uView * vec4(aPos, 1.0);
    gl_Position = uProj * viewPos;
    vUV = aUV;
    vLight = aLight;
    vDepth = -viewPos.z;
  }
`;

const FS_SRC = `
  precision mediump float;
  uniform sampler2D uTex;
  uniform vec3 uTint;
  varying vec2 vUV;
  varying float vLight;
  varying float vDepth;
  void main() {
    vec4 tex = texture2D(uTex, vUV);
    if (tex.a < 0.1) discard;
    float fog = clamp(1.0 - (vDepth / 48.0), 0.18, 1.0);
    vec3 col = tex.rgb * uTint * vLight * fog;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function createGLShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  return s;
}

function createGLProgram(gl) {
  const p = gl.createProgram();
  gl.attachShader(p, createGLShader(gl, gl.VERTEX_SHADER, VS_SRC));
  gl.attachShader(p, createGLShader(gl, gl.FRAGMENT_SHADER, FS_SRC));
  gl.linkProgram(p);
  return p;
}

function makeGLTexture(gl, drawFn, repeat) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  drawFn(c.getContext("2d"));
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return tex;
}

function buildSiegeGLTextures(gl) {
  return {
    wall: makeGLTexture(gl, ctx => {
      ctx.fillStyle = "#526075"; ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = "#334155"; ctx.fillRect(0, 0, 256, 18); ctx.fillRect(0, 232, 256, 24);
      ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 4; ctx.strokeRect(4, 20, 120, 210); ctx.strokeRect(132, 20, 120, 210);
      for (let i = 0; i < 500; i++) {
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.06)";
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
      }
    }, false),
    barricade: makeGLTexture(gl, ctx => {
      for (let y = 0; y < 256; y += 32) {
        ctx.fillStyle = (y / 32) % 2 === 0 ? "#9a450c" : "#7c3408";
        ctx.fillRect(0, y, 256, 30);
        ctx.fillStyle = "#3b1702"; ctx.fillRect(0, y + 30, 256, 2);
      }
      ctx.strokeStyle = "#facc15"; ctx.lineWidth = 20;
      ctx.beginPath(); ctx.moveTo(12, 12); ctx.lineTo(244, 244); ctx.moveTo(244, 12); ctx.lineTo(12, 244); ctx.stroke();
    }, false),
    floor: makeGLTexture(gl, ctx => {
      ctx.fillStyle = "#1e293b"; ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 6; ctx.strokeRect(0, 0, 256, 256);
      ctx.fillStyle = "rgba(255,255,255,0.03)"; ctx.fillRect(8, 8, 114, 114); ctx.fillRect(134, 134, 114, 114);
    }, true),
    solid: makeGLTexture(gl, ctx => {
      ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 256, 256);
    }, false)
  };
}

function getPerspectiveMat(fovRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, (2 * far * near) * nf, 0
  ]);
}

function getViewMat(ex, ey, ez, yawAng) {
  const c = Math.cos(-yawAng), s = Math.sin(-yawAng);
  return new Float32Array([
    c, 0, -s, 0,
    0, 1, 0, 0,
    s, 0, c, 0,
    -(c * ex + s * ez), -ey, -(-s * ex + c * ez), 1
  ]);
}
