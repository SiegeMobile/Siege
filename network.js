let myMMR = parseInt(localStorage.getItem("siege_lan_mmr"), 10) || 1000;

function getRankLabel(mmr) {
  if (mmr < 1200) return `COPPER (${mmr} MMR)`;
  if (mmr < 1400) return `BRONZE (${mmr} MMR)`;
  if (mmr < 1600) return `SILVER (${mmr} MMR)`;
  if (mmr < 1800) return `GOLD (${mmr} MMR)`;
  if (mmr < 2000) return `PLATINUM (${mmr} MMR)`;
  if (mmr < 2200) return `EMERALD (${mmr} MMR)`;
  if (mmr < 2500) return `DIAMOND (${mmr} MMR)`;
  return `CHAMPION (${mmr} MMR)`;
}
document.getElementById("rank-badge").textContent = `RANK: ${getRankLabel(myMMR)}`;

const PREFIX = "SIEGESCHOOL26-";
let peer = null;
let isHost = false;
let hostConn = null;
let clientConns = {};
let selectedMode = "1v1";
let myId = "";
let partyPlayers = {};
let gameState = { started: false, players: {}, bullets: [] };

document.querySelectorAll(".mode-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".mode-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    selectedMode = btn.dataset.mode;
  });
});

function getMaxPlayers() {
  return selectedMode === "1v1" ? 2 : selectedMode === "2v2" ? 4 : 6;
}

function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  let code = "";
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function getCallsign() {
  const val = document.getElementById("player-name").value.trim();
  return val || `OP-${Math.floor(100 + Math.random() * 900)}`;
}

document.getElementById("btn-host").addEventListener("click", () => {
  const code = generateRoomCode();
  isHost = true;
  peer = new Peer(PREFIX + code);

  peer.on("open", (id) => {
    myId = id;
    document.getElementById("party-panel").classList.remove("hidden");
    document.getElementById("room-code").textContent = code;
    document.getElementById("btn-start").classList.remove("hidden");
    partyPlayers[myId] = { id: myId, name: getCallsign(), team: "ATK", slot: 0 };
    renderPartyList();
  });

  peer.on("connection", (conn) => {
    conn.on("open", () => {
      const count = Object.keys(partyPlayers).length;
      if (count >= getMaxPlayers()) return conn.send({ type: "full" });
      clientConns[conn.peer] = conn;
      const team = count % 2 === 0 ? "ATK" : "DEF";
      const slot = Math.floor(count / 2);

      conn.on("data", (data) => handleHostData(conn.peer, data, team, slot));
      conn.on("close", () => {
        delete clientConns[conn.peer];
        delete partyPlayers[conn.peer];
        broadcastLobby();
      });
    });
  });
});

document.getElementById("btn-join").addEventListener("click", () => {
  const code = document.getElementById("join-code").value.trim().toUpperCase();
  if (code.length !== 4) return alert("Enter a 4-letter Party Code.");

  isHost = false;
  peer = new Peer();

  peer.on("open", (id) => {
    myId = id;
    hostConn = peer.connect(PREFIX + code);

    hostConn.on("open", () => {
      document.getElementById("party-panel").classList.remove("hidden");
      document.getElementById("room-code").textContent = code;
      hostConn.send({ type: "join", name: getCallsign() });
    });

    hostConn.on("data", (data) => {
      if (data.type === "full") alert("Party is full!");
      else if (data.type === "lobby") {
        partyPlayers = data.players;
        selectedMode = data.mode;
        renderPartyList();
      } else if (data.type === "start") startMatchClient(data.state);
      else if (data.type === "state") {
        gameState = data.state;
        updateHUD();
      } else if (data.type === "tile") LEVEL_MAP[data.r][data.c] = data.val;
      else if (data.type === "gameover") finishMatch(data.winner);
    });
  });
});

function broadcastLobby() {
  renderPartyList();
  Object.values(clientConns).forEach(c => {
    c.send({ type: "lobby", players: partyPlayers, mode: selectedMode });
  });
}

function renderPartyList() {
  const list = document.getElementById("player-list");
  const entries = Object.values(partyPlayers);
  list.innerHTML = entries.map(p => `<div>[${p.team}] <strong>${p.name}</strong></div>`).join("");
  document.getElementById("lobby-status").textContent =
    `${entries.length} / ${getMaxPlayers()} Players Ready (${selectedMode})`;
}
// --- PLAY VS BOTS (OFFLINE / INSTANT START) ---
document.getElementById("btn-bots").addEventListener("click", () => {
  isHost = true;
  myId = "PLAYER_LOCAL";
  partyPlayers = {};
  partyPlayers[myId] = { id: myId, name: getCallsign(), team: "ATK", slot: 0, isBot: false };
  fillEmptySlotsWithBots();
  document.getElementById("btn-start").click();
});

function fillEmptySlotsWithBots() {
  const max = getMaxPlayers();
  const botNames = ["BOT-ASH", "BOT-JAGER", "BOT-SLEDGE", "BOT-MUTE", "BOT-THERMITE"];
  let botIdx = 0;

  while (Object.keys(partyPlayers).length < max) {
    const count = Object.keys(partyPlayers).length;
    const team = count % 2 === 0 ? "ATK" : "DEF";
    const slot = Math.floor(count / 2);
    const botId = "BOT_" + count;
    partyPlayers[botId] = {
      id: botId,
      name: botNames[botIdx++ % botNames.length],
      team,
      slot,
      isBot: true
    };
  }
}
