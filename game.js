const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight - (document.getElementById("hud").offsetHeight || 0);
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

let localDrone = { x: 0, y: 0, active: false };
let joyVector = { x: 0, y: 0 };

function handleHostData(peerId, data, team, slot) {
  if (data.type === "join") {
    partyPlayers[peerId] = { id: peerId, name: data.name, team, slot, isBot: false };
    broadcastLobby();
  } else if (data.type === "input" && gameState.started) {
    const p = gameState.players[peerId];
    if (p && p.hp > 0) {
      p.joy = data.joy;
      if (data.fire) spawnBullet(p);
      if (data.gadget) useGadget(p);
    }
  }
}

document.getElementById("btn-start").addEventListener("click", () => {
  if (!isHost) return;
  if (typeof fillEmptySlotsWithBots === "function") {
    fillEmptySlotsWithBots();
  }
  resetMap();
  gameState.started = true;
  gameState.players = {};
  gameState.bullets = [];

  Object.values(partyPlayers).forEach(p => {
    const teamSpawns = SPAWNS[p.team];
    const spawn = teamSpawns[p.slot] || teamSpawns;
    gameState.players[p.id] = {
      id: p.id,
      name: p.name,
      team: p.team,
      isBot: !!p.isBot,
      x: spawn.x,
      y: spawn.y,
      angle: p.team === "ATK" ? 0 : Math.PI,
      hp: 100,
      gadgets: 2,
      joy: { x: 0, y: 0 },
      cooldown: 30
    };
  });

  Object.values(clientConns).forEach(c => c.send({ type: "start", state: gameState }));
  startMatchClient(gameState);
});

function startMatchClient(initialState) {
  resetMap();
  gameState = initialState;
  const me = gameState.players[myId];
  localDrone = { x: me.x, y: me.y, active: false };

  document.getElementById("lobby").classList.add("hidden");
  document.getElementById("hud").classList.remove("hidden");
  document.getElementById("controls").classList.remove("hidden");
  document.getElementById("btn-gadget").textContent = me.team === "ATK" ? "BREACH" : "REINF";
  resizeCanvas();
  updateHUD();
}

const joyZone = document.getElementById("joystick-zone");
const joyStick = document.getElementById("joystick-stick");

joyZone.addEventListener("touchmove", (e) => {
  e.preventDefault();
  const rect = joyZone.getBoundingClientRect();
  const touch = e.touches.item(0);
  if (!touch) return;

  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = touch.clientX - cx;
  let dy = touch.clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > 42) {
    dx = (dx / dist) * 42;
    dy = (dy / dist) * 42;
  }

  joyStick.style.transform = `translate(${dx}px, ${dy}px)`;
  joyVector = { x: dx / 42, y: dy / 42 };
  sendInput(false, false);
});

joyZone.addEventListener("touchend", () => {
  joyStick.style.transform = "translate(0px, 0px)";
  joyVector = { x: 0, y: 0 };
  sendInput(false, false);
});

document.getElementById("btn-drone").addEventListener("touchstart", (e) => {
  e.preventDefault();
  const me = gameState.players[myId];
  if (!me || me.team !== "ATK") return;
  localDrone.active = !localDrone.active;
  if (localDrone.active) {
    localDrone.x = me.x;
    localDrone.y = me.y;
  }
});

document.getElementById("btn-gadget").addEventListener("touchstart", (e) => {
  e.preventDefault();
  if (!localDrone.active) sendInput(false, true);
});

document.getElementById("btn-fire").addEventListener("touchstart", (e) => {
  e.preventDefault();
  if (!localDrone.active) sendInput(true, false);
});

function sendInput(fire, gadget) {
  if (!gameState.started) return;
  const activeJoy = localDrone.active ? { x: 0, y: 0 } : joyVector;
  if (isHost) {
    const p = gameState.players[myId];
    if (p && p.hp > 0) {
      p.joy = activeJoy;
      if (fire) spawnBullet(p);
      if (gadget) useGadget(p);
    }
  } else if (hostConn) {
    hostConn.send({ type: "input", joy: activeJoy, fire, gadget });
  }
}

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

