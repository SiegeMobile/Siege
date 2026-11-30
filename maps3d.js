var TILE_3D = 4;

// 0: Floor | 1: Reinforced Concrete | 2: Wooden Door Barricade (Drone can pass underneath!) | 3: Cover Crate | 4: Bomb Site
var MAPS_3D = {
  OREGON: {
    grid: [
      "1111111111111111",
      "1000010000100001",
      "1030020030200401",
      "1000010000100401",
      "1121110300112111",
      "1000020000200001",
      "1030010030100001",
      "1111111111111111"
    ],
    atkSpawns: [
      { name: "JUNKYARD", x: 6, z: 6 },
      { name: "STREET", x: 6, z: 14 },
      { name: "CONSTRUCTION", x: 6, z: 22 }
    ],
    defSites: [
      { name: "2F DORMS", x: 54, z: 10 },
      { name: "1F KITCHEN", x: 54, z: 18 },
      { name: "B LAUNDRY", x: 46, z: 22 }
    ]
  },
  CLUBHOUSE: {
    grid: [
      "1111111111111111",
      "1000002000000001",
      "1033001004400301",
      "1000002004400001",
      "1112111001112111",
      "1000002000000001",
      "1030001003000001",
      "1111111111111111"
    ],
    atkSpawns: [
      { name: "MAIN GATE", x: 6, z: 6 },
      { name: "WAREHOUSE", x: 6, z: 14 },
      { name: "SHIPPING DOCK", x: 6, z: 22 }
    ],
    defSites: [
      { name: "2F CCTV / CASH", x: 42, z: 10 },
      { name: "1F BAR / STOCK", x: 54, z: 14 },
      { name: "B CHURCH", x: 54, z: 22 }
    ]
  },
  BORDER: {
    grid: [
      "1111111111111111",
      "1000200000020001",
      "1030100330010401",
      "1000200000020401",
      "1030100330010001",
      "1000200000020001",
      "1111111111111111"
    ],
    atkSpawns: [
      { name: "WEST VEHICLE", x: 6, z: 6 },
      { name: "EAST VEHICLE", x: 6, z: 14 },
      { name: "VALLEY", x: 6, z: 22 }
    ],
    defSites: [
      { name: "2F ARMORY", x: 54, z: 10 },
      { name: "1F VENTILATION", x: 54, z: 18 },
      { name: "1F CUSTOMS", x: 46, z: 22 }
    ]
  }
};

var ACTIVE_MAP_NAME = "OREGON";
var LEVEL_GRID = [];

function getMapData(mapName) {
  return MAPS_3D[mapName] || MAPS_3D.OREGON;
}

function loadMapGrid(mapName) {
  ACTIVE_MAP_NAME = MAPS_3D[mapName] ? mapName : "OREGON";
  LEVEL_GRID = getMapData(ACTIVE_MAP_NAME).grid.map(r => r.split("").map(Number));
}
loadMapGrid("OREGON");

function isBlocked3D(x, z, isDrone) {
  const c = Math.floor(x / TILE_3D);
  const r = Math.floor(z / TILE_3D);
  if (!LEVEL_GRID[r]) return true;
  const t = LEVEL_GRID[r][c];
  // Drones roll right under wooden door barricades (t === 2)!
  if (isDrone && t === 2) return false;
  return t === 1 || t === 2 || t === 3;
}
