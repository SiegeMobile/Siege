const TILE_SIZE = 48;

// 0: Floor | 1: Reinforced Wall | 2: Soft Breach Wall | 3: Bomb Objective
const BASE_MAP = [
  "111111111111111111",
  "100001000000100001",
  "100002001100203301",
  "100001001100103301",
  "112111000000112111",
  "100002000000200001",
  "100001001100100001",
  "100002001100200001",
  "111111111111111111"
];

let LEVEL_MAP = [];

function resetMap() {
  LEVEL_MAP = BASE_MAP.map(row => row.split("").map(Number));
}
resetMap();

function isSolid(tile) {
  return tile === 1 || tile === 2;
}

// Spawn coordinates for up to 3v3
const SPAWNS = {
  ATK: [
    { x: 96, y: 120 },
    { x: 96, y: 216 },
    { x: 96, y: 312 }
  ],
  DEF: [
    { x: 740, y: 120 },
    { x: 740, y: 216 },
    { x: 740, y: 312 }
  ]
};
