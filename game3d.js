let fireInterval = null;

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
      if (data.fire) hostFireBullet(p, data.dmg || 34);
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
  setADSState(false);

  document.getElementById("prep-phase").classList.add("hidden");
  document.getElementById("lobby").classList.add("hidden");
  document.getElementById("hud").classList.remove("hidden");
  document.getElementById("crosshair").classList.remove("hidden");
  document.getElementById("weapon-model").classList.remove("hidden");
  document.getElementById("controls").classList.remove("hidden");
  document.getElementById("weapon-model").classList.toggle("pistol", activeGunSlot === "secondary");
  updateHUD3D();
}

function triggerSingleShot() {
  if (!gameState.started || myAmmo <= 0) return;
  myAmmo--;
  const wm = document.getElementById("weapon-model");
  wm.style.transform = isADS ? "translateX(50%) translateY(22px)" : "translateY(12px)";
  setTimeout(() => { wm.style.transform = isADS ? "translateX(50%) translateY(15px)" : "translateY(0px)"; }, 70);
  const gun = getEquippedWeapon(getOperatorById(matchOpId));
  sendPlayerSync(true, false, gun.dmg);
  updateHUD3D();
}

function sendPlayerSync(fire, ability, dmg) {
  const me = gameState.players[myId];
  if (!me) return;
  if (isHost) {
    if (fire) hostFireBullet(me, dmg);
    if (ability) hostUseAbility(me);
  } else if (hostConn) {
    hostConn.send({ type: "input", x: me.x, z: me.z, yaw, fire, ability, dmg });
  }
}

function hostFireBullet(p, dmg) {
  gameState.bullets.push({
    x: p.x - Math.sin(p.yaw) * 0.8, z: p.z - Math.cos(p.yaw) * 0.8,
    vx: -Math.sin(p.yaw) * 0.9, vz: -Math.cos(p.yaw) * 0.9, team: p.team, dmg: dmg || 34
  });
}

function hostUseAbility(p) {
  if (p.team === "DEF") { p.hp = Math.min(140, p.hp + 40); return; }
  const c = Math.floor((p.x - Math.sin(p.yaw) * 3.5) / TILE_3D);
  const r = Math.floor((p.z - Math.cos(p.yaw) * 3.5) / TILE_3D);
  if (LEVEL_GRID[r] && (LEVEL_GRID[r][c] === 2 || LEVEL_GRID[r][c] === 1)) {
    removeWallMesh(r, c);
    Object.values(clientConns).forEach(conn => conn.send({ type: "destroyWall", r, c }));
  }
}

function updateHUD3D() {
  const me = gameState.players[myId];
  if (!me) return;
  const op = getOperatorById(matchOpId), gun = getEquippedWeapon(op);
  document.getElementById("hud-left").textContent = `${op.name} | HP: ${me.hp}`;
  document.getElementById("hud-center").textContent = `RD ${roundNum} | ATK ${scoreATK} - ${scoreDEF} DEF`;
  document.getElementById("hud-right").textContent = `${gun.name} [${gun.mode}] | ${myAmmo}/${myReserve}`;
}

function handleRoundEnd(roundWinner) {
  gameState.started = false;
  if (fireInterval) { clearInterval(fireInterval); fireInterval = null; }
  if (roundWinner === "ATK") scoreATK++;
  else scoreDEF++;

  const winsNeeded = Math.ceil(bestOfRounds / 2);
  if (scoreATK >= winsNeeded || scoreDEF >= winsNeeded) {
    const matchWinner = scoreATK >= winsNeeded ? "ATK" : "DEF";
    Object.values(clientConns).forEach(c => c.send({ type: "matchover", winnerTeam: matchWinner }));
    return finishMatch3D(matchWinner);
  }

  // Switch Sides (Attacker <-> Defender) for Next Round
  roundNum++;
  Object.values(partyPlayers).forEach(p => {
    p.team = p.team === "ATK" ? "DEF" : "ATK";
  });
  enterPrepPhase();
}

