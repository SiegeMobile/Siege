var recoilOffset = 0, muzzleTimer = 0, walkBobPhase = 0, shellParticles = [];

function drawTexturedSlice(ctx, x, y, w, h, hit, wallU, sideShade, shade) {
  let r = 80, g = 90, b = 105;
  if (hit === 1) { r = 100; g = 112; b = 128; }       // Reinforced Concrete
  else if (hit === 2) { r = 185; g = 110; b = 45; }   // Wooden Barricade
  else if (hit === 3) { r = 60; g = 75; b = 92; }     // Tactical Steel Crate
  else if (hit === 4) { r = 235; g = 180; b = 20; }   // Gold Bomb Objective

  const mult = shade * sideShade;
  ctx.fillStyle = `rgb(${Math.floor(r * mult)},${Math.floor(g * mult)},${Math.floor(b * mult)})`;
  ctx.fillRect(x, y, w + 1, h);

  if (hit === 2) {
    // Wooden horizontal barricade slats + yellow X-tape
    const slat = Math.floor(wallU * 10);
    if (slat % 2 === 0) {
      ctx.fillStyle = `rgba(0,0,0,${0.22 * shade})`;
      ctx.fillRect(x, y, w + 1, h);
    }
    const diag = Math.abs(wallU - 0.5);
    ctx.fillStyle = `rgba(250, 204, 21, ${0.85 * shade})`;
    ctx.fillRect(x, y + h * (0.12 + diag * 1.5), w + 1, h * 0.08);
    ctx.fillRect(x, y + h * (0.88 - diag * 1.5), w + 1, h * 0.08);
  } else if (hit === 1) {
    // Concrete panel vertical joints & dark baseboard
    if (wallU < 0.03 || wallU > 0.97) {
      ctx.fillStyle = `rgba(0,0,0,${0.4 * shade})`;
      ctx.fillRect(x, y, w + 1, h);
    }
    ctx.fillStyle = `rgba(15,23,42,${0.55 * shade})`;
    ctx.fillRect(x, y, w + 1, h * 0.06);
    ctx.fillRect(x, y + h * 0.92, w + 1, h * 0.08);
  } else if (hit === 4) {
    // Glowing bomb canisters & hazard stripes
    if (Math.floor(wallU * 12) % 2 === 0) {
      ctx.fillStyle = `rgba(15,23,42,${0.7 * shade})`;
      ctx.fillRect(x, y + h * 0.3, w + 1, h * 0.35);
    }
    ctx.fillStyle = `rgba(239,68,68,${0.85 * shade})`;
    ctx.fillRect(x, y + h * 0.15, w + 1, h * 0.08);
  }
}

function spawnShellCasing(cx, baseY) {
  shellParticles.push({ x: cx + 24, y: baseY - 120, vx: 3 + Math.random() * 2, vy: -5 - Math.random() * 3, life: 22 });
}

