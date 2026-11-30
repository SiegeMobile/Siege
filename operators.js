function buildWeapon(name, isSecondary) {
  if (name.includes("CSRX") || name.includes("OTs")) return { name, dmg: 95, mag: 5, reserve: 25, mode: "SEMI", rate: 750 };
  if (name.includes("MK 14") || name.includes("417")) return { name, dmg: 60, mag: 20, reserve: 100, mode: "SEMI", rate: 220 };
  if (name.includes("DP27") || name.includes("ALDA") || name.includes("T-95") || name.includes("G8A1")) return { name, dmg: 32, mag: 70, reserve: 210, mode: "AUTO", rate: 110 };
  if (name.includes("VECTOR") || name.includes("SCORPION") || name.includes("P90")) return { name, dmg: 24, mag: 40, reserve: 160, mode: "AUTO", rate: 75 };
  if (name.includes("MP5") || name.includes("MP7") || name.includes("UMP") || name.includes("MPX") || name.includes("9x19")) return { name, dmg: 29, mag: 30, reserve: 150, mode: "AUTO", rate: 95 };
  if (name.includes("SMG") || name.includes("BEARING") || name.includes("C75") || name.includes("SPSMG9") || name.includes("GLOCK")) return { name, dmg: 25, mag: 22, reserve: 88, mode: "AUTO", rate: 80 };
  if (name.includes("D-50") || name.includes(".44") || name.includes("BAILIFF")) return { name, dmg: 68, mag: 7, reserve: 35, mode: "SEMI", rate: 300 };
  if (isSecondary) return { name, dmg: 42, mag: 15, reserve: 60, mode: "SEMI", rate: 180 };
  return { name, dmg: 38, mag: 30, reserve: 150, mode: "AUTO", rate: 105 };
}

