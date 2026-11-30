const TILE_SIZE = 48;

// 0: Floor | 1: Reinforced Wall | 2: Soft Breachable Wall | 3: Objective
const LEVEL_MAP = [,
 ,
 ,
 ,
 ,
 ,
 ,
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
];

function isSolid(tile) {
  return tile === 1 || tile === 2;
}
