var fbCanvas = null, fbCtx = null;
var joyVec = { x: 0, z: 0 }, yaw = 0, lastTouchX = null;
var myAmmo = 30, myReserve = 150, abilityReady = true, isADS = false;
var dronePos = { x: 6, z: 6, active: false };
var bombSpotted = false;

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

function setWallTile(r, c, val) {
  if (LEVEL_GRID[r] && LEVEL_GRID[r][c] !== undefined) {
    LEVEL_GRID[r][c] = val;
  }
}

function setADSState(active) {
  isADS = active;
  document.getElementById("scope-overlay").classList.toggle("hidden", !isADS || selectedScopeZoom <= 1.0);
}

function renderFallback3D(me, allPlayers) {
  if (!fbCtx || !fbCanvas) return;
  if (fbCanvas.width !== window.innerWidth || fbCanvas.height !== window.innerHeight) {
    fbCanvas.width = window.innerWidth;
    fbCanvas.height = window.innerHeight;
  }

  const w = fbCanvas.width, h = fbCanvas.height;
  const viewOrigin = dronePos.active ? dronePos : me;
  const eyeH = dronePos.active ? 0.35 : 0.5;

  // Shaded Ceiling & Floor
  const ceilGrad = fbCtx.createLinearGradient(0, 0, 0, h * eyeH);
  ceilGrad.addColorStop(0, "#020617");
  ceilGrad.addColorStop(1, "#1e293b");
  fbCtx.fillStyle = ceilGrad;
  fbCtx.fillRect(0, 0, w, h * eyeH);

  const floorGrad = fbCtx.createLinearGradient(0, h * eyeH, 0, h);
  floorGrad.addColorStop(0, "#0f172a");
  floorGrad.addColorStop(1, "#334155");
  fbCtx.fillStyle = floorGrad;
  fbCtx.fillRect(0, h * eyeH, w, h * (1 - eyeH));

  const zoom = (isADS && !dronePos.active) ? (selectedScopeZoom || 1.5) : 1.0;
  const fov = (Math.PI / 2.4) / zoom;
  const rays = 240, sliceW = w / rays;
  const zBuffer = new Array(rays);

  for (let i = 0; i < rays; i++) {
    const rayAng = yaw + fov / 2 - (i / rays) * fov;
    const dx = -Math.sin(rayAng), dz = -Math.cos(rayAng);
    let dist = 0, hit = 0, hitX = 0, hitZ = 0;

    while (dist < 55) {
      dist += 0.14;
      hitX = viewOrigin.x + dx * dist;
      hitZ = viewOrigin.z + dz * dist;
      const c = Math.floor(hitX / TILE_3D);
      const r = Math.floor(hitZ / TILE_3D);
      if (!LEVEL_GRID[r]) { hit = 1; break; }
      const t = LEVEL_GRID[r][c];
      if (t === 1 || t === 2 || t === 3 || t === 4) {
        hit = t;
        // Drone spots the Bomb Objective!
        if (t === 4 && dronePos.active && !bombSpotted && dist < 18) {
          bombSpotted = true;
          renown += 50;
          localStorage.setItem("siege_renown", renown);
        }
        break;
      }
    }

    const perpDist = Math.max(0.35, dist * Math.cos(rayAng - yaw));
    zBuffer[i] = perpDist;

    const uX = (hitX % TILE_3D) / TILE_3D;
    const uZ = (hitZ % TILE_3D) / TILE_3D;
    const isNS = Math.min(uX, 1 - uX) < Math.min(uZ, 1 - uZ);
    const wallU = isNS ? uZ : uX;
    const sideShade = isNS ? 0.82 : 1.0;
    const distShade = Math.max(0.22, 1 - perpDist / 48);

    const fullH = Math.min(h * 1.5, (h * 2.4) / perpDist);
    const drawH = (hit === 3 || hit === 4) ? fullH * 0.45 : fullH;
    const drawY = (hit === 3 || hit === 4) ? (h * eyeH + fullH * 0.05) : (h * eyeH - drawH / 2);

    drawTexturedSlice(fbCtx, i * sliceW, drawY, sliceW, drawH, hit, wallU, sideShade, distShade);
  }

  // Render 3D Operators
  const others = allPlayers
    .filter(p => p.id !== myId && p.hp > 0)
    .map(p => ({ p, dist: Math.hypot(p.x - viewOrigin.x, p.z - viewOrigin.z) }))
    .sort((a, b) => b.dist - a.dist);

  others.forEach(({ p, dist }) => {
    const vx = p.x - viewOrigin.x, vz = p.z - viewOrigin.z;
    const targetAng = Math.atan2(-vx, -vz);
    let diff = targetAng - yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    if (Math.abs(diff) < fov * 0.6) {
      const screenX = (0.5 - diff / fov) * w;
      const rayIdx = Math.floor((screenX / w) * rays);
      if (rayIdx >= 0 && rayIdx < rays && dist < zBuffer[rayIdx]) {
        const spriteH = Math.min(h * 0.85, (h * 1.8) / Math.max(0.5, dist));
        const spriteW = spriteH * 0.46;
        const topY = (h * eyeH - spriteH / 2);

        fbCtx.fillStyle = "#1e293b";
        fbCtx.fillRect(screenX - spriteW * 0.35, topY + spriteH * 0.55, spriteW * 0.3, spriteH * 0.45);
        fbCtx.fillRect(screenX + spriteW * 0.05, topY + spriteH * 0.55, spriteW * 0.3, spriteH * 0.45);

        fbCtx.fillStyle = p.team === "ATK" ? "#0284c7" : "#ea580c";
        fbCtx.fillRect(screenX - spriteW / 2, topY + spriteH * 0.22, spriteW, spriteH * 0.38);

        fbCtx.fillStyle = "#0f172a";
        fbCtx.fillRect(screenX - spriteW * 0.28, topY, spriteW * 0.56, spriteH * 0.22);
        fbCtx.fillStyle = "#38bdf8";
        fbCtx.fillRect(screenX - spriteW * 0.2, topY + spriteH * 0.07, spriteW * 0.4, spriteH * 0.06);

        fbCtx.fillStyle = "#000";
        fbCtx.fillRect(screenX - 26, topY - 14, 52, 6);
        fbCtx.fillStyle = p.hp > 40 ? "#4ade80" : "#ef4444";
        fbCtx.fillRect(screenX - 25, topY - 13, (p.hp / 100) * 50, 4);

        fbCtx.fillStyle = "#ffffff";
        fbCtx.font = "bold 11px sans-serif";
        fbCtx.textAlign = "center";
        fbCtx.fillText(p.name, screenX, topY - 18);
      }
    }
  });

  drawFirstPersonGun(fbCtx, w, h, dronePos.active);
  drawMinimap(fbCtx, viewOrigin, allPlayers, bombSpotted);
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
      if (myAmmo > 0 && !dronePos.active) {
        recoilOffset = 1.0;
        muzzleTimer = 3;
        spawnShellCasing(window.innerWidth * (isADS ? 0.5 : 0.67), window.innerHeight);
      }
    });
  }
});