const FULL_ROSTER = [
  ["STRIKER","ATK","M4","5.7 USG","BREACH",0],["SLEDGE","ATK","L85A2","P226","HAMMER",0],
  ["THATCHER","ATK","AR33","P226","EMP",0],["ASH","ATK","R4-C","5.7 USG","BREACH ROUND",0],
  ["THERMITE","ATK","556XI","M45","EXOTHERMIC",200],["TWITCH","ATK","F2","P9","SHOCK DRONE",200],
  ["MONTAGNE","ATK","LE ROC","P9","SHIELD",200],["GLAZ","ATK","OTs-03","PMM","THERMAL",200],
  ["FUZE","ATK","AK-12","PMM","CLUSTER",250],["BLITZ","ATK","G52","P12","FLASH SHIELD",250],
  ["IQ","ATK","552 COMMANDO","P12","SCANNER",250],["BUCK","ATK","C8-SFW","MK1","SKELETON KEY",300],
  ["BLACKBEARD","ATK","MK17","D-50","RIFLE SHIELD",300],["CAPITAO","ATK","PARA-308","PRB92","TACTICAL BOW",300],
  ["HIBANA","ATK","TYPE-89","BEARING 9","X-KAIROS",350],["JACKAL","ATK","C7E","ITA12S","EYENOX",350],
  ["YING","ATK","T-95 LSW","Q-929","CANDELA",350],["ZOFIA","ATK","M762","RG15","LIFELINE",400],
  ["DOKKAEBI","ATK","MK 14","SMG-12","LOGIC BOMB",400],["LION","ATK","V308","P9","EE-ONE-D",400],
  ["FINKA","ATK","SPEAR .308","PMM","ADRENAL SURGE",450],["MAVERICK","ATK","M4","1911","TORCH",450],
  ["NOMAD","ATK","AK-74M","PRB92","AIRJAB",450],["GRIDLOCK","ATK","F90","SUPER SHORTY","TRAX",500],
  ["NOKK","ATK","FMG-9","5.7 USG","HEL",500],["AMARU","ATK","G8A1","SMG-11","GARRA HOOK",500],
  ["KALI","ATK","CSRX-300","SPSMG9","LV LANCE",550],["IANA","ATK","ARX200","MK1","GEMINI",550],
  ["ACE","ATK","AK-12","P9","S.E.L.M.A.",600],["ZERO","ATK","SC3000K","5.7 USG","ARGUS CAM",600],
  ["FLORES","ATK","AR33","GSH-18","RATERO",600],["OSA","ATK","556XI","PMM","TALON SHIELD",650],
  ["SENS","ATK","POF-9","SDP 9MM","R.O.U.",650],["GRIM","ATK","552 COMMANDO","P229","KAWAN HIVE",700],
  ["BRAVA","ATK","PARA-308","SUPER SHORTY","KLUDGE",700],["RAM","ATK","R4-C","MK1","BU-GI",750],
  ["DEIMOS","ATK","AK-74M",".44 VENDETTA","DEATHMARK",800],["RAUORA","ATK","417","GSH-18","D.O.M. PANEL",850],
  ["SOLID SNAKE","ATK","FAMAS G2","TACIT .45","SOLITON RADAR",1000],
  ["SENTRY","DEF","COMMANDO 9","C75 AUTO","REINFORCE",0],["SMOKE","DEF","FMG-9","SMG-11","GAS GRENADE",0],
  ["MUTE","DEF","MP5K","SMG-11","JAMMER",0],["CASTLE","DEF","UMP45","5.7 USG","ARMOR PANEL",200],
  ["PULSE","DEF","UMP45","M45","HEARTBEAT",200],["DOC","DEF","MP5","P9","STIM PISTOL",0],
  ["ROOK","DEF","MP5","P9","ARMOR PACK",200],["KAPKAN","DEF","9x19VSN","PMM","EDD TRAP",200],
  ["TACHANKA","DEF","DP27","PMM","SHUMIKHA",250],["JAGER","DEF","416-C","P12","ADS",0],
  ["BANDIT","DEF","MP7","P12","SHOCK WIRE",250],["FROST","DEF","9MM C1","MK1","WELCOME MAT",250],
  ["VALKYRIE","DEF","MPX","D-50","BLACK EYE",300],["CAVEIRA","DEF","M12","LUISON","SILENT STEP",300],
  ["ECHO","DEF","MP5SD","BEARING 9","YOKAI",300],["MIRA","DEF","VECTOR .45","ITA12S","BLACK MIRROR",350],
  ["LESION","DEF","T-5 SMG","Q-929","GU MINE",350],["ELA","DEF","SCORPION","RG15","GRZMOT",350],
  ["VIGIL","DEF","K1A","SMG-12","ERC-7",400],["MAESTRO","DEF","ALDA 5.56","BAILIFF","EVIL EYE",400],
  ["ALIBI","DEF","MX4 STORM","BAILIFF","PRISMA",400],["CLASH","DEF","CCE SHIELD","SPSMG9","TASER",450],
  ["KAID","DEF","AUG A3",".44 MAG","ELECTROCLAW",450],["MOZZIE","DEF","COMMANDO 9","SDP 9MM","PEST",450],
  ["WARDEN","DEF","MPX","SMG-12","GLANCE",500],["GOYO","DEF","VECTOR .45","P229","VOLCAN",500],
  ["WAMAI","DEF","AUG A2","P12","MAG-NET",550],["ORYX","DEF","T-5 SMG","BAILIFF","REMAH DASH",550],
  ["MELUSI","DEF","MP5","RG15","BANSHEE",600],["ARUNI","DEF","P10 RONI","PRB92","SURYA GATE",600],
  ["THUNDERBIRD","DEF","SPEAR .308","BEARING 9","KONA",650],["THORN","DEF","UZK50GI","1911","RAZORBLOOM",650],
  ["AZAMI","DEF","9x19VSN","D-50","KIBA BARRIER",700],["SOLIS","DEF","P90","SMG-11","SPEC-IO",750],
  ["FENRIR","DEF","MP7","5.7 USG","F-NATT",800],["TUBARAO","DEF","MPX","P226","ZOTO",800],
  ["SKOPOS","DEF","PCX-33","P229","V10 SHELL",850],["DENARI","DEF","FMG-9","GLOCK 18C","T.R.I.P.",900],
  ["NOOR","DEF","COMMANDO 9","1911","HORUS LANCE",950]
].map(([name, side, pri, sec, ability, cost]) => ({
  id: name.replace(/\s+/g, "_"), name, side, ability, cost,
  primary: buildWeapon(pri, false),
  secondary: buildWeapon(sec, true)
}));

