let chosenMatchMap = "OREGON", chosenLocIdx = 0;

window.onerror = function(msg, url, line) {
  alert("Game Error: " + msg + " (Line " + line + ")");
};

function enterPrepPhase() {
  fillEmptySlotsWithBots();
  if (roundNum === 1) {
    chosenMatchMap = updateVoteCounts();
  }
  Object.values(partyPlayers).forEach(p => {
    p.ready = !!p.isBot;
    if (p.isBot) {
      p.locIdx = 0;
      p.opId = p.team === "ATK" ? "ASH" : "JAGER";
    }
  });

  Object.values(clientConns).forEach(c => c.send({
    type: "prep", players: partyPlayers, map: chosenMatchMap, roundNum, scoreATK, scoreDEF
  }));
  openPrepScreen(chosenMatchMap);
}

function openPrepScreen(mapName) {
  chosenMatchMap = mapName || "OREGON";
  const me = partyPlayers[myId] || Object.values(partyPlayers).at(0);
  const isAtk = me ? me.team === "ATK" : true;
  matchOpId = isAtk ? "ASH" : "JAGER";
  chosenLocIdx = 0;

  document.getElementById("lobby").classList.add("hidden");
  document.getElementById("hud").classList.add("hidden");
  document.getElementById("crosshair").classList.add("hidden");
  document.getElementById("weapon-model").classList.add("hidden");
  document.getElementById("controls").classList.add("hidden");
  document.getElementById("prep-phase").classList.remove("hidden");

  const deployBtn = document.getElementById("btn-confirm-deploy");
  deployBtn.textContent = "CONFIRM & DEPLOY";
  deployBtn.disabled = false;

  const badge = document.getElementById("prep-team-badge");
  badge.textContent = isAtk ? "ATTACKER" : "DEFENDER";
  badge.classList.toggle("def", !isAtk);
  document.getElementById("prep-score-badge").textContent = `RD ${roundNum} (BO${bestOfRounds}) | ATK ${scoreATK} - ${scoreDEF} DEF`;
  document.getElementById("prep-map-badge").textContent = chosenMatchMap;
  document.getElementById("prep-loc-label").textContent = isAtk ? "1. SELECT SPAWN LOCATION" : "1. SELECT BOMB SITE";
  document.getElementById("prep-op-label").textContent = isAtk ? "3. SELECT ATTACKER" : "3. SELECT DEFENDER";

  const mapData = getMapData(chosenMatchMap);
  const locs = isAtk ? mapData.atkSpawns : mapData.defSites;
  document.getElementById("prep-loc-grid").innerHTML = locs.map((l, i) =>
    `<button class="loc-btn ${i === 0 ? "active" : ""}" onclick="pickPrepLoc(${i}, this)">${l.name}</button>`
  ).join("");

  renderPrepOps(isAtk ? "ATK" : "DEF");
}

