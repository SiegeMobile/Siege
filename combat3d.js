var fireInterval = null, prepClockTick = 0, barricadesLeft = 4;

function triggerSingleShot() {
  if (!gameState.started || gameState.phase !== "ACTION" || dronePos.active || myAmmo <= 0) return;
  myAmmo--;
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
  const c = Math.floor((p.x - Math.sin(p.yaw) * 3.5) / TILE_3D);
  const r = Math.floor((p.z - Math.cos(p.yaw) * 3.5) / TILE_3D);
  if (!LEVEL_GRID[r] || LEVEL_GRID[r][c] === undefined) return;

  if (p.team === "DEF") {
    if (LEVEL_GRID[r][c] === 0 && barricadesLeft > 0) {
      barricadesLeft--;
      setWallTile(r, c, 2);
      Object.values(clientConns).forEach(conn => conn.send({ type: "setTile", r, c, val: 2 }));
    } else {
      p.hp = Math.min(140, p.hp + 35);
    }
    return;
  }

  if (gameState.phase === "ACTION" && (LEVEL_GRID[r][c] === 2 || LEVEL_GRID[r][c] === 1)) {
    setWallTile(r, c, 0);
    Object.values(clientConns).forEach(conn => conn.send({ type: "setTile", r, c, val: 0 }));
  }
}

function updateHUD3D() {
  const me = gameState.players[myId];
  if (!me) return;
  const op = getOperatorById(matchOpId), gun = getEquippedWeapon(op);
  document.getElementById("hud-left").textContent = `${op.name} | HP: ${me.hp}`;

  if (gameState.phase === "PREP") {
    const status = me.team === "ATK"
      ? (bombSpotted ? "BOMB FOUND! (+50R)" : "DRIVE DRONE: FIND BOMB")
      : `BARRICADES LEFT: ${barricadesLeft}`;
    document.getElementById("hud-center").textContent = `PREP: ${gameState.prepTimer}s | ${status}`;
    document.getElementById("btn-ability").textContent = me.team === "DEF" ? `BARRICADE (${barricadesLeft})` : "SCAN";
  } else {
    document.getElementById("hud-center").textContent = `RD ${roundNum} | ATK ${scoreATK} - ${scoreDEF} DEF`;
    document.getElementById("btn-ability").textContent = me.team === "ATK" ? "BREACH" : "STIM";
  }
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

  roundNum++;
  Object.values(partyPlayers).forEach(p => { p.team = p.team === "ATK" ? "DEF" : "ATK"; });
  enterPrepPhase();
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
