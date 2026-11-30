function canMove(x, y, r = 14) {
  const pts = [
    { x: x - r, y: y - r },
    { x: x + r, y: y - r },
    { x: x - r, y: y + r },
    { x: x + r, y: y + r }
  ];
  for (const pt of pts) {
    const col = Math.floor(pt.x / TILE_SIZE);
    const row = Math.floor(pt.y / TILE_SIZE);
    if (!LEVEL_MAP[row] || isSolid(LEVEL_MAP[row][col])) return false;
  }
  return true;
}

function spawnBullet(p) {
  gameState.bullets.push({
    x: p.x + Math.cos(p.angle) * 18,
    y: p.y + Math.sin(p.angle) * 18,
    vx: Math.cos(p.angle) * 8.5,
    vy: Math.sin(p.angle) * 8.5,
    team: p.team
  });
}

function useGadget(p) {
  if (p.gadgets <= 0) return;
  const c = Math.floor((p.x + Math.cos(p.angle) * 38) / TILE_SIZE);
  const r = Math.floor((p.y + Math.sin(p.angle) * 38) / TILE_SIZE);
  if (!LEVEL_MAP[r] || LEVEL_MAP[r][c] !== 2) return;

  const newVal = p.team === "ATK" ? 0 : 1;
  LEVEL_MAP[r][c] = newVal;
  p.gadgets--;
  Object.values(clientConns).forEach(conn => conn.send({ type: "tile", r, c, val: newVal }));
}

function runBotAI(p, allPlayers) {
  if (p.cooldown > 0) p.cooldown--;
  const enemies = allPlayers.filter(e => e.hp > 0 && e.team !== p.team);
  if (enemies.length === 0) return;

  let target = enemies.at(0);
  let minDist = Math.hypot(target.x - p.x, target.y - p.y);
  enemies.forEach(e => {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < minDist) {
      minDist = d;
      target = e;
    }
  });

  const angle = Math.atan2(target.y - p.y, target.x - p.x);
  p.angle = angle;
  p.joy = minDist > 160
    ? { x: Math.cos(angle) * 0.75, y: Math.sin(angle) * 0.75 }
    : { x: Math.cos(angle + 1.5) * 0.5, y: Math.sin(angle + 1.5) * 0.5 };

  if (p.team === "ATK" && p.gadgets > 0) useGadget(p);
  if (minDist < 260 && p.cooldown <= 0) {
    spawnBullet(p);
    p.cooldown = 55;
  }
}

function hostTick() {
  if (!isHost || !gameState.started) return;
  const allPlayers = Object.values(gameState.players);

  allPlayers.forEach(p => {
    if (p.hp <= 0) return;
    if (p.isBot) runBotAI(p, allPlayers);

    if (Math.hypot(p.joy.x, p.joy.y) > 0.1) {
      const nx = p.x + p.joy.x * 2.8;
      const ny = p.y + p.joy.y * 2.8;
      if (canMove(nx, p.y)) p.x = nx;
      if (canMove(p.x, ny)) p.y = ny;
      if (!p.isBot) p.angle = Math.atan2(p.joy.y, p.joy.x);
    }
  });

  for (let i = gameState.bullets.length - 1; i >= 0; i--) {
    const b = gameState.bullets[i];
    b.x += b.vx;
    b.y += b.vy;
    const c = Math.floor(b.x / TILE_SIZE);
    const r = Math.floor(b.y / TILE_SIZE);

    if (!LEVEL_MAP[r] || isSolid(LEVEL_MAP[r][c])) {
      gameState.bullets.splice(i, 1);
      continue;
    }
    for (const p of allPlayers) {
      if (p.hp > 0 && p.team !== b.team && Math.hypot(b.x - p.x, b.y - p.y) < 15) {
        p.hp = Math.max(0, p.hp - 34);
        gameState.bullets.splice(i, 1);
        break;
      }
    }
  }

  const aliveATK = allPlayers.filter(p => p.team === "ATK" && p.hp > 0).length;
  const aliveDEF = allPlayers.filter(p => p.team === "DEF" && p.hp > 0).length;

  if (aliveATK === 0 || aliveDEF === 0) {
    const winner = aliveATK > 0 ? "ATK" : "DEF";
    gameState.started = false;
    Object.values(clientConns).forEach(c => c.send({ type: "gameover", winner }));
    return finishMatch(winner);
  }

  Object.values(clientConns).forEach(c => c.send({ type: "state", state: gameState }));
  updateHUD();
}
