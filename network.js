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
let peer = null, isHost = false, hostConn = null, clientConns = {};
let selectedMode = "1v1 RANKED", isFriendly = false, myId = "";
let partyPlayers = {};
let gameState = { started: false, players: {}, bullets: [] };

function getMaxPlayers() {
  if (selectedMode.includes("2v2")) return 4;
  if (selectedMode.includes("3v3")) return 6;
  return 2;
}

function getCallsign() {
  return document.getElementById("player-name").value.trim() || `OP-${Math.floor(100 + Math.random() * 900)}`;
}

// Host helper for 1v1 Ranked, 1v1 Friendly, 2v2 Party, 3v3 Party
function hostRoom(modeLabel, friendly) {
  selectedMode = modeLabel;
  isFriendly = friendly;
  isHost = true;
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  let code = "";
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];

  if (peer) peer.destroy();
  peer = new Peer(PREFIX + code);

  peer.on("open", (id) => {
    myId = id;
    partyPlayers = { [myId]: { id: myId, name: getCallsign(), team: "ATK", slot: 0, isBot: false } };
    document.getElementById("party-panel").classList.remove("hidden");
    document.getElementById("lobby-mode-tag").textContent = modeLabel;
    document.getElementById("room-code").textContent = code;
    document.getElementById("btn-start").classList.remove("hidden");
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
}

// Separate Mode Button Listeners
document.getElementById("btn-bots").addEventListener("click", () => {
  selectedMode = "VS BOTS";
  isFriendly = true;
  isHost = true;
  myId = "PLAYER_LOCAL";
  partyPlayers = { [myId]: { id: myId, name: getCallsign(), team: "ATK", slot: 0, isBot: false } };
  fillEmptySlotsWithBots();
  document.getElementById("btn-start").click();
});

document.getElementById("btn-1v1-ranked").addEventListener("click", () => hostRoom("1v1 RANKED", false));
document.getElementById("btn-1v1-friendly").addEventListener("click", () => hostRoom("1v1 FRIENDLY", true));
document.getElementById("btn-2v2").addEventListener("click", () => hostRoom("2v2 PARTY", false));
document.getElementById("btn-3v3").addEventListener("click", () => hostRoom("3v3 PARTY", false));

// Join Any Party Code
document.getElementById("btn-join").addEventListener("click", () => {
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
      hostConn.send({ type: "join", name: getCallsign() });
    });

    hostConn.on("data", (data) => {
      if (data.type === "full") alert("Party is full!");
      else if (data.type === "lobby") {
        partyPlayers = data.players;
        selectedMode = data.mode;
        isFriendly = data.friendly;
        document.getElementById("lobby-mode-tag").textContent = selectedMode;
        renderPartyList();
      } else if (data.type === "start") startMatchClient(data.state);
      else if (data.type === "state") { gameState = data.state; updateHUD(); }
      else if (data.type === "tile") LEVEL_MAP[data.r][data.c] = data.val;
      else if (data.type === "gameover") finishMatch(data.winner);
    });
  });
});

function broadcastLobby() {
  renderPartyList();
  Object.values(clientConns).forEach(c => {
    c.send({ type: "lobby", players: partyPlayers, mode: selectedMode, friendly: isFriendly });
  });
}

function renderPartyList() {
  const entries = Object.values(partyPlayers);
  document.getElementById("player-list").innerHTML =
    entries.map(p => `<div>[${p.team}] <strong>${p.name}</strong></div>`).join("");
  document.getElementById("lobby-status").textContent =
    `${entries.length} / ${getMaxPlayers()} Players Ready (${selectedMode})`;
}

function fillEmptySlotsWithBots() {
  const max = getMaxPlayers();
  const botNames = ["BOT-ASH", "BOT-JAGER", "BOT-SLEDGE", "BOT-MUTE", "BOT-THERMITE"];
  let idx = 0;
  while (Object.keys(partyPlayers).length < max) {
    const count = Object.keys(partyPlayers).length;
    partyPlayers["BOT_" + count] = {
      id: "BOT_" + count,
      name: botNames[idx++ % botNames.length],
      team: count % 2 === 0 ? "ATK" : "DEF",
      slot: Math.floor(count / 2),
      isBot: true
    };
  }
}
