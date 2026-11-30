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
  if (typeof fillEmptySlotsWithBots === "function") fillEmptySlotsWithBots();
  resetMap();
  gameState.started = true;
  gameState.players = {};
  gameState.bullets = [];

  Object.values(partyPlayers).forEach(p => {
    const teamSpawns = SPAWNS[p.team];
    const spawn = teamSpawns[p.slot] || teamSpawns.at(0);
    gameState.players[p.id] = {
      id: p.id, name: p.name, team: p.team, isBot: !!p.isBot,
      x: spawn.x, y: spawn.y, angle: p.team === "ATK" ? 0 : Math.PI,
      hp: 100, gadgets: 2, joy: { x: 0, y: 0 }, cooldown: 30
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

  let dx = touch.clientX - (rect.left + rect.width / 2);
  let dy = touch.clientY - (rect.top + rect.height / 2);
  const dist = Math.hypot(dx, dy);
  if (dist > 42) { dx = (dx / dist) * 42; dy = (dy / dist) * 42; }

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
  if (localDrone.active) { localDrone.x = me.x; localDrone.y = me.y; }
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

  ctx.restore();
}

function loop() {
  hostTick();
  draw();
  requestAnimationFrame(loop);
}
loop();