function hostTick() {
  if (!isHost || !gameState.started) return;

  const allPlayers = Object.values(gameState.players);

  allPlayers.forEach(p => {
    if (p.hp <= 0) return;

    if (p.isBot) {
      if (p.cooldown > 0) p.cooldown--;
      const enemies = allPlayers.filter(e => e.hp > 0 && e.team !== p.team);
      if (enemies.length > 0) {
        let target = enemies.at(0);
        let minDist = Math.hypot(target.x - p.x, target.y - p.y);
        enemies.forEach(e => {
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d < minDist) {
            minDist = d;
            target = e;
          }
        });

        const angleToEnemy = Math.atan2(target.y - p.y, target.x - p.x);
        p.angle = angleToEnemy;

        if (minDist > 160) {
          p.joy = { x: Math.cos(angleToEnemy) * 0.75, y: Math.sin(angleToEnemy) * 0.75 };
        } else {
          p.joy = { x: Math.cos(angleToEnemy + 1.5) * 0.5, y: Math.sin(angleToEnemy + 1.5) * 0.5 };
        }

        if (p.team === "ATK" && p.gadgets > 0) useGadget(p);

        if (minDist < 260 && p.cooldown <= 0) {
          spawnBullet(p);
          p.cooldown = 55;
        }
      }
    }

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

function finishMatch(winnerTeam) {
  gameState.started = false;
  const me = gameState.players[myId];
  const won = me && me.team === winnerTeam;
  myMMR = Math.max(100, myMMR + (won ? 35 : -25));
  localStorage.setItem("siege_lan_mmr", myMMR);
  alert(`${winnerTeam} WINS! ${won ? "+35 MMR" : "-25 MMR"}\nNew Rank: ${getRankLabel(myMMR)}`);
  location.reload();
}

function updateHUD() {
  const me = gameState.players[myId];
  if (!me) return;
  const aATK = Object.values(gameState.players).filter(p => p.team === "ATK" && p.hp > 0).length;
  const aDEF = Object.values(gameState.players).filter(p => p.team === "DEF" && p.hp > 0).length;
  document.getElementById("hud-left").textContent = `${me.team} | HP: ${me.hp}`;
  document.getElementById("hud-center").textContent = `${selectedMode} RANKED`;
  document.getElementById("hud-right").textContent = `GADGET: ${me.gadgets} | ${aATK}v${aDEF}`;
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!gameState.started) return;
  const me = gameState.players[myId];
  if (!me) return;

  if (localDrone.active && Math.hypot(joyVector.x, joyVector.y) > 0.1) {
    const dx = localDrone.x + joyVector.x * 4;
    const dy = localDrone.y + joyVector.y * 4;
    if (canMove(dx, localDrone.y, 8)) localDrone.x = dx;
    if (canMove(localDrone.x, dy, 8)) localDrone.y = dy;
  }

  const cam = localDrone.active ? localDrone : me;
  ctx.save();
  ctx.translate(canvas.width / 2 - cam.x, canvas.height / 2 - cam.y);

  for (let r = 0; r < LEVEL_MAP.length; r++) {
    for (let c = 0; c < LEVEL_MAP[r].length; c++) {
      const tile = LEVEL_MAP[r][c];
      ctx.fillStyle = tile === 1 ? "#475569" : tile === 2 ? "#b45309" : tile === 3 ? "#eab308" : "#161b22";
      ctx.fillRect(c * TILE_SIZE, r * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      ctx.strokeStyle = "#0d1117";
      ctx.strokeRect(c * TILE_SIZE, r * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    }
  }
  Object.values(gameState.players).forEach(p => {
    if (p.hp <= 0) return;
    if (p.team !== me.team && Math.hypot(cam.x - p.x, cam.y - p.y) > 250) return;
 ctx.fillStyle = p.team === "ATK" ? "#38bdf8" : "#f97316";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(p.angle) * 22, p.y + Math.sin(p.angle) * 22);
    ctx.stroke();
ctx.fillStyle = "#fff";
ctx.font = "bold 11px sans-serif";
ctx.textAlign = "center";
ctx.fillText(p.name, p.x, p.y - 20);
});
if (localDrone.active) {
ctx.fillStyle = "#a3e635";
ctx.beginPath();
ctx.arc(localDrone.x, localDrone.y, 8, 0, Math.PI * 2);
ctx.fill();
}
ctx.fillStyle = "#fde047";
gameState.bullets.forEach(b => {
ctx.beginPath();
ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
ctx.fill();
});
