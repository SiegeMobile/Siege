let fbCanvas = null, fbCtx = null;
let joyVec = { x: 0, z: 0 }, yaw = 0, lastTouchX = null;
let myAmmo = 30, myReserve = 150, abilityReady = true, isADS = false;

function build3DMap(mapName) {
  loadMapGrid(mapName);
  const container = document.getElementById("game3d");
  container.innerHTML = "";
  fbCanvas = document.createElement("canvas");
  fbCanvas.width = window.innerWidth;
  fbCanvas.height = window.innerHeight;
  container.appendChild(fbCanvas);
  fbCtx = fbCanvas.getContext("2d");
}

function removeWallMesh(r, c) {
  if (LEVEL_GRID[r]) LEVEL_GRID[r][c] = 0;
}

function setADSState(active) {
  isADS = active;
  document.getElementById("weapon-model").classList.toggle("ads", isADS);
  document.getElementById("scope-overlay").classList.toggle("hidden", !isADS || selectedScopeZoom <= 1.0);
}

function renderFallback3D(me, allPlayers) {
  if (!fbCtx || !fbCanvas) return;
  if (fbCanvas.width !== window.innerWidth || fbCanvas.height !== window.innerHeight) {
    fbCanvas.width = window.innerWidth;
    fbCanvas.height = window.innerHeight;
  }

  const w = fbCanvas.width, h = fbCanvas.height;
  // Ceiling & Floor
  fbCtx.fillStyle = "#0b1120";
  fbCtx.fillRect(0, 0, w, h / 2);
  fbCtx.fillStyle = "#1e293b";
  fbCtx.fillRect(0, h / 2, w, h / 2);

  const zoom = isADS ? (selectedScopeZoom || 1.5) : 1.0;
  const fov = (Math.PI / 2.4) / zoom;
  const rays = 160, sliceW = w / rays;
  const zBuffer = new Array(rays);

  // 3D Raycast Walls, Breachable Wood Walls, Cover & Bomb Sites
  for (let i = 0; i < rays; i++) {
    const rayAng = yaw + fov / 2 - (i / rays) * fov;
    const dx = -Math.sin(rayAng), dz = -Math.cos(rayAng);
    let dist = 0, hit = 0;

    while (dist < 55) {
      dist += 0.2;
      const c = Math.floor((me.x + dx * dist) / TILE_3D);
      const r = Math.floor((me.z + dz * dist) / TILE_3D);
      if (!LEVEL_GRID[r]) { hit = 1; break; }
      const t = LEVEL_GRID[r][c];
      if (t === 1 || t === 2 || t === 3 || t === 4) { hit = t; break; }
    }

    const perpDist = Math.max(0.35, dist * Math.cos(rayAng - yaw));
    zBuffer[i] = perpDist;

    const fullH = Math.min(h * 1.5, (h * 2.4) / perpDist);
    const drawH = (hit === 3 || hit === 4) ? fullH * 0.45 : fullH;
    const drawY = (hit === 3 || hit === 4) ? (h / 2 + fullH * 0.05) : (h - drawH) / 2;

    if (hit === 1) fbCtx.fillStyle = "#475569";      // Reinforced Concrete Wall
    else if (hit === 2) fbCtx.fillStyle = "#b45309"; // Soft Breachable Wood Wall
    else if (hit === 3) fbCtx.fillStyle = "#334155"; // Tactical Cover Crate
    else if (hit === 4) fbCtx.fillStyle = "#eab308"; // Gold Bomb Objective
    else fbCtx.fillStyle = "#1e293b";

    fbCtx.fillRect(i * sliceW, drawY, sliceW + 1, drawH);
  }

  // Render 3D Teammates & Enemies Sorted by Distance
  const others = allPlayers
    .filter(p => p.id !== myId && p.hp > 0)
    .map(p => ({ p, dist: Math.hypot(p.x - me.x, p.z - me.z) }))
    .sort((a, b) => b.dist - a.dist);

  others.forEach(({ p, dist }) => {
    const vx = p.x - me.x, vz = p.z - me.z;
    const targetAng = Math.atan2(-vx, -vz);
    let diff = targetAng - yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    if (Math.abs(diff) < fov * 0.6) {
      const screenX = (0.5 - diff / fov) * w;
      const rayIdx = Math.floor((screenX / w) * rays);
      if (rayIdx >= 0 && rayIdx < rays && dist < zBuffer[rayIdx]) {
        const spriteH = Math.min(h * 0.85, (h * 1.8) / Math.max(0.5, dist));
        const spriteW = spriteH * 0.48;
        const topY = (h - spriteH) / 2;

        // Body
        fbCtx.fillStyle = p.team === "ATK" ? "#38bdf8" : "#f97316";
        fbCtx.fillRect(screenX - spriteW / 2, topY + spriteH * 0.2, spriteW, spriteH * 0.8);
        // Helmet
        fbCtx.fillStyle = "#0f172a";
        fbCtx.fillRect(screenX - spriteW * 0.3, topY, spriteW * 0.6, spriteH * 0.22);
        // Callsign & HP Tag
        fbCtx.fillStyle = "#ffffff";
        fbCtx.font = "bold 12px sans-serif";
        fbCtx.textAlign = "center";
        fbCtx.fillText(`${p.name} (${p.hp})`, screenX, topY - 6);
      }
    }
  });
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
    const sens = isADS ? 0.0045 : 0.008;
    yaw -= (t.clientX - lastTouchX) * sens;
    lastTouchX = t.clientX;
  });
  lookZone.addEventListener("touchend", () => { lastTouchX = null; });
});
