let myMMR = parseInt(localStorage.getItem("siege_lan_mmr"), 10) || 1000;

function getRankLabel(mmr) {
  if (mmr < 1200) return `COPPER (${mmr} MMR)`;
  if (mmr < 1400) return `BRONZE (${mmr} MMR)`;
  if (mmr < 1600) return `SILVER (${mmr} MMR)`;
  if (mmr < 1800) return `GOLD (${mmr} MMR)`;
  if (mmr < 2000) return `PLATINUM (${mmr} MMR)`;
  if (mmr < 2500) return `DIAMOND (${mmr} MMR)`;
  return `CHAMPION (${mmr} MMR)`;
}

const PREFIX = "SIEGE3D26-";
let peer = null, isHost = false, hostConn = null, clientConns = {};
let matchType = "RANKED"; // "BOTS", "RANKED", "UNRANKED", "FRIENDLY"
let teamSize = 1; // 1 = 1v1, 2 = 2v2, 3 = 3v3
let bestOfRounds = 3;
let roundNum = 1, scoreATK = 0, scoreDEF = 0;
let myId = "", myMapVote = "OREGON";
let partyPlayers = {};
let gameState = { started: false, map: "OREGON", players: {}, bullets: [] };

function bindTap(id, fn) {
  const el = document.getElementById(id);
  if (el) el.addEventListener("click", fn);
}

function updateVoteCounts() {
  const counts = { OREGON: 0, CLUBHOUSE: 0, BORDER: 0 };
  const list = Object.values(partyPlayers);
  if (list.length === 0) counts[myMapVote] = 1;
  else list.forEach(p => { if (counts[p.vote] !== undefined) counts[p.vote]++; });
  Object.keys(counts).forEach(m => { const el = document.getElementById("v-" + m); if (el) el.textContent = counts[m]; });
  let winner = myMapVote, max = -1;
  Object.entries(counts).forEach(([m, c]) => { if (c > max) { max = c; winner = m; } });
  return winner;
}

function getMaxPlayers() { return teamSize * 2; }
function getCallsign() { return document.getElementById("player-name").value.trim() || `OP-${Math.floor(100 + Math.random() * 900)}`; }

function hostOnlineMatch(type, bo) {
  matchType = type;
  bestOfRounds = bo;
  roundNum = 1; scoreATK = 0; scoreDEF = 0;
  isHost = true;
  let code = "";
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  if (peer) peer.destroy();
  peer = new Peer(PREFIX + code);

  peer.on("open", (id) => {
    myId = id;
    partyPlayers = { [myId]: { id: myId, name: getCallsign(), team: "ATK", slot: 0, opId: "ASH", vote: myMapVote, isBot: false } };
    document.getElementById("party-panel").classList.remove("hidden");
    document.getElementById("lobby-mode-tag").textContent = `${teamSize}v${teamSize} ${type} (BO${bo})`;
    document.getElementById("room-code").textContent = code;
    document.getElementById("btn-start").classList.remove("hidden");
    broadcastLobby();
  });

  peer.on("connection", (conn) => conn.on("open", () => {
    const count = Object.keys(partyPlayers).length;
    if (count >= getMaxPlayers()) return conn.send({ type: "full" });
    clientConns[conn.peer] = conn;
    const team = count % 2 === 0 ? "ATK" : "DEF", slot = Math.floor(count / 2);
    conn.on("data", (data) => handleHostData(conn.peer, data, team, slot));
    conn.on("close", () => { delete clientConns[conn.peer]; delete partyPlayers[conn.peer]; broadcastLobby(); });
  }));
}

function broadcastLobby() {
  renderPartyList();
  Object.values(clientConns).forEach(c => c.send({
    type: "lobby", players: partyPlayers, matchType, teamSize, bestOfRounds
  }));
}

function renderPartyList() {
  updateVoteCounts();
  const entries = Object.values(partyPlayers);
  document.getElementById("player-list").innerHTML = entries.map(p => `<div>[${p.team}] <strong>${p.name}</strong></div>`).join("");
  document.getElementById("lobby-status").textContent = `${entries.length} / ${getMaxPlayers()} Ready (Empty spots auto-fill with bots)`;
}

