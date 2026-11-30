function handleHostData(peerId, data, team, slot) {
  if (data.type === "join") {
    partyPlayers[peerId] = { id: peerId, name: data.name, team, slot, opId: team === "ATK" ? "ASH" : "JAGER", vote: data.vote || "OREGON", isBot: false };
    broadcastLobby();
  } else if (data.type === "vote" && partyPlayers[peerId]) {
    partyPlayers[peerId].vote = data.map; broadcastLobby();
  } else if (data.type === "deployPick" && partyPlayers[peerId]) {
    Object.assign(partyPlayers[peerId], data); checkAllDeployed();
  } else if (data.type === "input" && gameState.started) {
    const p = gameState.players[peerId];
    if (p && p.hp > 0) {
      p.x = data.x; p.z = data.z; p.yaw = data.yaw;
      if (data.fire && gameState.phase === "ACTION") hostFireBullet(p, data.dmg || 34);
      if (data.ability) hostUseAbility(p);
    }
  }
}

function startMatch3DClient(state) {
  gameState = state;
  build3DMap(state.map);
  const me = gameState.players[myId] || Object.values(gameState.players).at(0);
  const gun = getEquippedWeapon(getOperatorById(matchOpId));
  yaw = me.yaw;
  myAmmo = gun.mag;
  myReserve = gun.reserve;
  abilityReady = true;
  barricadesLeft = 4;
  bombSpotted = false;
  setADSState(false);

  if (me.team === "ATK") {
    dronePos = { x: me.x + 2, z: me.z, active: true };
  } else {
    dronePos = { x: me.x, z: me.z, active: false };
  }

  document.getElementById("prep-phase").classList.add("hidden");
  document.getElementById("lobby").classList.add("hidden");
  document.getElementById("hud").classList.remove("hidden");
  document.getElementById("crosshair").classList.remove("hidden");
  document.getElementById("controls").classList.remove("hidden");
  updateHUD3D();
}

function step3D() {
  if (!gameState.started) return;
  const me = gameState.players[myId];

  if (me && me.hp > 0) {
    const forward = -joyVec.z, strafe = joyVec.x;
    if (dronePos.active) {
      const dSpeed = 0.22;
      const nx = dronePos.x + (-Math.sin(yaw) * forward + Math.cos(yaw) * strafe) * dSpeed;
      const nz = dronePos.z + (-Math.cos(yaw) * forward - Math.sin(yaw) * strafe) * dSpeed;
      if (!isBlocked3D(nx, dronePos.z, true)) dronePos.x = nx;
      if (!isBlocked3D(dronePos.x, nz, true)) dronePos.z = nz;
    } else {
      const speed = (me.opId === "VIGIL" ? 0.16 : 0.12) * (isADS ? 0.65 : 1.0);
      const nx = me.x + (-Math.sin(yaw) * forward + Math.cos(yaw) * strafe) * speed;
      const nz = me.z + (-Math.cos(yaw) * forward - Math.sin(yaw) * strafe) * speed;
      if (!isBlocked3D(nx, me.z, false)) me.x = nx;
      if (!isBlocked3D(me.x, nz, false)) me.z = nz;
      me.yaw = yaw;
      if (!isHost && hostConn) hostConn.send({ type: "input", x: me.x, z: me.z, yaw, fire: false, ability: false });
    }
  }

  if (isHost) {
    if (gameState.phase === "PREP") {
      prepClockTick++;
      if (prepClockTick >= 60) {
        prepClockTick = 0;
        gameState.prepTimer--;
        Object.values(gameState.players).forEach(p => {
          if (p.isBot && p.team === "DEF" && Math.random() < 0.35) hostUseAbility(p);
        });
        if (gameState.prepTimer <= 0) {
          gameState.phase = "ACTION";
          dronePos.active = false;
        }
      }
      Object.values(clientConns).forEach(c => c.send({ type: "state", state: gameState }));
      updateHUD3D();
    } else {
      const all = Object.values(gameState.players);
      all.forEach(p => {
        if (!p.isBot || p.hp <= 0) return;
        if (p.cooldown > 0) p.cooldown--;
        const targets = all.filter(e => e.hp > 0 && e.team !== p.team);
        if (targets.length === 0) return;
        const t = targets.at(0), ang = Math.atan2(-(t.x - p.x), -(t.z - p.z)), dist = Math.hypot(t.x - p.x, t.z - p.z);
        p.yaw = ang;
        if (dist > 8) {
          const bx = p.x - Math.sin(ang) * 0.08, bz = p.z - Math.cos(ang) * 0.08;
          if (!isBlocked3D(bx, p.z, false)) p.x = bx;
          if (!isBlocked3D(p.x, bz, false)) p.z = bz;
        }
        if (dist < 24 && p.cooldown <= 0) { hostFireBullet(p, 22); p.cooldown = 55; }
      });

      for (let i = gameState.bullets.length - 1; i >= 0; i--) {
        const b = gameState.bullets[i];
        b.x += b.vx; b.z += b.vz;
        if (isBlocked3D(b.x, b.z, false)) { gameState.bullets.splice(i, 1); continue; }
        for (const p of all) {
          if (p.hp > 0 && p.team !== b.team && Math.hypot(b.x - p.x, b.z - p.z) < 1.1) {
            p.hp = Math.max(0, p.hp - b.dmg);
            gameState.bullets.splice(i, 1);
            break;
          }
        }
      }

      const aATK = all.filter(p => p.team === "ATK" && p.hp > 0).length;
      const aDEF = all.filter(p => p.team === "DEF" && p.hp > 0).length;
      if (aATK === 0 || aDEF === 0) return handleRoundEnd(aATK > 0 ? "ATK" : "DEF");
      Object.values(clientConns).forEach(c => c.send({ type: "state", state: gameState }));
      updateHUD3D();
    }
  } else if (gameState.phase === "ACTION" && dronePos.active) {
    dronePos.active = false;
  }

  if (me) renderFallback3D(me, Object.values(gameState.players));
}

