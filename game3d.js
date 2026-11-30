function launchMatchNow() {
  fillEmptySlotsWithBots();
  const chosenMap = updateVoteCounts();
  gameState = { started: true, map: chosenMap, players: {}, bullets: [] };

  Object.values(partyPlayers).forEach(p => {
    const sp = SPAWNS_3D[p.team][p.slot] || SPAWNS_3D[p.team].at(0);
    gameState.players[p.id] = {
      id: p.id, name: p.name, team: p.team, opId: p.opId, isBot: !!p.isBot,
      x: sp.x, z: sp.z, yaw: p.team === "ATK" ? -Math.PI / 2 : Math.PI / 2, hp: 100, cooldown: 40
    };
  });

  Object.values(clientConns).forEach(c => c.send({ type: "start", state: gameState }));
  startMatch3DClient(gameState);
}

document.getElementById("btn-start").addEventListener("click", () => { if (isHost) launchMatchNow(); });

function handleHostData(peerId, data, team, slot) {
  if (data.type === "join") {
    partyPlayers[peerId] = { id: peerId, name: data.name, team, slot, opId: data.opId || "ASH", vote: data.vote || "OREGON", isBot: false };
    broadcastLobby();
  } else if (data.type === "vote" && partyPlayers[peerId]) {
    partyPlayers[peerId].vote = data.map; broadcastLobby();
  } else if (data.type === "input" && gameState.started) {
    const p = gameState.players[peerId];
    if (p && p.hp > 0) {
      p.x = data.x; p.z = data.z; p.yaw = data.yaw;
      if (data.fire) hostFireBullet(p, data.dmg || 34);
      if (data.ability) hostUseAbility(p);
    }
  }
}

function startMatch3DClient(state) {
  gameState = state;
  build3DMap(state.map);
  const me = gameState.players[myId], gun = getEquippedWeapon(getSelectedOperator());
  yaw = me.yaw; myAmmo = gun.mag; abilityReady = true;

  document.getElementById("weapon-model").classList.toggle("pistol", activeGunSlot === "secondary");
  document.getElementById("lobby").classList.add("hidden");
  document.getElementById("hud").classList.remove("hidden");
  document.getElementById("crosshair").classList.remove("hidden");
  document.getElementById("weapon-model").classList.remove("hidden");
  document.getElementById("controls").classList.remove("hidden");
  updateHUD3D();
}

document.getElementById("btn-swap").addEventListener("touchstart", (e) => {
  e.preventDefault();
  activeGunSlot = activeGunSlot === "primary" ? "secondary" : "primary";
  myAmmo = getEquippedWeapon(getSelectedOperator()).mag;
  document.getElementById("weapon-model").classList.toggle("pistol", activeGunSlot === "secondary");
  updateHUD3D();
});

document.getElementById("btn-fire").addEventListener("touchstart", (e) => {
  e.preventDefault();
  if (!gameState.started || myAmmo <= 0) return;
  myAmmo--;
  const wm = document.getElementById("weapon-model");
  wm.style.transform = "translateY(12px)";
  setTimeout(() => { wm.style.transform = "translateY(0px)"; }, 80);
  sendPlayerSync(true, false, getEquippedWeapon(getSelectedOperator()).dmg);
  updateHUD3D();
});

document.getElementById("btn-reload").addEventListener("touchstart", (e) => { e.preventDefault(); myAmmo = getEquippedWeapon(getSelectedOperator()).mag; updateHUD3D(); });
document.getElementById("btn-ability").addEventListener("touchstart", (e) => { e.preventDefault(); if (abilityReady) { abilityReady = false; sendPlayerSync(false, true, 0); updateHUD3D(); } });

function sendPlayerSync(fire, ability, dmg) {
  const me = gameState.players[myId];
  if (!me) return;
  if (isHost) { if (fire) hostFireBullet(me, dmg); if (ability) hostUseAbility(me); }
  else if (hostConn) hostConn.send({ type: "input", x: me.x, z: me.z, yaw, fire, ability, dmg });
}

function hostFireBullet(p, dmg) {
  gameState.bullets.push({ x: p.x - Math.sin(p.yaw) * 0.8, z: p.z - Math.cos(p.yaw) * 0.8, vx: -Math.sin(p.yaw) * 0.85, vz: -Math.cos(p.yaw) * 0.85, team: p.team, dmg: dmg || 34 });
}