function pickPrepLoc(idx, btn) {
  chosenLocIdx = idx;
  document.querySelectorAll(".loc-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
}

function renderPrepOps(side) {
  const op = getOperatorById(matchOpId);
  document.getElementById("prep-pri").textContent = `PRI: ${op.primary.name} (${op.primary.dmg}D/${op.primary.mode})`;
  document.getElementById("prep-sec").textContent = `SEC: ${op.secondary.name} (${op.secondary.dmg}D/${op.secondary.mode})`;
  document.getElementById("prep-pri").classList.toggle("active", activeGunSlot === "primary");
  document.getElementById("prep-sec").classList.toggle("active", activeGunSlot === "secondary");

  const sideOps = FULL_ROSTER.filter(o => o.side === side && unlockedOps.includes(o.id));
  document.getElementById("prep-op-grid").innerHTML = sideOps.map(o =>
    `<div class="op-tile ${o.id === matchOpId ? "selected" : ""}" onclick="pickPrepOp('${o.id}', '${side}')">
      <div class="op-tile-name">${o.name}</div>
      <div class="op-tile-side">${o.primary.name}</div>
    </div>`
  ).join("");
}

function pickPrepOp(id, side) {
  matchOpId = id;
  renderPrepOps(side);
}

function confirmDeployNow() {
  const deployBtn = document.getElementById("btn-confirm-deploy");
  if (deployBtn.disabled) return;
  deployBtn.disabled = true;

  const pick = { opId: matchOpId, locIdx: chosenLocIdx || 0, ready: true };
  if (isHost) {
    if (!partyPlayers[myId]) {
      partyPlayers[myId] = { id: myId, name: "PLAYER", team: "ATK", slot: 0, isBot: false };
    }
    Object.assign(partyPlayers[myId], pick);
    Object.values(partyPlayers).forEach(p => {
      if (p.isBot) { p.locIdx = 0; p.ready = true; }
    });
    checkAllDeployed();
  } else if (hostConn) {
    hostConn.send({ type: "deployPick", ...pick });
    deployBtn.textContent = "WAITING FOR TEAM...";
  }
}

function checkAllDeployed() {
  const playersArr = Object.values(partyPlayers);
  if (!playersArr.every(p => p.ready)) return;

  const mapObj = getMapData(chosenMatchMap);
  const defPlayer = playersArr.find(p => p.team === "DEF");
  const defIdx = (defPlayer && typeof defPlayer.locIdx === "number") ? defPlayer.locIdx : 0;
  const bombSite = mapObj.defSites.at(defIdx) || mapObj.defSites.at(0);

  gameState = { started: true, map: chosenMatchMap, players: {}, bullets: [] };
  playersArr.forEach(p => {
    const atkIdx = typeof p.locIdx === "number" ? p.locIdx : 0;
    const sp = p.team === "ATK" ? (mapObj.atkSpawns.at(atkIdx) || mapObj.atkSpawns.at(0)) : bombSite;
    gameState.players[p.id] = {
      id: p.id, name: p.name, team: p.team, opId: p.opId, isBot: !!p.isBot,
      x: sp.x + ((p.slot || 0) * 2), z: sp.z, yaw: p.team === "ATK" ? -Math.PI / 2 : Math.PI / 2, hp: 100, cooldown: 40
    };
  });

  Object.values(clientConns).forEach(c => c.send({ type: "start", state: gameState }));
  startMatch3DClient(gameState);
}

window.addEventListener("DOMContentLoaded", () => {
  const startBtn = document.getElementById("btn-start");
  if (startBtn) startBtn.addEventListener("click", () => { if (isHost) enterPrepPhase(); });

  document.getElementById("prep-pri").addEventListener("click", () => {
    activeGunSlot = "primary";
    const me = partyPlayers[myId] || Object.values(partyPlayers).at(0);
    renderPrepOps(me ? me.team : "ATK");
  });
  document.getElementById("prep-sec").addEventListener("click", () => {
    activeGunSlot = "secondary";
    const me = partyPlayers[myId] || Object.values(partyPlayers).at(0);
    renderPrepOps(me ? me.team : "ATK");
  });

  document.querySelectorAll(".scope-btn").forEach(btn => btn.addEventListener("click", () => {
    document.querySelectorAll(".scope-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    selectedScopeZoom = parseFloat(btn.dataset.scope) || 1.0;
  }));
});
let chosenMatchMap = "OREGON", chosenLocIdx = 0;

window.onerror = function(msg, url, line) {
  alert("Game Error: " + msg + " (Line " + line + ")");
};

function enterPrepPhase() {
  fillEmptySlotsWithBots();
  if (roundNum === 1) {
    chosenMatchMap = updateVoteCounts();
  }
  Object.values(partyPlayers).forEach(p => {
    p.ready = !!p.isBot;
    if (p.isBot) {
      p.locIdx = 0;
      p.opId = p.team === "ATK" ? "ASH" : "JAGER";
    }
  });

  Object.values(clientConns).forEach(c => c.send({
    type: "prep", players: partyPlayers, map: chosenMatchMap, roundNum, scoreATK, scoreDEF
  }));
  openPrepScreen(chosenMatchMap);
}

function openPrepScreen(mapName) {
  chosenMatchMap = mapName || "OREGON";
  const me = partyPlayers[myId] || Object.values(partyPlayers).at(0);
  const isAtk = me ? me.team === "ATK" : true;
  matchOpId = isAtk ? "ASH" : "JAGER";
  chosenLocIdx = 0;

  document.getElementById("lobby").classList.add("hidden");
  document.getElementById("hud").classList.add("hidden");
  document.getElementById("crosshair").classList.add("hidden");
  document.getElementById("weapon-model").classList.add("hidden");
  document.getElementById("controls").classList.add("hidden");
  document.getElementById("prep-phase").classList.remove("hidden");

  const deployBtn = document.getElementById("btn-confirm-deploy");
  deployBtn.textContent = "CONFIRM & DEPLOY";
  deployBtn.disabled = false;

  const badge = document.getElementById("prep-team-badge");
  badge.textContent = isAtk ? "ATTACKER" : "DEFENDER";
  badge.classList.toggle("def", !isAtk);
  document.getElementById("prep-score-badge").textContent = `RD ${roundNum} (BO${bestOfRounds}) | ATK ${scoreATK} - ${scoreDEF} DEF`;
  document.getElementById("prep-map-badge").textContent = chosenMatchMap;
  document.getElementById("prep-loc-label").textContent = isAtk ? "1. SELECT SPAWN LOCATION" : "1. SELECT BOMB SITE";
  document.getElementById("prep-op-label").textContent = isAtk ? "3. SELECT ATTACKER" : "3. SELECT DEFENDER";

  const mapData = getMapData(chosenMatchMap);
  const locs = isAtk ? mapData.atkSpawns : mapData.defSites;
  document.getElementById("prep-loc-grid").innerHTML = locs.map((l, i) =>
    `<button class="loc-btn ${i === 0 ? "active" : ""}" onclick="pickPrepLoc(${i}, this)">${l.name}</button>`
  ).join("");

  renderPrepOps(isAtk ? "ATK" : "DEF");
}

function pickPrepLoc(idx, btn) {
  chosenLocIdx = idx;
  document.querySelectorAll(".loc-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
}

function renderPrepOps(side) {
  const op = getOperatorById(matchOpId);
  document.getElementById("prep-pri").textContent = `PRI: ${op.primary.name} (${op.primary.dmg}D/${op.primary.mode})`;
  document.getElementById("prep-sec").textContent = `SEC: ${op.secondary.name} (${op.secondary.dmg}D/${op.secondary.mode})`;
  document.getElementById("prep-pri").classList.toggle("active", activeGunSlot === "primary");
  document.getElementById("prep-sec").classList.toggle("active", activeGunSlot === "secondary");

  const sideOps = FULL_ROSTER.filter(o => o.side === side && unlockedOps.includes(o.id));
  document.getElementById("prep-op-grid").innerHTML = sideOps.map(o =>
    `<div class="op-tile ${o.id === matchOpId ? "selected" : ""}" onclick="pickPrepOp('${o.id}', '${side}')">
      <div class="op-tile-name">${o.name}</div>
      <div class="op-tile-side">${o.primary.name}</div>
    </div>`
  ).join("");
}

function pickPrepOp(id, side) {
  matchOpId = id;
  renderPrepOps(side);
}

function confirmDeployNow() {
  const deployBtn = document.getElementById("btn-confirm-deploy");
  if (deployBtn.disabled) return;
  deployBtn.disabled = true;

  const pick = { opId: matchOpId, locIdx: chosenLocIdx || 0, ready: true };
  if (isHost) {
    if (!partyPlayers[myId]) {
      partyPlayers[myId] = { id: myId, name: "PLAYER", team: "ATK", slot: 0, isBot: false };
    }
    Object.assign(partyPlayers[myId], pick);
    Object.values(partyPlayers).forEach(p => {
      if (p.isBot) { p.locIdx = 0; p.ready = true; }
    });
    checkAllDeployed();
  } else if (hostConn) {
    hostConn.send({ type: "deployPick", ...pick });
    deployBtn.textContent = "WAITING FOR TEAM...";
  }
}

function checkAllDeployed() {
  const playersArr = Object.values(partyPlayers);
  if (!playersArr.every(p => p.ready)) return;

  const mapObj = getMapData(chosenMatchMap);
  const defPlayer = playersArr.find(p => p.team === "DEF");
  const defIdx = (defPlayer && typeof defPlayer.locIdx === "number") ? defPlayer.locIdx : 0;
  const bombSite = mapObj.defSites.at(defIdx) || mapObj.defSites.at(0);

  gameState = { started: true, map: chosenMatchMap, players: {}, bullets: [] };
  playersArr.forEach(p => {
    const atkIdx = typeof p.locIdx === "number" ? p.locIdx : 0;
    const sp = p.team === "ATK" ? (mapObj.atkSpawns.at(atkIdx) || mapObj.atkSpawns.at(0)) : bombSite;
    gameState.players[p.id] = {
      id: p.id, name: p.name, team: p.team, opId: p.opId, isBot: !!p.isBot,
      x: sp.x + ((p.slot || 0) * 2), z: sp.z, yaw: p.team === "ATK" ? -Math.PI / 2 : Math.PI / 2, hp: 100, cooldown: 40
    };
  });

  Object.values(clientConns).forEach(c => c.send({ type: "start", state: gameState }));
  startMatch3DClient(gameState);
}

window.addEventListener("DOMContentLoaded", () => {
  const startBtn = document.getElementById("btn-start");
  if (startBtn) startBtn.addEventListener("click", () => { if (isHost) enterPrepPhase(); });

  document.getElementById("prep-pri").addEventListener("click", () => {
    activeGunSlot = "primary";
    const me = partyPlayers[myId] || Object.values(partyPlayers).at(0);
    renderPrepOps(me ? me.team : "ATK");
  });
  document.getElementById("prep-sec").addEventListener("click", () => {
    activeGunSlot = "secondary";
    const me = partyPlayers[myId] || Object.values(partyPlayers).at(0);
    renderPrepOps(me ? me.team : "ATK");
  });

  document.querySelectorAll(".scope-btn").forEach(btn => btn.addEventListener("click", () => {
    document.querySelectorAll(".scope-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    selectedScopeZoom = parseFloat(btn.dataset.scope) || 1.0;
  }));
});