window.addEventListener("DOMContentLoaded", () => {
  document.getElementById("btn-ads").addEventListener("touchstart", (e) => { e.preventDefault(); if (!dronePos.active) setADSState(!isADS); });
  document.getElementById("btn-swap").addEventListener("touchstart", (e) => {
    e.preventDefault();
    if (dronePos.active) return;
    if (fireInterval) { clearInterval(fireInterval); fireInterval = null; }
    activeGunSlot = activeGunSlot === "primary" ? "secondary" : "primary";
    const gun = getEquippedWeapon(getOperatorById(matchOpId));
    myAmmo = gun.mag; myReserve = gun.reserve; setADSState(false); updateHUD3D();
  });
  document.getElementById("btn-reload").addEventListener("touchstart", (e) => {
    e.preventDefault();
    if (dronePos.active) return;
    const gun = getEquippedWeapon(getOperatorById(matchOpId));
    const needed = gun.mag - myAmmo;
    if (needed <= 0 || myReserve <= 0) return;
    const load = Math.min(needed, myReserve);
    myAmmo += load; myReserve -= load; updateHUD3D();
  });
  document.getElementById("btn-ability").addEventListener("touchstart", (e) => {
    e.preventDefault();
    sendPlayerSync(false, true, 0);
    updateHUD3D();
  });

  const fireBtn = document.getElementById("btn-fire");
  fireBtn.addEventListener("touchstart", (e) => {
    e.preventDefault();
    if (gameState.phase !== "ACTION" || dronePos.active) return;
    const gun = getEquippedWeapon(getOperatorById(matchOpId));
    triggerSingleShot();
    if (gun.mode === "AUTO") {
      if (fireInterval) clearInterval(fireInterval);
      fireInterval = setInterval(triggerSingleShot, gun.rate || 105);
    }
  });
  fireBtn.addEventListener("touchend", () => { if (fireInterval) { clearInterval(fireInterval); fireInterval = null; } });
});

function loop3D() { step3D(); requestAnimationFrame(loop3D); }
loop3D();
