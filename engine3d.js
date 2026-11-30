var scene = null, camera = null, renderer = null, gunRig = null;
var wallMeshes = {}, playerMeshes = {};
var joyVec = { x: 0, z: 0 }, yaw = 0, lastTouchX = null;
var myAmmo = 30, myReserve = 150, abilityReady = true, isADS = false;
var dronePos = { x: 6, z: 6, active: false };
var bombSpotted = false;

function build3DMap(mapName) {
  initSiegeTextures();
  loadMapGrid(mapName);
  wallMeshes = {};
  playerMeshes = {};

  const container = document.getElementById("game3d");
  container.innerHTML = "";

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1120);
  scene.fog = new THREE.FogExp2(0x0b1120, 0.022);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 100);
  scene.add(camera);
  gunRig = build3DGunModel(camera);

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  container.appendChild(renderer.domElement);

  // Realistic 3-Point Tactical Lighting
  scene.add(new THREE.HemisphereLight(0xf1f5f9, 0x1e293b, 0.9));
  const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
  dirLight.position.set(25, 45, 15);
  scene.add(dirLight);

  // Textured Floor & Ceiling
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(64, 32), MAT_CACHE.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(32, 0, 16);
  scene.add(floor);

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(64, 32),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(32, 3.8, 16);
  scene.add(ceiling);

  const wallGeo = new THREE.BoxGeometry(TILE_3D, 3.8, TILE_3D);
  // Wooden barricade leaves a 0.55m physical gap at the bottom so drones roll underneath!
  const barricadeGeo = new THREE.BoxGeometry(TILE_3D, 3.25, TILE_3D * 0.28);
  const coverGeo = new THREE.BoxGeometry(TILE_3D * 0.85, 1.35, TILE_3D * 0.85);

  for (let r = 0; r < LEVEL_GRID.length; r++) {
    for (let c = 0; c < LEVEL_GRID[r].length; c++) {
      const t = LEVEL_GRID[r][c];
      const x = c * TILE_3D + TILE_3D / 2, z = r * TILE_3D + TILE_3D / 2;
      if (t === 1) {
        const m = new THREE.Mesh(wallGeo, MAT_CACHE.wall);
        m.position.set(x, 1.9, z);
        scene.add(m);
        wallMeshes[`${r}_${c}`] = m;
      } else if (t === 2) {
        const m = new THREE.Mesh(barricadeGeo, MAT_CACHE.barricade);
        m.position.set(x, 2.175, z); // Raised 0.55m off the floor!
        scene.add(m);
        wallMeshes[`${r}_${c}`] = m;
      } else if (t === 3) {
        const m = new THREE.Mesh(coverGeo, MAT_CACHE.cover);
        m.position.set(x, 0.675, z);
        scene.add(m);
      } else if (t === 4) {
        const bombGroup = new THREE.Group();
        const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.4, 16), MAT_CACHE.bomb);
        c1.position.set(-0.5, 0.7, 0);
        const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.4, 16), MAT_CACHE.bomb);
        c2.position.set(0.5, 0.7, 0);
        const siteLight = new THREE.PointLight(0xeab308, 1.5, 10);
        siteLight.position.set(0, 1.8, 0);
        bombGroup.add(c1, c2, siteLight);
        bombGroup.position.set(x, 0, z);
        scene.add(bombGroup);
      }
    }
  }
}

function setWallTile(r, c, val) {
  if (!LEVEL_GRID[r] || LEVEL_GRID[r][c] === undefined) return;
  LEVEL_GRID[r][c] = val;
  const key = `${r}_${c}`;
  if (wallMeshes[key]) {
    scene.remove(wallMeshes[key]);
    delete wallMeshes[key];
  }
  if (val === 2 && scene) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(TILE_3D, 3.25, TILE_3D * 0.28), MAT_CACHE.barricade);
    m.position.set(c * TILE_3D + TILE_3D / 2, 2.175, r * TILE_3D + TILE_3D / 2);
    scene.add(m);
    wallMeshes[key] = m;
  }
}

