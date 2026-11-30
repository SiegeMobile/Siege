var recoilOffset = 0, muzzleTimer = 0, walkBobPhase = 0, shellParticles = [];
var TEX_CACHE = {};

function initSiegeTextures() {
  if (TEX_CACHE.ready) return;
  const makeTex = (drawFn) => {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    drawFn(c.getContext("2d"));
    return c;
  };

  // 1: Reinforced Concrete Wall with Steel Rivets & Seams
  TEX_CACHE[1] = makeTex(ctx => {
    ctx.fillStyle = "#526075"; ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = "#3e4a5c"; ctx.fillRect(0, 0, 64, 6); ctx.fillRect(0, 56, 64, 8);
    ctx.fillStyle = "#64748b"; ctx.fillRect(2, 8, 28, 46); ctx.fillRect(34, 8, 28, 46);
    ctx.fillStyle = "#94a3b8";
    [12, 50].forEach(y => [6, 26, 38, 58].forEach(x => ctx.fillRect(x, y, 2, 2)));
  });

  // 2: Wooden Door Barricade with Yellow Siege X-Tape (Bottom 14px left open for Drone Gap!)
  TEX_CACHE[2] = makeTex(ctx => {
    ctx.clearRect(0, 0, 64, 64);
    for (let y = 0; y < 50; y += 10) {
      ctx.fillStyle = (y / 10) % 2 === 0 ? "#b45309" : "#92400e";
      ctx.fillRect(0, y, 64, 9);
      ctx.fillStyle = "#451a03"; ctx.fillRect(0, y + 9, 64, 1);
    }
    ctx.strokeStyle = "#facc15"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(4, 4); ctx.lineTo(60, 46); ctx.moveTo(60, 4); ctx.lineTo(4, 46); ctx.stroke();
  });

  // 3: Tactical Military Cover Crate
  TEX_CACHE[3] = makeTex(ctx => {
    ctx.fillStyle = "#293548"; ctx.fillRect(0, 28, 64, 36);
    ctx.strokeStyle = "#475569"; ctx.lineWidth = 3; ctx.strokeRect(2, 30, 60, 32);
    ctx.fillStyle = "#38bdf8"; ctx.fillRect(8, 36, 16, 4);
  });

  // 4: Glowing Biohazard Bomb Objective
  TEX_CACHE[4] = makeTex(ctx => {
    ctx.fillStyle = "#1e293b"; ctx.fillRect(8, 22, 48, 42);
    ctx.fillStyle = "#eab308"; ctx.fillRect(14, 26, 36, 34);
    ctx.fillStyle = "#090d16";
    for (let i = 14; i < 46; i += 8) ctx.fillRect(i, 42, 4, 14);
    ctx.fillStyle = "#ef4444"; ctx.fillRect(24, 16, 16, 6);
  });

  TEX_CACHE.ready = true;
}

function spawnShellCasing(cx, baseY) {
  shellParticles.push({ x: cx + 26, y: baseY - 125, vx: 3.5 + Math.random() * 2, vy: -5.5 - Math.random() * 2.5, life: 20 });
}

