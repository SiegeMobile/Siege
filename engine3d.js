var gl = null, glCanvas = null, glProg = null, glTex = null, glBuf = null;
var joyVec = { x: 0, z: 0 }, yaw = 0, lastTouchX = null;
var myAmmo = 30, myReserve = 150, abilityReady = true, isADS = false;
var dronePos = { x: 6, z: 6, active: false }, bombSpotted = false;

function build3DMap(mapName) {
  loadMapGrid(mapName);
  const container = document.getElementById("game3d");
  container.innerHTML = "";
  glCanvas = document.createElement("canvas");
  glCanvas.width = window.innerWidth;
  glCanvas.height = window.innerHeight;
  container.appendChild(glCanvas);

  gl = glCanvas.getContext("webgl", { antialias: true });
  glProg = createGLProgram(gl);
  gl.useProgram(glProg);
  glTex = buildSiegeGLTextures(gl);
  glBuf = gl.createBuffer();
  gl.enable(gl.DEPTH_TEST);
}

function setWallTile(r, c, val) {
  if (LEVEL_GRID[r] && LEVEL_GRID[r][c] !== undefined) LEVEL_GRID[r][c] = val;
}

function setADSState(active) {
  isADS = active;
  document.getElementById("scope-overlay").classList.toggle("hidden", !isADS || selectedScopeZoom <= 1.0);
}

function pushQuad(arr, p1, p2, p3, p4, uMax, vMax, light) {
  arr.push(
    p1[0], p1[1], p1[2], 0, vMax, light,
    p2[0], p2[1], p2[2], uMax, vMax, light,
    p3[0], p3[1], p3[2], uMax, 0, light,
    p1[0], p1[1], p1[2], 0, vMax, light,
    p3[0], p3[1], p3[2], uMax, 0, light,
    p4[0], p4[1], p4[2], 0, 0, light
  );
}

function pushBox(arr, x0, y0, z0, x1, y1, z1) {
  pushQuad(arr, [x0,y0,z1], [x1,y0,z1], [x1,y1,z1], [x0,y1,z1], 1, 1, 1.0);
  pushQuad(arr, [x1,y0,z0], [x0,y0,z0], [x0,y1,z0], [x1,y1,z0], 1, 1, 0.9);
  pushQuad(arr, [x0,y0,z0], [x0,y0,z1], [x0,y1,z1], [x0,y1,z0], 1, 1, 0.78);
  pushQuad(arr, [x1,y0,z1], [x1,y0,z0], [x1,y1,z0], [x1,y1,z1], 1, 1, 0.78);
  pushQuad(arr, [x0,y1,z1], [x1,y1,z1], [x1,y1,z0], [x0,y1,z0], 1, 1, 1.1);
}

function drawBatch(verts, tex, tint) {
  if (verts.length === 0) return;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform3fv(gl.getUniformLocation(glProg, "uTint"), tint);
  gl.bindBuffer(gl.ARRAY_BUFFER, glBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW);

  const aPos = gl.getAttribLocation(glProg, "aPos");
  const aUV = gl.getAttribLocation(glProg, "aUV");
  const aLight = gl.getAttribLocation(glProg, "aLight");
  gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(aUV); gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 24, 12);
  gl.enableVertexAttribArray(aLight); gl.vertexAttribPointer(aLight, 1, gl.FLOAT, false, 24, 20);
  gl.drawArrays(gl.TRIANGLES, 0, verts.length / 6);
}