let renown = parseInt(localStorage.getItem("siege_renown"), 10);
if (isNaN(renown)) renown = 1000;
let unlockedOps = JSON.parse(localStorage.getItem("siege_unlocked_ops") || '["STRIKER","SLEDGE","THATCHER","ASH","SENTRY","SMOKE","MUTE","DOC","JAGER"]');
let inspectOpId = "ASH", matchOpId = "ASH", activeGunSlot = "primary", sideFilter = "ALL";
let selectedScopeZoom = 1.0;

function getOperatorById(id) { return FULL_ROSTER.find(o => o.id === id) || FULL_ROSTER.at(3); }
function getEquippedWeapon(op) { return activeGunSlot === "secondary" ? op.secondary : op.primary; }

function renderStoreModal() {
  const op = getOperatorById(inspectOpId);
  const owned = unlockedOps.includes(op.id);
  document.getElementById("lo-name").textContent = `${op.name} [${op.side}]`;
  document.getElementById("lo-ability").textContent = op.ability;
  document.getElementById("lo-weapons").textContent =
    `PRI: ${op.primary.name} (${op.primary.dmg} DMG, ${op.primary.mode}) | SEC: ${op.secondary.name} (${op.secondary.dmg} DMG, ${op.secondary.mode})`;
  const uBtn = document.getElementById("btn-unlock-op");
  uBtn.classList.toggle("hidden", owned);
  if (!owned) uBtn.textContent = `UNLOCK ${op.name} (${op.cost} RENOWN)`;

  const list = sideFilter === "ALL" ? FULL_ROSTER : FULL_ROSTER.filter(o => o.side === sideFilter);
  document.getElementById("all-ops-grid").innerHTML = list.map(o => {
    const isOwned = unlockedOps.includes(o.id);
    return `<div class="op-tile ${o.id === inspectOpId ? "selected" : ""} ${!isOwned ? "locked" : ""}" onclick="inspectStoreOp('${o.id}')">
      <div class="op-tile-name">${o.name}</div>
      <div class="op-tile-side">${o.side} • ${o.primary.name}</div>
      <div class="op-tile-cost">${isOwned ? "UNLOCKED" : `🔒 ${o.cost} R`}</div>
    </div>`;
  }).join("");
}

function inspectStoreOp(id) { inspectOpId = id; renderStoreModal(); }

window.addEventListener("DOMContentLoaded", () => {
  document.getElementById("renown-badge").textContent = `RENOWN: ${renown}`;
  document.getElementById("btn-open-ops").addEventListener("click", () => { document.getElementById("ops-modal").classList.remove("hidden"); renderStoreModal(); });
  document.getElementById("btn-close-ops").addEventListener("click", () => { document.getElementById("ops-modal").classList.add("hidden"); });
  document.getElementById("btn-unlock-op").addEventListener("click", () => {
    const op = getOperatorById(inspectOpId);
    if (renown < op.cost) return alert(`Need ${op.cost} Renown!`);
    renown -= op.cost; unlockedOps.push(op.id);
    localStorage.setItem("siege_renown", renown); localStorage.setItem("siege_unlocked_ops", JSON.stringify(unlockedOps));
    document.getElementById("renown-badge").textContent = `RENOWN: ${renown}`;
    renderStoreModal();
  });
  document.querySelectorAll(".filter-btn").forEach(btn => btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active"); sideFilter = btn.dataset.side; renderStoreModal();
  }));
});
