const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight - document.getElementById("hud").offsetHeight;
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

// Game State
const player = { x: 96, y: 120, radius: 14, speed: 2.6, angle: 0, hp: 100, charges: 2 };
const drone = { x: 96, y: 150, radius: 8, speed: 3.8, active: true };
const enemies = [
  { x: 540, y: 120, radius: 14, hp: 100, angle: Math.PI, cooldown: 0 },
  { x: 460, y: 270, radius: 14, hp: 100, angle: Math.PI, cooldown: 0 }
];
const bullets = [];
let gameOver = false;

// Touch Joystick Input
const joyZone = document.getElementById("joystick-zone");
const joyStick = document.getElementById("joystick-stick");
let joyVector = { x: 0, y: 0 };

joyZone.addEventListener("touchmove", (e) => {
  e.preventDefault();
  const rect = joyZone.getBoundingClientRect();
  const touch = e.touches[0];
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const maxDist = 40;

  let dx = touch.clientX - centerX;
  let dy = touch.clientY - centerY;
  const dist = Math.hypot(dx, dy);

  if (dist > maxDist) {
    dx = (dx / dist) * maxDist;
    dy = (dy / dist) * maxDist;
  }

  joyStick.style.transform = `translate(${dx}px, ${dy}px)`;
  joyVector = { x: dx / maxDist, y: dy / maxDist };
});

joyZone.addEventListener("touchend", () => {
  joyStick.style.transform = "translate(0px, 0px)";
  joyVector = { x: 0, y: 0 };
});

// Action Buttons
document.getElementById("btn-drone").addEventListener("touchstart", (e) => {
  e.preventDefault();
  drone.active = !drone.active;
  updateHUD();
});

document.getElementById("btn-breach").addEventListener("touchstart", (e) => {
  e.preventDefault();
  if (drone.active || player.charges <= 0) return;

  // Destroy adjacent soft wall (tile === 2)
  const checkDist = 36;
  const targetX = Math.floor((player.x + Math.cos(player.angle) * checkDist) / TILE_SIZE);
  const targetY = Math.floor((player.y + Math.sin(player.angle) * checkDist) / TILE_SIZE);

  if (LEVEL_MAP[targetY] && LEVEL_MAP[targetY][targetX] === 2) {
    LEVEL_MAP[targetY][targetX] = 0;
    player.charges--;
    updateHUD();
  }
});

document.getElementById("btn-fire").addEventListener("touchstart", (e) => {
  e.preventDefault();
  if (drone.active || gameOver) return;
  shoot(player.x, player.y, player.angle, "player");
});

function shoot(x, y, angle, owner) {
  bullets.push({
    x: x + Math.cos(angle) * 18,
    y: y + Math.sin(angle) * 18,
    vx: Math.cos(angle) * 8,
    vy: Math.sin(angle) * 8,
    owner
  });
}

function canMove(x, y, radius) {
  const points = [
    { x: x - radius, y: y - radius },
    { x: x + radius, y: y - radius },
    { x: x - radius, y: y + radius },
    { x: x + radius, y: y + radius }
  ];
  for (const p of points) {
    const col = Math.floor(p.x / TILE_SIZE);
    const row = Math.floor(p.y / TILE_SIZE);
    if (!LEVEL_MAP[row] || isSolid(LEVEL_MAP[row][col])) return false;
  }
  return true;
}

function updateHUD() {
  document.getElementById("phase").textContent = drone.active
    ? "MODE: DRONE RECON"
    : "MODE: OPERATOR ASSAULT";
  document.getElementById("status").textContent =
    `HP: ${player.hp} | CHARGES: ${player.charges} | HOSTILES: ${enemies.length}`;
}

function update() {
  if (gameOver) return;

  // Move active entity (Drone or Operator)
  const activeUnit = drone.active ? drone : player;
  if (Math.hypot(joyVector.x, joyVector.y) > 0.1) {
    const nextX = activeUnit.x + joyVector.x * activeUnit.speed;
    const nextY = activeUnit.y + joyVector.y * activeUnit.speed;
    if (canMove(nextX, activeUnit.y, activeUnit.radius)) activeUnit.x = nextX;
    if (canMove(activeUnit.x, nextY, activeUnit.radius)) activeUnit.y = nextY;
    if (!drone.active) player.angle = Math.atan2(joyVector.y, joyVector.x);
  }

  // Update Bullets
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx;
    b.y += b.vy;

    const col = Math.floor(b.x / TILE_SIZE);
    const row = Math.floor(b.y / TILE_SIZE);
    if (!LEVEL_MAP[row] || isSolid(LEVEL_MAP[row][col])) {
      bullets.splice(i, 1);
      continue;
    }

    if (b.owner === "player") {
      for (let j = enemies.length - 1; j >= 0; j--) {
        if (Math.hypot(b.x - enemies[j].x, b.y - enemies[j].y) < enemies[j].radius) {
          enemies[j].hp -= 35;
          bullets.splice(i, 1);
          if (enemies[j].hp <= 0) enemies.splice(j, 1);
          updateHUD();
          break;
        }
      }
    } else if (Math.hypot(b.x - player.x, b.y - player.y) < player.radius) {
      player.hp -= 20;
      bullets.splice(i, 1);
      updateHUD();
      if (player.hp <= 0) {
        gameOver = true;
        alert("OPERATOR KIA - Refresh to retry");
      }
    }
  }

  // Simple Defender AI
  for (const enemy of enemies) {
    const dist = Math.hypot(player.x - enemy.x, player.y - enemy.y);
    if (dist < 220 && !drone.active) {
      enemy.angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
      if (enemy.cooldown <= 0) {
        shoot(enemy.x, enemy.y, enemy.angle, "enemy");
        enemy.cooldown = 75;
      }
    }
    if (enemy.cooldown > 0) enemy.cooldown--;
  }

  if (enemies.length === 0) {
    gameOver = true;
    alert("AREA SECURED - Attackers Win!");
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Camera follow active unit
  const target = drone.active ? drone : player;
  ctx.save();
  ctx.translate(canvas.width / 2 - target.x, canvas.height / 2 - target.y);

  // Draw Map
  for (let r = 0; r < LEVEL_MAP.length; r++) {
    for (let c = 0; c < LEVEL_MAP[r].length; c++) {
      const tile = LEVEL_MAP[r][c];
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;

      ctx.fillStyle = "#1e242b";
      if (tile === 1) ctx.fillStyle = "#475569"; // Reinforced wall
      if (tile === 2) ctx.fillStyle = "#b45309"; // Soft destructible wall
      if (tile === 3) ctx.fillStyle = "#eab308"; // Objective

      ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
      ctx.strokeStyle = "#111418";
      ctx.strokeRect(x, y, TILE_SIZE, TILE_SIZE);
    }
  }

  // Draw Enemies (only visible when close to drone or player)
  for (const enemy of enemies) {
    const dist = Math.hypot(target.x - enemy.x, target.y - enemy.y);
    if (dist < 240) {
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, enemy.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Draw Operator
  ctx.fillStyle = "#38bdf8";
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
  ctx.fill();

  // Operator Sight Line
  ctx.strokeStyle = "#bae6fd";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(
    player.x + Math.cos(player.angle) * 24,
    player.y + Math.sin(player.angle) * 24
  );
  ctx.stroke();

  // Draw Drone
  ctx.fillStyle = "#a3e635";
  ctx.beginPath();
  ctx.arc(drone.x, drone.y, drone.radius, 0, Math.PI * 2);
  ctx.fill();

  // Draw Bullets
  ctx.fillStyle = "#fde047";
  for (const b of bullets) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

updateHUD();
loop();