function fillEmptySlotsWithBots() {
  const max = getMaxPlayers();
  while (Object.keys(partyPlayers).length < max) {
    const count = Object.keys(partyPlayers).length;
    const team = count % 2 === 0 ? "ATK" : "DEF";
    const opId = team === "ATK" ? "ASH" : "JAGER";
    partyPlayers["BOT_" + count] = {
      id: "BOT_" + count, name: `BOT-${opId}`, team, slot: Math.floor(count / 2), opId, vote: myMapVote, isBot: true
    };
  }
}

window.addEventListener("DOMContentLoaded", () => {
  document.getElementById("rank-badge").textContent = getRankLabel(myMMR);

  document.querySelectorAll(".vote-btn").forEach(btn => btn.addEventListener("click", () => {
    document.querySelectorAll(".vote-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    myMapVote = btn.dataset.map;
    if (isHost && partyPlayers[myId]) { partyPlayers[myId].vote = myMapVote; broadcastLobby(); }
    else if (hostConn) hostConn.send({ type: "vote", map: myMapVote });
    else updateVoteCounts();
  }));

  document.querySelectorAll(".size-btn").forEach(btn => btn.addEventListener("click", () => {
    document.querySelectorAll(".size-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    teamSize = parseInt(btn.dataset.size, 10) || 1;
    if (isHost) broadcastLobby();
  }));

  document.querySelectorAll(".bo-btn").forEach(btn => btn.addEventListener("click", () => {
    document.querySelectorAll(".bo-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    bestOfRounds = parseInt(btn.dataset.bo, 10) || 3;
  }));

  bindTap("btn-bots", () => {
    matchType = "BOTS"; bestOfRounds = 3; roundNum = 1; scoreATK = 0; scoreDEF = 0;
    isHost = true; myId = "PLAYER_LOCAL";
    const mySide = Math.random() < 0.5 ? "ATK" : "DEF";
    partyPlayers = {
      [myId]: { id: myId, name: getCallsign(), team: mySide, slot: 0, opId: mySide === "ATK" ? "ASH" : "JAGER", vote: myMapVote, isBot: false }
    };
    enterPrepPhase();
  });

  bindTap("btn-ranked", () => { document.getElementById("friendly-opts").classList.add("hidden"); hostOnlineMatch("RANKED", 3); });
  bindTap("btn-unranked", () => { document.getElementById("friendly-opts").classList.add("hidden"); hostOnlineMatch("UNRANKED", 3); });
  bindTap("btn-friendly", () => {
    document.getElementById("friendly-opts").classList.remove("hidden");
    hostOnlineMatch("FRIENDLY", bestOfRounds);
  });

  bindTap("btn-join", () => {
    const code = document.getElementById("join-code").value.trim().toUpperCase();
    if (code.length !== 4) return alert("Enter a 4-letter Party Code.");
    isHost = false;
    if (peer) peer.destroy();
    peer = new Peer();

    peer.on("open", (id) => {
      myId = id;
      hostConn = peer.connect(PREFIX + code);
      hostConn.on("open", () => {
        document.getElementById("party-panel").classList.remove("hidden");
        document.getElementById("room-code").textContent = code;
        hostConn.send({ type: "join", name: getCallsign(), vote: myMapVote });
      });
      hostConn.on("data", (data) => {
        if (data.type === "full") alert("Party is full!");
        else if (data.type === "lobby") {
          partyPlayers = data.players; matchType = data.matchType; teamSize = data.teamSize; bestOfRounds = data.bestOfRounds;
          document.getElementById("lobby-mode-tag").textContent = `${teamSize}v${teamSize} ${matchType} (BO${bestOfRounds})`;
          renderPartyList();
        } else if (data.type === "prep") {
          partyPlayers = data.players; roundNum = data.roundNum; scoreATK = data.scoreATK; scoreDEF = data.scoreDEF;
          openPrepScreen(data.map);
        } else if (data.type === "start") startMatch3DClient(data.state);
        else if (data.type === "state") { gameState = data.state; updateHUD3D(); }
        else if (data.type === "destroyWall") removeWallMesh(data.r, data.c);
        else if (data.type === "matchover") finishMatch3D(data.winnerTeam);
      });
    });
  });
});