function hostUseAbility(p) {
  if (p.team === "DEF") { p.hp = Math.min(140, p.hp + 40); return; }
  const c = Math.floor((p.x - Math.sin(p.yaw) * 3.5) / TILE_3D), r = Math.floor((p.z - Math.cos(p.yaw) * 3.5) / TILE_3D);
  if (LEVEL_GRID[r] && (LEVEL_GRID[r][c] === 2 || LEVEL_GRID[r][c] === 1)) {
    removeWallMesh(r, c);
    Object.values(clientConns).forEach(conn => conn.send({ type: "destroyWall", r, c }));
  }
}

function updateHUD3D() {
  const me = gameState.players[myId];
  if (!me) return;
  const op = getSelectedOperator(), gun = getEquippedWeapon(op);
  document.getElementById("hud-left").textContent = `${op.name} | HP: ${me.hp}`;
  document.getElementById("hud-center").textContent = `${gameState.map} - ${selectedMode}`;
  document.getElementById("hud-right").textContent = `${gun.name}: ${myAmmo} | ${abilityReady ? "GADGET READY" : "USED"}`;
}

function step3D() {
  if (!gameState.started) return;
  const me = gameState.players[myId];
  if (me && me.hp > 0) {
    const speed = me.opId === "VIGIL" ? 0.16 : 0.12, forward = -joyVec.z, strafe = joyVec.x;
    const nx = me.x + (-Math.sin(yaw) * forward + Math.cos(yaw) * strafe) * speed;
    const nz = me.z + (-Math.cos(yaw) * forward - Math.sin(yaw) * strafe) * speed;
    if (!isBlocked3D(nx, me.z)) me.x = nx;
    if (!isBlocked3D(me.x, nz)) me.z = nz;
    me.yaw = yaw;
    camera.position.set(me.x, 1.7, me.z); camera.rotation.set(0, yaw, 0, "YXZ");
    if (!isHost && hostConn) hostConn.send({ type: "input", x: me.x, z: me.z, yaw, fire: false, ability: false });
  }

  if (isHost) {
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
        if (!isBlocked3D(bx, p.z)) p.x = bx;
        if (!isBlocked3D(p.x, bz)) p.z = bz;
      }
      if (dist < 24 && p.cooldown <= 0) { hostFireBullet(p, 25); p.cooldown = 55; }
    });

    for (let i = gameState.bullets.length - 1; i >= 0; i--) {
      const b = gameState.bullets[i];
      b.x += b.vx; b.z += b.vz;
      if (isBlocked3D(b.x, b.z)) { gameState.bullets.splice(i, 1); continue; }
      for (const p of all) {
        if (p.hp > 0 && p.team !== b.team && Math.hypot(b.x - p.x, b.z - p.z) < 1.1) { p.hp = Math.max(0, p.hp - b.dmg); gameState.bullets.splice(i, 1); break; }
      }
    }

    const aATK = all.filter(p => p.team === "ATK" && p.hp > 0).length, aDEF = all.filter(p => p.team === "DEF" && p.hp > 0).length;
    if (aATK === 0 || aDEF === 0) {
      const winner = aATK > 0 ? "ATK" : "DEF";
      gameState.started = false;
      Object.values(clientConns).forEach(c => c.send({ type: "gameover", winner }));
      return finishMatch3D(winner);
    }
    Object.values(clientConns).forEach(c => c.send({ type: "state", state: gameState }));
    updateHUD3D();
  }

  Object.values(gameState.players).forEach(p => {
    if (p.id === myId) return;
    if (!playerMeshes[p.id]) {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.8, 12), new THREE.MeshStandardMaterial({ color: p.team === "ATK" ? 0x38bdf8 : 0xf97316 }));
      scene.add(mesh); playerMeshes[p.id] = mesh;
    }
    playerMeshes[p.id].visible = p.hp > 0; playerMeshes[p.id].position.set(p.x, 0.9, p.z);
  });

  if (renderer && scene && camera) renderer.render(scene, camera);
}

function finishMatch3D(winner) {
  gameState.started = false;
  const me = gameState.players[myId], won = me && me.team === winner;
  renown += won ? 150 : 50; localStorage.setItem("siege_renown", renown);
  let mmrMsg = "Unranked Match";
  if (!isFriendly) { myMMR = Math.max(100, myMMR + (won ? 35 : -25)); localStorage.setItem("siege_lan_mmr", myMMR); mmrMsg = `${won ? "+35" : "-25"} MMR (${getRankLabel(myMMR)})`; }
  alert(`${winner} WINS!\n+${won ? 150 : 50} RENOWN (Total: ${renown})\n${mmrMsg}`);
  location.reload();
}

function loop3D() { step3D(); requestAnimationFrame(loop3D); }
loop3D();