function renderFallback3D(me, allPlayers) {
  if (!gl || !glCanvas) return;
  if (glCanvas.width !== window.innerWidth || glCanvas.height !== window.innerHeight) {
    glCanvas.width = window.innerWidth; glCanvas.height = window.innerHeight;
  }
  gl.viewport(0, 0, glCanvas.width, glCanvas.height);
  gl.clearColor(0.04, 0.06, 0.12, 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  const viewOrigin = dronePos.active ? dronePos : me;
  const eyeY = dronePos.active ? 0.28 : 1.65;

  if (dronePos.active && !bombSpotted) {
    for (let r = 0; r < LEVEL_GRID.length; r++) {
      for (let c = 0; c < LEVEL_GRID[r].length; c++) {
        if (LEVEL_GRID[r][c] === 4 && Math.hypot(c * TILE_3D + 2 - dronePos.x, r * TILE_3D + 2 - dronePos.z) < 10) {
          bombSpotted = true; renown += 50; localStorage.setItem("siege_renown", renown);
        }
      }
    }
  }

  const zoom = (isADS && !dronePos.active) ? (selectedScopeZoom || 1.5) : 1.0;
  const proj = getPerspectiveMat((75 * Math.PI / 180) / zoom, glCanvas.width / glCanvas.height, 0.05, 80);
  const view = getViewMat(viewOrigin.x, eyeY, viewOrigin.z, yaw);
  gl.uniformMatrix4fv(gl.getUniformLocation(glProg, "uProj"), false, proj);
  gl.uniformMatrix4fv(gl.getUniformLocation(glProg, "uView"), false, view);

  const floorV = [], ceilV = [], wallV = [], woodV = [], coverV = [], bombV = [];
  pushQuad(floorV, [0,0,32], [64,0,32], [64,0,0], [0,0,0], 16, 8, 1.0);
  pushQuad(ceilV, [0,3.8,0], [64,3.8,0], [64,3.8,32], [0,3.8,32], 16, 8, 0.5);

  for (let r = 0; r < LEVEL_GRID.length; r++) {
    for (let c = 0; c < LEVEL_GRID[r].length; c++) {
      const t = LEVEL_GRID[r][c], x0 = c * TILE_3D, z0 = r * TILE_3D, x1 = x0 + TILE_3D, z1 = z0 + TILE_3D;
      if (t === 1) pushBox(wallV, x0, 0, z0, x1, 3.8, z1);
      else if (t === 2) pushBox(woodV, x0, 0.55, z0 + 1.5, x1, 3.8, z0 + 2.5); // Real 0.55m bottom gap!
      else if (t === 3) pushBox(coverV, x0 + 0.4, 0, z0 + 0.4, x1 - 0.4, 1.35, z1 - 0.4);
      else if (t === 4) pushBox(bombV, x0 + 1.1, 0, z0 + 1.1, x1 - 1.1, 1.5, z1 - 1.1);
    }
  }

  drawBatch(floorV, glTex.floor, [1, 1, 1]);
  drawBatch(ceilV, glTex.solid, [0.12, 0.16, 0.25]);
  drawBatch(wallV, glTex.wall, [1, 1, 1]);
  drawBatch(woodV, glTex.barricade, [1, 1, 1]);
  drawBatch(coverV, glTex.solid, [0.25, 0.35, 0.48]);
  drawBatch(bombV, glTex.solid, [0.95, 0.75, 0.1]);

  // 3D Enemy & Teammate Operator Models
  allPlayers.forEach(p => {
    if (p.id === myId || p.hp <= 0) return;
    const opV = [];
    pushBox(opV, p.x - 0.32, 0, p.z - 0.22, p.x + 0.32, 1.45, p.z + 0.22);
    pushBox(opV, p.x - 0.2, 1.45, p.z - 0.2, p.x + 0.2, 1.82, p.z + 0.2);
    drawBatch(opV, glTex.solid, p.team === "ATK" ? [0.1, 0.65, 0.95] : [0.95, 0.4, 0.1]);
  });

  // 3D First-Person Gun Model Locked to Camera Space
  if (!dronePos.active) {
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(gl.getUniformLocation(glProg, "uView"), false, new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]));
    const moving = Math.hypot(joyVec.x, joyVec.z) > 0.15;
    if (moving) walkBobPhase += 0.22;
    const gx = (isADS ? 0 : 0.22) + (moving ? Math.cos(walkBobPhase) * 0.01 : 0);
    const gy = (isADS ? -0.14 : -0.21) - (moving ? Math.abs(Math.sin(walkBobPhase)) * 0.01 : 0);
    const gz = -0.32 + recoilOffset * 0.07;
    recoilOffset *= 0.72;

    const gunV = [], railV = [];
    pushBox(gunV, gx - 0.038, gy - 0.05, gz - 0.45, gx + 0.038, gy + 0.05, gz + 0.1);
    pushBox(gunV, gx - 0.025, gy - 0.18, gz - 0.22, gx + 0.025, gy - 0.05, gz - 0.13);
    pushBox(railV, gx - 0.015, gy + 0.01, gz - 0.75, gx + 0.015, gy + 0.035, gz - 0.45);
    if (selectedScopeZoom > 1.0 && activeGunSlot === "primary") {
      pushBox(railV, gx - 0.032, gy + 0.05, gz - 0.25, gx + 0.032, gy + 0.11, gz - 0.12);
    }
    drawBatch(gunV, glTex.solid, [0.14, 0.18, 0.24]);
    drawBatch(railV, glTex.solid, [0.35, 0.42, 0.52]);

    if (muzzleTimer > 0) {
      muzzleTimer--;
      const flashV = [];
      pushBox(flashV, gx - 0.06, gy - 0.03, gz - 0.85, gx + 0.06, gy + 0.07, gz - 0.75);
      drawBatch(flashV, glTex.solid, [1.0, 0.65, 0.15]);
    }
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const joyZone = document.getElementById("joystick-zone");
  const joyStick = document.getElementById("joystick-stick");
  joyZone.addEventListener("touchmove", (e) => {
    e.preventDefault();
    const rect = joyZone.getBoundingClientRect();
    const t = e.touches.item(0);
    if (!t) return;
    let dx = t.clientX - (rect.left + rect.width / 2), dy = t.clientY - (rect.top + rect.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > 40) { dx = (dx / d) * 40; dy = (dy / d) * 40; }
    joyStick.style.transform = `translate(${dx}px, ${dy}px)`;
    joyVec = { x: dx / 40, z: dy / 40 };
  });
  joyZone.addEventListener("touchend", () => { joyStick.style.transform = "translate(0px,0px)"; joyVec = { x: 0, z: 0 }; });

  const lookZone = document.getElementById("look-zone");
  lookZone.addEventListener("touchstart", (e) => { const t = e.changedTouches.item(0); if (t) lastTouchX = t.clientX; });
  lookZone.addEventListener("touchmove", (e) => {
    e.preventDefault();
    const t = e.changedTouches.item(0);
    if (!t || lastTouchX === null) return;
    yaw -= (t.clientX - lastTouchX) * (isADS ? 0.0045 : 0.008);
    lastTouchX = t.clientX;
  });
  lookZone.addEventListener("touchend", () => { lastTouchX = null; });

  const fireBtn = document.getElementById("btn-fire");
  if (fireBtn) {
    fireBtn.addEventListener("touchstart", () => {
      if (myAmmo > 0 && !dronePos.active) { recoilOffset = 1.0; muzzleTimer = 3; }
    });
  }
});