function step3D() {
  if (!gameState.started) return;
  const me = gameState.players[myId];
  if (me && me.hp > 0) {
    const speed = (me.opId === "VIGIL" ? 0.16 : 0.12) * (isADS ? 0.65 : 1.0);
    const forward = -joyVec.z, strafe = joyVec.x;
    const nx = me.x + (-Math.sin(yaw) * forward + Math.cos(yaw) * strafe) * speed;
    const nz = me.z + (-Math.cos(yaw) * forward - Math.sin(yaw) * strafe) * speed;
    if (!isBlocked3D(nx, me.z)) me.x = nx;
    if (!isBlocked3D(me.x, nz)) me.z = nz;
    me.yaw = yaw;
    if (camera) {
      camera.position.set(me.x, 1.7, me.z);
      camera.rotation.set(0, yaw, 0, "YXZ");
    }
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
      if (dist < 24 && p.cooldown <= 0) { hostFireBullet(p, 22); p.cooldown = 55; }
    });

    for (let i = gameState.bullets.length - 1; i >= 0; i--) {
      const b = gameState.bullets[i];
      b.x += b.vx; b.z += b.vz;
      if (isBlocked3D(b.x, b.z)) { gameState.bullets.splice(i, 1); continue; }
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
    if (aATK === 0 || aDEF === 0) {
      return handleRoundEnd(aATK > 0 ? "ATK" : "DEF");
    }
    Object.values(clientConns).forEach(c => c.send({ type: "state", state: gameState }));
    updateHUD3D();
  }

  if (!useFallback3D && scene) {
    Object.values(gameState.players).forEach(p => {
      if (p.id === myId) return;
      if (!playerMeshes[p.id]) {
        const mesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.5, 0.5, 1.8, 12),
          new THREE.MeshStandardMaterial({ color: p.team === "ATK" ? 0x38bdf8 : 0xf97316 })
        );
        scene.add(mesh); playerMeshes[p.id] = mesh;
      }
      playerMeshes[p.id].visible = p.hp > 0;
      playerMeshes[p.id].position.set(p.x, 0.9, p.z);
    });
  }

  if (useFallback3D && me) renderFallback3D(me, Object.values(gameState.players));
  else if (renderer && scene && camera) renderer.render(scene, camera);
}

function finishMatch3D(winnerTeam) {
  gameState.started = false;
  const me = gameState.players[myId];
  const won = me && me.team === winnerTeam;
  const earnedRenown = won ? 200 : 75;
  renown += earnedRenown;
  localStorage.setItem("siege_renown", renown);

  let mmrMsg = `${matchType} (Rank Unchanged)`;
  if (matchType === "RANKED") {
    myMMR = Math.max(100, myMMR + (won ? 35 : -25));
    localStorage.setItem("siege_lan_mmr", myMMR);
    mmrMsg = `${won ? "+35" : "-25"} MMR -> ${getRankLabel(myMMR)}`;
  }
  alert(`MATCH OVER! ${winnerTeam} WINS (${scoreATK}-${scoreDEF})\n+${earnedRenown} RENOWN\n${mmrMsg}`);
  location.reload();
}

window.addEventListener("DOMContentLoaded", () => {
  document.getElementById("btn-ads").addEventListener("touchstart", (e) => {
    e.preventDefault();
    setADSState(!isADS);
  });

  document.getElementById("btn-swap").addEventListener("touchstart", (e) => {
    e.preventDefault();
    if (fireInterval) { clearInterval(fireInterval); fireInterval = null; }
    activeGunSlot = activeGunSlot === "primary" ? "secondary" : "primary";
    const gun = getEquippedWeapon(getOperatorById(matchOpId));
    myAmmo = gun.mag;
    myReserve = gun.reserve;
    setADSState(false);
    document.getElementById("weapon-model").classList.toggle("pistol", activeGunSlot === "secondary");
    updateHUD3D();
  });

  document.getElementById("btn-reload").addEventListener("touchstart", (e) => {
    e.preventDefault();
    const gun = getEquippedWeapon(getOperatorById(matchOpId));
    const needed = gun.mag - myAmmo;
    if (needed <= 0 || myReserve <= 0) return;
    const load = Math.min(needed, myReserve);
    myAmmo += load;
    myReserve -= load;
    updateHUD3D();
  });

  document.getElementById("btn-ability").addEventListener("touchstart", (e) => {
    e.preventDefault();
    if (!abilityReady) return;
    abilityReady = false;
    sendPlayerSync(false, true, 0);
    updateHUD3D();
  });

  const fireBtn = document.getElementById("btn-fire");
  fireBtn.addEventListener("touchstart", (e) => {
    e.preventDefault();
    const gun = getEquippedWeapon(getOperatorById(matchOpId));
    triggerSingleShot();
    if (gun.mode === "AUTO") {
      if (fireInterval) clearInterval(fireInterval);
      fireInterval = setInterval(triggerSingleShot, gun.rate || 105);
    }
  });
  fireBtn.addEventListener("touchend", () => {
    if (fireInterval) { clearInterval(fireInterval); fireInterval = null; }
  });
});

function loop3D() { step3D(); requestAnimationFrame(loop3D); }
loop3D();