function drawFirstPersonGun(ctx, w, h, isDrone) {
  if (isDrone) {
    ctx.strokeStyle = "rgba(56, 189, 248, 0.7)"; ctx.lineWidth = 2;
    ctx.strokeRect(20, 50, w - 40, h - 135);
    ctx.fillStyle = "#38bdf8"; ctx.font = "bold 12px monospace";
    ctx.fillText("RECON DRONE // DRIVE UNDER WOODEN DOOR BARRICADES TO SPOT BOMB", 32, 70);
    return;
  }

  const moving = Math.hypot(joyVec.x, joyVec.z) > 0.15;
  if (moving) walkBobPhase += 0.24;
  const bobX = moving ? Math.cos(walkBobPhase) * (isADS ? 1.5 : 6) : 0;
  const bobY = moving ? Math.abs(Math.sin(walkBobPhase)) * (isADS ? 1.5 : 7) : 0;

  const kick = recoilOffset * 20;
  recoilOffset *= 0.7;
  const cx = (isADS ? w * 0.5 : w * 0.67) + bobX;
  const baseY = h + kick + bobY - (isADS ? 16 : 0);

  if (muzzleTimer > 0) {
    muzzleTimer--;
    const flashY = isADS ? h * 0.5 : h * 0.58;
    const grad = ctx.createRadialGradient(cx, flashY, 4, cx, flashY, 85);
    grad.addColorStop(0, "rgba(255, 255, 230, 0.98)");
    grad.addColorStop(0.4, "rgba(251, 146, 60, 0.75)");
    grad.addColorStop(1, "rgba(234, 88, 12, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(cx, flashY, 85, 0, Math.PI * 2); ctx.fill();
  }

  for (let i = shellParticles.length - 1; i >= 0; i--) {
    const s = shellParticles[i];
    s.x += s.vx; s.y += s.vy; s.vy += 0.45; s.life--;
    ctx.fillStyle = "#fbbf24"; ctx.fillRect(s.x, s.y, 7, 3);
    if (s.life <= 0) shellParticles.splice(i, 1);
  }

  const isPistol = activeGunSlot === "secondary";

  // Tactical Gloves
  ctx.fillStyle = "#1e293b";
  ctx.beginPath(); ctx.moveTo(cx - 88, h); ctx.lineTo(cx - 42, baseY - 88); ctx.lineTo(cx - 22, baseY - 82); ctx.lineTo(cx - 46, h); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx + 96, h); ctx.lineTo(cx + 46, baseY - 72); ctx.lineTo(cx + 22, baseY - 66); ctx.lineTo(cx + 56, h); ctx.fill();

  // Muzzle Brake
  ctx.fillStyle = "#090d16";
  ctx.fillRect(cx - (isPistol ? 7 : 10), baseY - (isPistol ? 150 : 220), isPistol ? 14 : 20, 36);

  // Shaded Gun Receiver
  const bodyW = isPistol ? 34 : 56, bodyH = isPistol ? 118 : 190;
  const gGrad = ctx.createLinearGradient(cx - bodyW / 2, 0, cx + bodyW / 2, 0);
  gGrad.addColorStop(0, "#090d16"); gGrad.addColorStop(0.5, "#334155"); gGrad.addColorStop(1, "#020617");
  ctx.fillStyle = gGrad;
  ctx.fillRect(cx - bodyW / 2, baseY - bodyH, bodyW, bodyH);

  if (!isPistol) {
    ctx.fillStyle = "#1e293b"; ctx.fillRect(cx + bodyW / 2 - 4, baseY - 98, 20, 56);
  }

  // Picatinny Top Rail
  ctx.fillStyle = "#475569"; ctx.fillRect(cx - bodyW * 0.28, baseY - bodyH - 12, bodyW * 0.56, 16);
  ctx.fillStyle = "#94a3b8";
  for (let i = 0; i < 7; i++) ctx.fillRect(cx - bodyW * 0.22, baseY - bodyH + 8 + i * 18, bodyW * 0.44, 4);

  // Optic Housing + Laser Reticle
  if (selectedScopeZoom > 1.0 && !isPistol) {
    const optW = isADS ? 80 : 50, optH = isADS ? 56 : 32, optY = baseY - bodyH - optH + 4;
    ctx.fillStyle = "rgba(2, 6, 23, 0.85)"; ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.5;
    ctx.fillRect(cx - optW / 2, optY, optW, optH); ctx.strokeRect(cx - optW / 2, optY, optW, optH);
    ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, optY + optH / 2, isADS ? 13 : 6, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#ef4444"; ctx.fillRect(cx - 2, optY + optH / 2 - 2, 4, 4);
  }
}

function drawMinimap(ctx, me, allPlayers, bombFound) {
  const size = 96, pad = 12, top = 46;
  ctx.fillStyle = "rgba(9, 13, 22, 0.85)"; ctx.fillRect(pad, top, size, size);
  ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 1.5; ctx.strokeRect(pad, top, size, size);

  const cellW = size / 16, cellH = size / 8;
  for (let r = 0; r < LEVEL_GRID.length; r++) {
    for (let c = 0; c < LEVEL_GRID[r].length; c++) {
      const t = LEVEL_GRID[r][c];
      if (t === 0 || (t === 4 && !bombFound && me.team === "ATK")) continue;
      ctx.fillStyle = t === 1 ? "#64748b" : t === 2 ? "#d97706" : t === 4 ? "#eab308" : "#334155";
      ctx.fillRect(pad + c * cellW, top + r * cellH, cellW, cellH);
    }
  }

  const px = pad + (me.x / (16 * TILE_3D)) * size, pz = top + (me.z / (8 * TILE_3D)) * size;
  ctx.fillStyle = "#4ade80"; ctx.beginPath(); ctx.arc(px, pz, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#4ade80"; ctx.beginPath(); ctx.moveTo(px, pz); ctx.lineTo(px - Math.sin(yaw) * 10, pz - Math.cos(yaw) * 10); ctx.stroke();
}
