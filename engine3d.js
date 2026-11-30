let scene, camera, renderer;
let wallMeshes = {}, playerMeshes = {};
let joyVec = { x: 0, z: 0 }, yaw = 0, lastTouchX = null;
let myAmmo = 30, myReserve = 150, abilityReady = true, isADS = false;

function initThree() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1120);
  scene.fog = new THREE.Fog(0x0b1120, 12, 55);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100);
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);

  const container = document.getElementById("game3d");
  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 1.1));
  const dir = new THREE.DirectionalLight(0xffffff, 0.7);
  dir.position.set(20, 40, 20);
  scene.add(dir);
}

function build3DMap(mapName) {
  initThree();
  loadMapGrid(mapName);
  wallMeshes = {};
  playerMeshes = {};

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(32, 0, 16);
  scene.add(floor);

  const wallGeo = new THREE.BoxGeometry(TILE_3D, 3.6, TILE_3D);
  const coverGeo = new THREE.BoxGeometry(TILE_3D * 0.85, 1.3, TILE_3D * 0.85);

  for (let r = 0; r < LEVEL_GRID.length; r++) {
    for (let c = 0; c < LEVEL_GRID[r].length; c++) {
      const t = LEVEL_GRID[r][c];
      const x = c * TILE_3D + TILE_3D / 2, z = r * TILE_3D + TILE_3D / 2;

      if (t === 1 || t === 2) {
        const mesh = new THREE.Mesh(wallGeo, new THREE.MeshStandardMaterial({ color: t === 1 ? 0x475569 : 0xb45309 }));
        mesh.position.set(x, 1.8, z);
        scene.add(mesh);
        wallMeshes[`${r}_${c}`] = mesh;
      } else if (t === 3) {
        const mesh = new THREE.Mesh(coverGeo, new THREE.MeshStandardMaterial({ color: 0x334155 }));
        mesh.position.set(x, 0.65, z);
        scene.add(mesh);
      } else if (t === 4) {
        const bomb = new THREE.Mesh(
          new THREE.CylinderGeometry(0.8, 0.8, 1.6, 12),
          new THREE.MeshStandardMaterial({ color: 0xeab308, emissive: 0x713f12 })
        );
        bomb.position.set(x, 0.8, z);
        scene.add(bomb);
      }
    }
  }
}

function removeWallMesh(r, c) {
  if (LEVEL_GRID[r]) LEVEL_GRID[r][c] = 0;
  const key = `${r}_${c}`;
  if (wallMeshes[key]) { scene.remove(wallMeshes[key]); delete wallMeshes[key]; }
}

function setADSState(active) {
  isADS = active;
  if (camera) {
    camera.fov = isADS ? (75 / (selectedScopeZoom || 1.5)) : 75;
    camera.updateProjectionMatrix();
  }
  document.getElementById("weapon-model").classList.toggle("ads", isADS);
  document.getElementById("scope-overlay").classList.toggle("hidden", !isADS || selectedScopeZoom <= 1.0);
}

window.addEventListener("DOMContentLoaded", () => {
  const joyZone = document.getElementById("joystick-zone");
  const joyStick = document.getElementById("joystick-stick");
  joyZone.addEventListener("touchmove", (e) => {
    e.preventDefault();
    const rect = joyZone.getBoundingClientRect();
    const t = e.touches.item(0);
    if (!t) return;
    let dx = t.clientX - (rect.left + rect.width / 2), dy = t.clientY - (rect.top + rect.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > 40) { dx = (dx / d) * 40; dy = (dy / d) * 40; }
    joyStick.style.transform = `translate(${dx}px, ${dy}px)`;
    joyVec = { x: dx / 40, z: dy / 40 };
  });
  joyZone.addEventListener("touchend", () => { joyStick.style.transform = "translate(0px,0px)"; joyVec = { x: 0, z: 0 }; });

  const lookZone = document.getElementById("look-zone");
  lookZone.addEventListener("touchstart", (e) => { const t = e.changedTouches.item(0); if (t) lastTouchX = t.clientX; });
  lookZone.addEventListener("touchmove", (e) => {
    e.preventDefault();
    const t = e.changedTouches.item(0);
    if (!t || lastTouchX === null) return;
    const sens = isADS ? 0.0045 : 0.008;
    yaw -= (t.clientX - lastTouchX) * sens;
    lastTouchX = t.clientX;
  });
  lookZone.addEventListener("touchend", () => { lastTouchX = null; });
});
