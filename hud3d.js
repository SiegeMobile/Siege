var recoilOffset = 0, muzzleTimer = 0, walkBobPhase = 0;
var MAT_CACHE = {};

function initSiegeTextures() {
  if (MAT_CACHE.ready || typeof THREE === "undefined") return;

  const makeTex = (drawFn) => {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    drawFn(c.getContext("2d"));
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  };

  // Concrete Wall Texture
  const wallTex = makeTex(ctx => {
    ctx.fillStyle = "#475569"; ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = "#334155"; ctx.fillRect(0, 0, 256, 18); ctx.fillRect(0, 230, 256, 26);
    ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 4; ctx.strokeRect(4, 20, 120, 208); ctx.strokeRect(132, 20, 120, 208);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.05)";
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
  });

  // Wooden Barricade Texture with Yellow Siege X-Tape
  const woodTex = makeTex(ctx => {
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = (y / 32) % 2 === 0 ? "#92400e" : "#78350f";
      ctx.fillRect(0, y, 256, 30);
      ctx.fillStyle = "#451a03"; ctx.fillRect(0, y + 30, 256, 2);
    }
    ctx.strokeStyle = "#facc15"; ctx.lineWidth = 18;
    ctx.beginPath(); ctx.moveTo(12, 12); ctx.lineTo(244, 244); ctx.moveTo(244, 12); ctx.lineTo(12, 244); ctx.stroke();
  });

  // Tactical Floor Grid Texture
  const floorTex = makeTex(ctx => {
    ctx.fillStyle = "#1e293b"; ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 4; ctx.strokeRect(0, 0, 256, 256);
    ctx.fillStyle = "rgba(255,255,255,0.02)"; ctx.fillRect(8, 8, 116, 116); ctx.fillRect(132, 132, 116, 116);
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(16, 8);

  MAT_CACHE.wall = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.75 });
  MAT_CACHE.barricade = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.65 });
  MAT_CACHE.floor = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 });
  MAT_CACHE.cover = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.3 });
  MAT_CACHE.bomb = new THREE.MeshStandardMaterial({ color: 0xeab308, emissive: 0x713f12, roughness: 0.3, metalness: 0.7 });
  MAT_CACHE.ready = true;
}

function build3DGunModel(camera) {
  const gunGroup = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.8, roughness: 0.25 });
  const railMetal = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.35 });
  const glowRed = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  // Receiver & Handguard
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.55), darkMetal);
  body.position.set(0, 0, -0.25);
  gunGroup.add(body);

  // Barrel & Suppressor
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.32, 12), railMetal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.02, -0.62);
  gunGroup.add(barrel);

  // Angled Magazine
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.2, 0.09), darkMetal);
  mag.position.set(0, -0.12, -0.22);
  mag.rotation.x = 0.25;
  gunGroup.add(mag);

  // Holographic / ACOG Optic Housing + Glowing Reticle
  const optic = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.065, 0.14), railMetal);
  optic.position.set(0, 0.085, -0.2);
  gunGroup.add(optic);

  const reticle = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), glowRed);
  reticle.position.set(0, 0.085, -0.2);
  gunGroup.add(reticle);

  // Muzzle Flash Light & Mesh
  const flashMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.9 })
  );
  flashMesh.position.set(0, 0.02, -0.82);
  flashMesh.visible = false;
  gunGroup.add(flashMesh);

  gunGroup.position.set(0.24, -0.22, -0.35);
  camera.add(gunGroup);
  return { group: gunGroup, flash: flashMesh, optic };
}
