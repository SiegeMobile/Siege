let chosenMatchMap = "OREGON", chosenLocIdx = 0;

function enterPrepPhase() {
  fillEmptySlotsWithBots();
  chosenMatchMap = updateVoteCounts();
  Object.values(clientConns).forEach(c => c.send({ type: "prep", players: partyPlayers, map: chosenMatchMap }));
  openPrepScreen(chosenMatchMap);
}

document.getElementById("btn-start").addEventListener("click", () => { if (isHost) enterPrepPhase(); });

function openPrepScreen(mapName) {
  chosenMatchMap = mapName;
  const me = partyPlayers[myId] || Object.values(partyPlayers).at(0);
  const isAtk = me.team === "ATK";
  matchOpId = isAtk ? "ASH" : "JAGER";
  chosenLocIdx = 0;

  document.getElementById("lobby").classList.add("hidden");
  document.getElementById("prep-phase").classList.remove("hidden");
  const badge = document.getElementById("prep-team-badge");
  badge.textContent = isAtk ? "ATTACKER" : "DEFENDER";
  badge.classList.toggle("def", !isAtk);
  document.getElementById("prep-map-badge").textContent = mapName;
  document.getElementById("prep-loc-label").textContent = isAtk ? "1. SELECT SPAWN LOCATION" : "1. SELECT BOMB SITE";
  document.getElementById("prep-op-label").textContent = isAtk ? "2. SELECT ATTACKER & GUN" : "2. SELECT DEFENDER & GUN";

  const locs = isAtk ? getMapData(mapName).atkSpawns : getMapData(mapName).defSites;
  document.getElementById("prep-loc-grid").innerHTML = locs.map((l, i) =>
    `<button class="loc-btn ${i === 0 ? "active" : ""}" onclick="pickPrepLoc(${i}, this)">${l.name}</button>`
  ).join("");

  renderPrepOps(me.team);
}

function pickPrepLoc(idx, btn) {
  chosenLocIdx = idx;
  document.querySelectorAll(".loc-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
}

function renderPrepOps(side) {
  const op = getOperatorById(matchOpId);
  document.getElementById("prep-pri").textContent = `PRI: ${op.primary.name}`;
  document.getElementById("prep-sec").textContent = `SEC: ${op.secondary.name}`;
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

function pickPrepOp(id, side) { matchOpId = id; renderPrepOps(side); }
document.getElementById("prep-pri").addEventListener("click", () => { activeGunSlot = "primary"; renderPrepOps(partyPlayers[myId].team); });
document.getElementById("prep-sec").addEventListener("click", () => { activeGunSlot = "secondary"; renderPrepOps(partyPlayers[myId].team); });

document.getElementById("btn-confirm-deploy").addEventListener("click", () => {
  const pick = { opId: matchOpId, locIdx: chosenLocIdx, ready: true };
  if (isHost) {
    Object.assign(partyPlayers[myId], pick);
    Object.values(partyPlayers).forEach(p => { if (p.isBot) { p.locIdx = 0; p.ready = true; } });
    checkAllDeployed();
  } else if (hostConn) {
    hostConn.send({ type: "deployPick", ...pick });
    document.getElementById("btn-confirm-deploy").textContent = "WAITING FOR TEAM...";
  }
});

function checkAllDeployed() {
  if (!Object.values(partyPlayers).every(p => p.ready)) return;
  const mapObj = getMapData(chosenMatchMap);
  const defPlayer = Object.values(partyPlayers).find(p => p.team === "DEF");
  const bombSite = mapObj.defSites[defPlayer ? defPlayer.locIdx : 0] || mapObj.defSites.at(0);

  gameState = { started: true, map: chosenMatchMap, players: {}, bullets: [] };
  Object.values(partyPlayers).forEach(p => {
    const sp = p.team === "ATK" ? (mapObj.atkSpawns[p.locIdx] || mapObj.atkSpawns.at(0)) : bombSite;
    gameState.players[p.id] = {
      id: p.id, name: p.name, team: p.team, opId: p.opId, isBot: !!p.isBot,
      x: sp.x + (p.slot * 2), z: sp.z, yaw: p.team === "ATK" ? -Math.PI / 2 : Math.PI / 2, hp: 100, cooldown: 40
    };
  });
  Object.values(clientConns).forEach(c => c.send({ type: "start", state: gameState }));
  startMatch3DClient(gameState);
}
