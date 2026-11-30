const OPERATORS = [
  { id: "ASH", name: "ASH", gun: "R4-C", dmg: 34, mag: 30, ability: "BREACH ROUND", cost: 0, color: "#38bdf8" },
  { id: "JAGER", name: "JÄGER", gun: "416-C", dmg: 36, mag: 25, ability: "ADS SHIELD (+35 HP)", cost: 0, color: "#f97316" },
  { id: "THERMITE", name: "THERMITE", gun: "556XI", dmg: 42, mag: 25, ability: "EXOTHERMIC (HARD BREACH)", cost: 300, color: "#ef4444" },
  { id: "DOC", name: "DOC", gun: "MP5", dmg: 28, mag: 30, ability: "STIM PISTOL (+50 HP)", cost: 400, color: "#22c55e" },
  { id: "KALI", name: "KALI", gun: "CSRX-300", dmg: 95, mag: 5, ability: "LV LANCE BREACH", cost: 600, color: "#a855f7" },
  { id: "VIGIL", name: "VIGIL", gun: "K1A", dmg: 35, mag: 30, ability: "SPEED SURGE", cost: 800, color: "#eab308" }
];

let renown = parseInt(localStorage.getItem("siege_renown"), 10);
if (isNaN(renown)) renown = 500;

let unlockedOps = JSON.parse(localStorage.getItem("siege_unlocked_ops") || '["ASH","JAGER"]');
let selectedOpId = localStorage.getItem("siege_selected_op") || "ASH";

function getSelectedOperator() {
  return OPERATORS.find(o => o.id === selectedOpId) || OPERATORS.at(0);
}

function renderOperatorGrid() {
  document.getElementById("renown-badge").textContent = `RENOWN: ${renown}`;
  const grid = document.getElementById("operator-grid");
  grid.innerHTML = OPERATORS.map(op => {
    const unlocked = unlockedOps.includes(op.id);
    const active = op.id === selectedOpId;
    return `
      <div class="op-card ${active ? "selected" : ""} ${!unlocked ? "locked" : ""}" onclick="selectOrBuyOp('${op.id}')">
        <div class="op-name">${op.name}</div>
        <div class="op-sub">${op.gun} • ${op.ability.split(" ").at(0)}</div>
        <div class="op-cost">${unlocked ? (active ? "EQUIPPED" : "OWNED") : `🔒 ${op.cost} R`}</div>
      </div>
    `;
  }).join("");
}

function selectOrBuyOp(opId) {
  const op = OPERATORS.find(o => o.id === opId);
  if (!op) return;
  if (unlockedOps.includes(opId)) {
    selectedOpId = opId;
    localStorage.setItem("siege_selected_op", opId);
  } else if (renown >= op.cost) {
    renown -= op.cost;
    unlockedOps.push(opId);
    selectedOpId = opId;
    localStorage.setItem("siege_renown", renown);
    localStorage.setItem("siege_unlocked_ops", JSON.stringify(unlockedOps));
    localStorage.setItem("siege_selected_op", opId);
  } else {
    alert(`Need ${op.cost} Renown! Win matches (+150 R) or play (+50 R) to unlock ${op.name}.`);
  }
  renderOperatorGrid();
}

renderOperatorGrid();
