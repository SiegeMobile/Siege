const TILE_3D = 4; // 4 meters per grid tile

// 0: Floor | 1: Concrete Wall | 2: Soft Wood Breach Wall | 3: Tactical Cover Crate | 4: Bomb Site
const MAPS_3D = {
  OREGON: [
    "1111111111111111",
    "1000010000100001",
    "1030020030200401",
    "1000010000100401",
    "1121110300112111",
    "1000020000200001",
    "1030010030100001",
    "1111111111111111"
  ],
  CLUBHOUSE: [
    "1111111111111111",
    "1000002000000001",
    "1033001004400301",
    "1000002004400001",
    "1112111001112111",
    "1000002000000001",
    "1030001003000001",
    "1111111111111111"
  ],
  BORDER: [
    "1111111111111111",
    "1000200000020001",
    "1030100330010401",
    "1000200000020401",
    "1030100330010001",
    "1000200000020001",
    "1111111111111111"
  ]
};

let ACTIVE_MAP_NAME = "OREGON";
let LEVEL_GRID = [];

function loadMapGrid(mapName) {
  ACTIVE_MAP_NAME = MAPS_3D[mapName] ? mapName : "OREGON";
  LEVEL_GRID = MAPS_3D[ACTIVE_MAP_NAME].map(r => r.split("").map(Number));
}
loadMapGrid("OREGON");

function isBlocked3D(x, z) {
  const c = Math.floor(x / TILE_3D);
  const r = Math.floor(z / TILE_3D);
  if (!LEVEL_GRID[r]) return true;
  const t = LEVEL_GRID[r][c];
  return t === 1 || t === 2 || t === 3;
}

const SPAWNS_3D = {
  ATK: [{ x: 6, z: 6 }, { x: 6, z: 14 }, { x: 6, z: 22 }],
  DEF: [{ x: 54, z: 6 }, { x: 54, z: 14 }, { x: 54, z: 22 }]
};