function setADSState(active) {
  isADS = active;
  if (camera) {
    camera.fov = isADS ? (75 / (selectedScopeZoom || 1.5)) : 75;
    camera.updateProjectionMatrix();
  }
  document.getElementById("scope-overlay").classList.toggle("hidden", !isADS || selectedScopeZoom <= 1.0);
}

function renderFallback3D(me, allPlayers) {
  if (!renderer || !scene || !camera) return;
  const viewOrigin = dronePos.active ? dronePos : me;
  const eyeY = dronePos.active ? 0.28 : 1.65;

  // Check if Drone spots the Bomb Objective
  if (dronePos.active && !bombSpotted) {
    for (let r = 0; r < LEVEL_GRID.length; r++) {
      for (let c = 0; c < LEVEL_GRID[r].length; c++) {
        if (LEVEL_GRID[r][c] === 4) {
          const bx = c * TILE_3D + 2, bz = r * TILE_3D + 2;
          if (Math.hypot(bx - dronePos.x, bz - dronePos.z) < 10) {
            bombSpotted = true;
            renown += 50;
            localStorage.setItem("siege_renown", renown);
          }
        }
      }
    }
  }

  camera.position.set(viewOrigin.x, eyeY, viewOrigin.z);
  camera.rotation.set(0, yaw, 0, "YXZ");

  // Animate 3D Gun Viewmodel (Sway, Recoil, ADS Centering & Muzzle Flash)
  if (gunRig) {
    gunRig.group.visible = !dronePos.active;
    const moving = Math.hypot(joyVec.x, joyVec.z) > 0.15;
    if (moving) walkBobPhase += 0.22;
    const bobX = moving ? Math.cos(walkBobPhase) * 0.012 : 0;
    const bobY = moving ? Math.abs(Math.sin(walkBobPhase)) * 0.012 : 0;
    recoilOffset *= 0.72;

    const targetX = isADS ? 0 : 0.24;
    const targetY = isADS ? -0.145 : -0.22;
    const targetZ = isADS ? -0.28 : -0.35;
    gunRig.group.position.set(targetX + bobX, targetY - bobY, targetZ + recoilOffset * 0.08);
    gunRig.group.rotation.x = recoilOffset * 0.15;
    gunRig.optic.visible = selectedScopeZoom > 1.0 && activeGunSlot === "primary";

    if (muzzleTimer > 0) {
      muzzleTimer--;
      gunRig.flash.visible = true;
    } else {
      gunRig.flash.visible = false;
    }
  }

  // Render 3D Articulated Operator Models
  allPlayers.forEach(p => {
    if (p.id === myId) return;
    if (!playerMeshes[p.id]) {
      const grp = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: p.team === "ATK" ? 0x0284c7 : 0xea580c, roughness: 0.5 });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.9, 0.38), bodyMat);
      torso.position.y = 1.05;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), darkMat);
      head.position.y = 1.72;
      const legs = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.32), darkMat);
      legs.position.y = 0.325;
      grp.add(torso, head, legs);
      scene.add(grp);
      playerMeshes[p.id] = grp;
    }
    playerMeshes[p.id].visible = p.hp > 0;
    playerMeshes[p.id].position.set(p.x, 0, p.z);
    playerMeshes[p.id].rotation.y = p.yaw || 0;
  });

  renderer.render(scene, camera);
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
    yaw -= (t.clientX - lastTouchX) * (isADS ? 0.0045 : 0.008);
    lastTouchX = t.clientX;
  });
  lookZone.addEventListener("touchend", () => { lastTouchX = null; });

  const fireBtn = document.getElementById("btn-fire");
  if (fireBtn) {
    fireBtn.addEventListener("touchstart", () => {
      if (myAmmo > 0 && !dronePos.active) {
        recoilOffset = 1.0;
        muzzleTimer = 3;
      }
    });
  }
});