function drawFirstPersonGun(ctx, w, h, isDrone) {
  if (isDrone) {
    // Recon Drone Camera Visor Overlay
    ctx.strokeStyle = "rgba(56, 189, 248, 0.65)";
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 54, w - 48, h - 140);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 12px monospace";
    ctx.fillText("TWITCH/RECON DRONE FEED // SCANNING FOR BIOHAZARD BOMB", 36, 74);
    return;
  }

  const moving = Math.hypot(joyVec.x, joyVec.z) > 0.15;
  if (moving) walkBobPhase += 0.22;
  const bobX = moving ? Math.cos(walkBobPhase) * (isADS ? 2 : 7) : 0;
  const bobY = moving ? Math.abs(Math.sin(walkBobPhase)) * (isADS ? 2 : 8) : 0;

  const kick = recoilOffset * 22;
  recoilOffset *= 0.72;
  const cx = (isADS ? w * 0.5 : w * 0.67) + bobX;
  const baseY = h + kick + bobY - (isADS ? 18 : 0);

  // Dynamic Muzzle Flash
  if (muzzleTimer > 0) {
    muzzleTimer--;
    const flashY = isADS ? h * 0.5 : h * 0.6;
    const grad = ctx.createRadialGradient(cx, flashY, 4, cx, flashY, 85);
    grad.addColorStop(0, "rgba(255, 255, 220, 0.98)");
    grad.addColorStop(0.35, "rgba(251, 146, 60, 0.75)");
    grad.addColorStop(1, "rgba(234, 88, 12, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(cx, flashY, 85, 0, Math.PI * 2); ctx.fill();
  }

  // Ejecting Brass Shell Casings
  for (let i = shellParticles.length - 1; i >= 0; i--) {
    const s = shellParticles[i];
    s.x += s.vx; s.y += s.vy; s.vy += 0.45; s.life--;
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(s.x, s.y, 7, 3);
    if (s.life <= 0) shellParticles.splice(i, 1);
  }

  const isPistol = activeGunSlot === "secondary";

  // Tactical Gloves & Forearm
  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.moveTo(cx - 85, h); ctx.lineTo(cx - 42, baseY - 85); ctx.lineTo(cx - 22, baseY - 80); ctx.lineTo(cx - 45, h);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 95, h); ctx.lineTo(cx + 45, baseY - 70); ctx.lineTo(cx + 22, baseY - 65); ctx.lineTo(cx + 55, h);
  ctx.fill();

  // Suppressor / Muzzle Brake
  ctx.fillStyle = "#090d16";
  ctx.fillRect(cx - (isPistol ? 7 : 10), baseY - (isPistol ? 145 : 215), isPistol ? 14 : 20, 35);

  // Shrouded Barrel & Ventilated Handguard
  const bodyW = isPistol ? 32 : 54;
  const bodyH = isPistol ? 115 : 185;
  const bodyGrad = ctx.createLinearGradient(cx - bodyW / 2, 0, cx + bodyW / 2, 0);
  bodyGrad.addColorStop(0, "#0f172a");
  bodyGrad.addColorStop(0.5, "#334155");
  bodyGrad.addColorStop(1, "#020617");
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(cx - bodyW / 2, baseY - bodyH, bodyW, bodyH);

  // Angled Side Magazine (Rifle)
  if (!isPistol) {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(cx + bodyW / 2 - 4, baseY - 95, 18, 52);
  }

  // Picatinny Top Rail & Cooling Vents
  ctx.fillStyle = "#475569";
  ctx.fillRect(cx - bodyW * 0.28, baseY - bodyH - 12, bodyW * 0.56, 16);
  ctx.fillStyle = "#94a3b8";
  for (let i = 0; i < 7; i++) {
    ctx.fillRect(cx - bodyW * 0.22, baseY - bodyH + 8 + i * 18, bodyW * 0.44, 4);
  }

  // Optic Housing (Holographic / ACOG) with Glowing Reticle
  if (selectedScopeZoom > 1.0 && !isPistol) {
    const optW = isADS ? 76 : 48, optH = isADS ? 54 : 30;
    const optY = baseY - bodyH - optH + 4;
    ctx.fillStyle = "rgba(2, 6, 23, 0.88)";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.5;
    ctx.fillRect(cx - optW / 2, optY, optW, optH);
    ctx.strokeRect(cx - optW / 2, optY, optW, optH);

    // Glowing Red/Green Reticle inside Optic
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, optY + optH / 2, isADS ? 12 : 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(cx - 2, optY + optH / 2 - 2, 4, 4);
  }
}

function drawMinimap(ctx, me, allPlayers, bombFound) {
  const size = 96, pad = 12, top = 46;
  ctx.fillStyle = "rgba(9, 13, 22, 0.85)";
  ctx.fillRect(pad, top, size, size);
  ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 1.5;
  ctx.strokeRect(pad, top, size, size);

  const cellW = size / 16, cellH = size / 8;
  for (let r = 0; r < LEVEL_GRID.length; r++) {
    for (let c = 0; c < LEVEL_GRID[r].length; c++) {
      const t = LEVEL_GRID[r][c];
      if (t === 0) continue;
      if (t === 4 && !bombFound && me.team === "ATK") continue; // Hide bomb on ATK radar until spotted!
      ctx.fillStyle = t === 1 ? "#64748b" : t === 2 ? "#d97706" : t === 4 ? "#eab308" : "#334155";
      ctx.fillRect(pad + c * cellW, top + r * cellH, cellW, cellH);
    }
  }

  const px = pad + (me.x / (16 * TILE_3D)) * size;
  const pz = top + (me.z / (8 * TILE_3D)) * size;
  ctx.fillStyle = "#4ade80";
  ctx.beginPath(); ctx.arc(px, pz, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#4ade80";
  ctx.beginPath(); ctx.moveTo(px, pz); ctx.lineTo(px - Math.sin(yaw) * 10, pz - Math.cos(yaw) * 10); ctx.stroke();

  allPlayers.forEach(p => {
    if (p.id === myId || p.hp <= 0 || p.team !== me.team) return;
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(pad + (p.x / (16 * TILE_3D)) * size, top + (p.z / (8 * TILE_3D)) * size, 3, 0, Math.PI * 2);
    ctx.fill();
  });
}
