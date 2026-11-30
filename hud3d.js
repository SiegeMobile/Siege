let recoilOffset = 0, muzzleTimer = 0;

function drawTexturedSlice(ctx, x, y, w, h, hit, wallU, sideShade, shade) {
  let r = 80, g = 90, b = 105;
  if (hit === 1) { r = 105; g = 115; b = 130; }
  else if (hit === 2) { r = 175; g = 105; b = 45; }
  else if (hit === 3) { r = 65; g = 80; b = 95; }
  else if (hit === 4) { r = 225; g = 175; b = 25; }

  const mult = shade * sideShade;
  ctx.fillStyle = `rgb(${Math.floor(r * mult)},${Math.floor(g * mult)},${Math.floor(b * mult)})`;
  ctx.fillRect(x, y, w + 1, h);

  if (hit === 2) {
    if (Math.floor(wallU * 8) % 2 === 0) {
      ctx.fillStyle = `rgba(0,0,0,${0.18 * shade})`;
      ctx.fillRect(x, y, w + 1, h);
    }
    const diag1 = Math.abs(wallU - 0.5);
    ctx.fillStyle = `rgba(250, 204, 21, ${0.75 * shade})`;
    ctx.fillRect(x, y + h * (0.15 + diag1 * 1.4), w + 1, h * 0.08);
    ctx.fillRect(x, y + h * (0.85 - diag1 * 1.4), w + 1, h * 0.08);
  } else if (hit === 1) {
    if (wallU < 0.04 || wallU > 0.96) {
      ctx.fillStyle = `rgba(0,0,0,${0.35 * shade})`;
      ctx.fillRect(x, y, w + 1, h);
    }
    ctx.fillStyle = `rgba(15,23,42,${0.4 * shade})`;
    ctx.fillRect(x, y, w + 1, h * 0.05);
    ctx.fillRect(x, y + h * 0.95, w + 1, h * 0.05);
  } else if (hit === 4) {
    if (Math.floor(wallU * 10) % 2 === 0) {
      ctx.fillStyle = `rgba(15,23,42,${0.65 * shade})`;
      ctx.fillRect(x, y + h * 0.35, w + 1, h * 0.3);
    }
  }
}

function drawFirstPersonGun(ctx, w, h) {
  const kick = recoilOffset * 18;
  recoilOffset *= 0.72;
  const cx = isADS ? w * 0.5 : w * 0.68;
  const baseY = h + kick - (isADS ? 15 : 0);

  if (muzzleTimer > 0) {
    muzzleTimer--;
    const flashY = isADS ? h * 0.52 : h * 0.62;
    const grad = ctx.createRadialGradient(cx, flashY, 4, cx, flashY, 65);
    grad.addColorStop(0, "rgba(255, 250, 200, 0.95)");
    grad.addColorStop(0.5, "rgba(251, 146, 60, 0.6)");
    grad.addColorStop(1, "rgba(251, 146, 60, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(cx, flashY, 65, 0, Math.PI * 2); ctx.fill();
  }

  ctx.fillStyle = "#1e293b";
  ctx.fillRect(cx - 58, baseY - 75, 26, 75);
  ctx.fillRect(cx + 32, baseY - 65, 28, 65);

  const isPistol = activeGunSlot === "secondary";
  const bodyW = isPistol ? 34 : 52, bodyH = isPistol ? 110 : 165;
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(cx - bodyW / 2, baseY - bodyH, bodyW, bodyH);

  ctx.fillStyle = "#475569";
  ctx.fillRect(cx - bodyW * 0.3, baseY - bodyH - 18, bodyW * 0.6, 22);
  ctx.fillStyle = "#94a3b8";
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(cx - bodyW * 0.25, baseY - bodyH - 14 + i * 16, bodyW * 0.5, 4);
  }

  if (selectedScopeZoom > 1.0 && !isPistol) {
    ctx.fillStyle = "#020617"; ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2;
    ctx.fillRect(cx - 22, baseY - bodyH - 36, 44, 24);
    ctx.strokeRect(cx - 22, baseY - bodyH - 36, 44, 24);
  }
}

function drawMinimap(ctx, me, allPlayers) {
  const size = 96, pad = 12, top = 46;
  ctx.fillStyle = "rgba(9, 13, 22, 0.8)";
  ctx.fillRect(pad, top, size, size);
  ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 1.5;
  ctx.strokeRect(pad, top, size, size);

  const cellW = size / 16, cellH = size / 8;
  for (let r = 0; r < LEVEL_GRID.length; r++) {
    for (let c = 0; c < LEVEL_GRID[r].length; c++) {
      const t = LEVEL_GRID[r][c];
      if (t === 0) continue;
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
