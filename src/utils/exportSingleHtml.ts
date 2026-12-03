import { CAMPUS_LANDMARKS, CAMERA_PRESETS } from '../data/campusData';

export function downloadStandaloneHtml(): void {
  const landmarksJson = JSON.stringify(CAMPUS_LANDMARKS);
  const presetsJson = JSON.stringify(CAMERA_PRESETS);

  const html = `<!doctype html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>แผนที่โรงเรียน 3 มิติ — วิทยาลัยเทคโนโลยีพณิชยการเชียงใหม่</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;500;600;700&family=Prompt:wght@600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 100%; height: 100%; overflow: hidden; font-family: 'Noto Sans Thai', sans-serif; background: #cce9fb; color: #0f172a; }
    #canvas-wrap { position: fixed; inset: 0; }
    .brand-bar {
      position: fixed; top: 16px; left: 16px; z-index: 20;
      background: rgba(255,255,255,0.94); border: 1px solid rgba(15,23,42,0.1);
      border-radius: 14px; padding: 10px 16px; box-shadow: 0 8px 24px rgba(15,23,42,0.08);
    }
    .brand-bar h1 { font-family: 'Prompt', 'Noto Sans Thai', sans-serif; font-size: 16px; font-weight: 700; color: #0f172a; }
    .brand-bar p { font-size: 12px; color: #475569; margin-top: 2px; }
    .labels-layer { position: fixed; inset: 0; pointer-events: none; z-index: 10; }
    .map-label {
      position: absolute; top: 0; left: 0; pointer-events: auto; cursor: pointer;
      background: rgba(255,255,255,0.94); color: #0f172a; border: 1px solid rgba(15,23,42,0.12);
      border-radius: 8px; padding: 3px 8px; font-size: 11px; font-weight: 600;
      white-space: nowrap; box-shadow: 0 4px 12px rgba(15,23,42,0.12);
      transition: background 0.15s ease, color 0.15s ease;
    }
    .map-label.active, .map-label:hover { background: #0f172a; color: #ffffff; }
    .dock-wrap {
      position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%);
      width: min(920px, 94vw); z-index: 30; transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .dock-wrap.collapsed { transform: translate(-50%, calc(100% + 22px)); }
    .dock-toggle {
      position: absolute; top: -36px; left: 50%; transform: translateX(-50%);
      background: rgba(255,255,255,0.95); border: 1px solid rgba(15,23,42,0.12);
      border-radius: 10px; padding: 6px 14px; font-size: 12px; font-weight: 600;
      color: #0f172a; cursor: pointer; box-shadow: 0 4px 12px rgba(15,23,42,0.1);
    }
    .dock {
      background: rgba(255,255,255,0.95); border: 1px solid rgba(15,23,42,0.12);
      border-radius: 16px; padding: 12px 14px; box-shadow: 0 12px 32px rgba(15,23,42,0.14);
      display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between;
    }
    .btn-group { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    button.ctrl {
      border: 1px solid rgba(15,23,42,0.1); background: #f8fafc; color: #1e293b;
      padding: 7px 12px; border-radius: 9px; font-size: 12px; font-weight: 600; cursor: pointer;
      font-family: inherit; white-space: nowrap;
    }
    button.ctrl.active { background: #0f172a; color: #ffffff; border-color: #0f172a; }
    select.ctrl {
      border: 1px solid rgba(15,23,42,0.14); background: #ffffff; color: #0f172a;
      padding: 7px 10px; border-radius: 9px; font-size: 12px; font-weight: 600; font-family: inherit;
    }
    .info-card {
      position: fixed; bottom: 98px; left: 50%; transform: translateX(-50%);
      width: min(520px, 92vw); z-index: 25; background: rgba(255,255,255,0.96);
      border: 1px solid rgba(15,23,42,0.12); border-radius: 14px; padding: 14px 16px;
      box-shadow: 0 12px 28px rgba(15,23,42,0.14); display: none;
    }
    .info-card.show { display: block; }
    .info-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    .info-kicker { font-size: 11px; color: #64748b; font-weight: 600; }
    .info-title { font-family: 'Prompt', 'Noto Sans Thai', sans-serif; font-size: 17px; font-weight: 700; margin-top: 2px; }
    .info-desc { font-size: 13px; color: #334155; line-height: 1.5; margin-top: 6px; }
    .close-btn { border: none; background: #f1f5f9; width: 28px; height: 28px; border-radius: 8px; cursor: pointer; font-weight: 700; }
  </style>
  <script type="importmap">
    {
      "imports": {
        "three": "https://unpkg.com/three@0.170.0/build/three.module.js",
        "three/addons/": "https://unpkg.com/three@0.170.0/examples/jsm/"
      }
    }
  </script>
</head>
<body>
  <div id="canvas-wrap"></div>
  <div class="brand-bar">
    <h1>วิทยาลัยเทคโนโลยีพณิชยการเชียงใหม่</h1>
    <p>แผนที่โรงเรียน 3 มิติ · Chiangmai Commercial Technological College</p>
  </div>
  <div class="labels-layer" id="labels-layer"></div>
  <div class="info-card" id="info-card">
    <div class="info-head">
      <div>
        <div class="info-kicker" id="info-kicker"></div>
        <div class="info-title" id="info-title"></div>
      </div>
      <button class="close-btn" id="info-close" aria-label="ปิด">✕</button>
    </div>
    <div class="info-desc" id="info-desc"></div>
  </div>
  <div class="dock-wrap" id="dock-wrap">
    <button class="dock-toggle" id="dock-toggle">▾ ซ่อนแถบควบคุม</button>
    <div class="dock">
      <div class="btn-group" id="preset-btns"></div>
      <div class="btn-group">
        <select class="ctrl" id="landmark-select"><option value="">เลือกอาคาร / สถานที่...</option></select>
        <button class="ctrl active" data-time="day">กลางวัน</button>
        <button class="ctrl" data-time="sunset">ยามเย็น</button>
        <button class="ctrl" data-time="night">กลางคืน</button>
        <button class="ctrl active" id="toggle-labels">ป้ายชื่อ</button>
      </div>
    </div>
  </div>

  <script type="module">
    import * as THREE from 'three';
    import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
    import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

    const LANDMARKS = ${landmarksJson};
    const PRESETS = ${presetsJson};

    const wrap = document.getElementById('canvas-wrap');
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    wrap.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#cce9fb');
    scene.fog = new THREE.FogExp2('#cce9fb', 0.0032);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.5, 450);
    camera.position.set(...PRESETS[0].position);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...PRESETS[0].target);
    controls.enableDamping = true;
    controls.minDistance = 16;
    controls.maxDistance = 135;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;

    const hemi = new THREE.HemisphereLight('#e0f2fe', '#bbf7d0', 0.85);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight('#fffbeb', 1.65);
    sun.position.set(42, 68, 48);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -68; sun.shadow.camera.right = 68;
    sun.shadow.camera.top = 68; sun.shadow.camera.bottom = -68;
    scene.add(sun);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const makeTex = (draw, w = 512, h = 512) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = Math.min(maxAniso, 8);
      return t;
    };

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshStandardMaterial({ color: '#86efac', roughness: 0.92 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.08; ground.receiveShadow = true;
    scene.add(ground);

    const yard = new THREE.Mesh(new THREE.BoxGeometry(100, 0.16, 56), new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.88 }));
    yard.position.set(0, -0.02, -1.5); yard.receiveShadow = true;
    scene.add(yard);

    const roadMat = new THREE.MeshStandardMaterial({
      map: makeTex((ctx, w, h) => {
        ctx.fillStyle = '#64748b'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.moveTo(0, 24); ctx.lineTo(w, 24); ctx.moveTo(0, h - 24); ctx.lineTo(w, h - 24); ctx.stroke();
        ctx.setLineDash([40, 32]); ctx.strokeStyle = '#fde047'; ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
      }),
      roughness: 0.88
    });
    const southRoad = new THREE.Mesh(new THREE.BoxGeometry(150, 0.1, 10), roadMat);
    southRoad.position.set(5, 0.01, 31.5); southRoad.receiveShadow = true; scene.add(southRoad);

    const eastRoad = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.11, 86), new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.88 }));
    eastRoad.position.set(55.5, 0.02, -1); eastRoad.receiveShadow = true; scene.add(eastRoad);

    const canal = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.12, 86), new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.2 }));
    canal.position.set(63.2, -0.01, -1); scene.add(canal);

    const hitboxes = [];
    const roofMeshes = new Map();

    const makeRoof = (w, h, d) => {
      const hw = w / 2, hd = d / 2, alongX = w >= d;
      const rh = Math.max(0.2, alongX ? hw - hd * 0.55 : hd - hw * 0.55);
      const p0 = [-hw,0,hd], p1 = [hw,0,hd], p2 = [hw,0,-hd], p3 = [-hw,0,-hd];
      const r0 = alongX ? [-rh,h,0] : [0,h,rh], r1 = alongX ? [rh,h,0] : [0,h,-rh];
      const v = []; const tri = (a,b,c) => v.push(...a,...b,...c);
      if (alongX) { tri(p0,p1,r1); tri(p0,r1,r0); tri(p2,p3,r0); tri(p2,r0,r1); tri(p3,p0,r0); tri(p1,p2,r1); }
      else { tri(p1,p2,r1); tri(p1,r1,r0); tri(p3,p0,r0); tri(p3,r0,r1); tri(p0,p1,r0); tri(p2,p3,r1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
      return g;
    };

    const makeDome = (lenX, spanZ, archH, segs = 10) => {
      const hx = lenX / 2, hz = spanZ / 2, v = [];
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI, a1 = ((i + 1) / segs) * Math.PI;
        const z0 = -Math.cos(a0) * hz, y0 = Math.sin(a0) * archH;
        const z1 = -Math.cos(a1) * hz, y1 = Math.sin(a1) * archH;
        v.push(-hx,y0,z0, hx,y0,z0, hx,y1,z1, -hx,y0,z0, hx,y1,z1, -hx,y1,z1);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
      return g;
    };

    const signTex = makeTex((ctx, cw, ch) => {
      ctx.fillStyle = '#7f1d1d'; ctx.fillRect(0, 0, cw, ch);
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 10; ctx.strokeRect(14, 14, cw - 28, ch - 28);
      ctx.fillStyle = '#fcd34d'; ctx.font = 'bold 52px "Noto Sans Thai", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('วิทยาลัยเทคโนโลยีพณิชยการเชียงใหม่', cw / 2, 185);
      ctx.font = 'bold 22px sans-serif'; ctx.fillText('CHIANGMAI COMMERCIAL TECHNOLOGICAL COLLEGE', cw / 2, 245);
    }, 1024, 384);

    for (const lm of LANDMARKS) {
      const g = new THREE.Group();
      g.position.set(...lm.position);
      const [w, h, d] = lm.size;
      if (lm.category === 'academic' || lm.id === 'canteen') {
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: lm.wallColor || '#f8fafc', roughness: 0.72 }));
        body.position.y = h / 2; body.castShadow = true; body.receiveShadow = true; g.add(body);
        const roofH = Math.min(3.2, Math.max(2.0, Math.min(w, d) * 0.38));
        const roofMat = new THREE.MeshStandardMaterial({ color: lm.roofColor, roughness: 0.55, flatShading: true });
        const roof = new THREE.Mesh(makeRoof(w + 1.1, roofH, d + 1.1), roofMat);
        roof.position.y = h; roof.castShadow = true; g.add(roof);
        roofMeshes.set(lm.id, roof);
      } else if (lm.category === 'sport') {
        const court = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), new THREE.MeshStandardMaterial({ color: lm.id === 'basketball-east' ? '#22c55e' : lm.roofColor, roughness: 0.88 }));
        court.position.y = 0.07; court.receiveShadow = true; g.add(court);
        if (lm.id === 'basketball-east') {
          for (const cx of [-w * 0.45, -w * 0.15, w * 0.15, w * 0.45]) {
            for (const side of [-1, 1]) {
              const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 5.2, 8), new THREE.MeshStandardMaterial({ color: '#ffffff' }));
              col.position.set(cx, 2.6, side * (d / 2 + 0.35)); col.castShadow = true; g.add(col);
            }
          }
          const dome = new THREE.Mesh(makeDome(w + 1.4, d + 1.4, 3.2, 10), new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.45, flatShading: true, side: THREE.DoubleSide }));
          dome.position.y = 5.4; dome.castShadow = true; g.add(dome);
          roofMeshes.set(lm.id, dome);
        } else {
          roofMeshes.set(lm.id, court);
        }
      } else if (lm.id === 'front-gate') {
        const whiteMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55 });
        const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.6, 0.9), whiteMat); p1.position.set(0, 1.8, 0.6); g.add(p1);
        const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.6, 0.9), whiteMat); p2.position.set(0, 1.8, 6.4); g.add(p2);
        const arch = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.6, 6.8), whiteMat); arch.position.set(0, 3.7, 3.5); g.add(arch);
        const maroonMat = new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.65 });
        const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 });
        const wall = new THREE.Mesh(new THREE.BoxGeometry(10.4, 3.2, 0.72), [maroonMat, maroonMat, maroonMat, maroonMat, signMat, signMat]);
        wall.rotation.y = Math.PI / 2; wall.position.set(0, 2.25, -5.25); wall.castShadow = true;
        g.add(wall);
        roofMeshes.set(lm.id, wall);
      } else {
        const block = new THREE.Mesh(new THREE.BoxGeometry(w, 2.6, d), new THREE.MeshStandardMaterial({ color: lm.roofColor, roughness: 0.7 }));
        block.position.y = 1.3; block.castShadow = true; g.add(block);
        roofMeshes.set(lm.id, block);
      }
      const hit = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, lm.id === 'basketball-east' ? 9.5 : Math.max(h + 3, 4.5), d + 1.2), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.y = 3.5; hit.userData.id = lm.id; g.add(hit); hitboxes.push(hit);
      scene.add(g);
    }

    // Floating labels & UI
    const labelsLayer = document.getElementById('labels-layer');
    const labelMap = new Map();
    const selectEl = document.getElementById('landmark-select');
    LANDMARKS.forEach((lm) => {
      const btn = document.createElement('button');
      btn.className = 'map-label';
      btn.textContent = lm.name;
      btn.onclick = () => selectLandmark(lm.id);
      labelsLayer.appendChild(btn);
      labelMap.set(lm.id, btn);

      const opt = document.createElement('option');
      opt.value = lm.id; opt.textContent = lm.name;
      selectEl.appendChild(opt);
    });

    const presetWrap = document.getElementById('preset-btns');
    let flying = false;
    const targetCamPos = new THREE.Vector3(...PRESETS[0].position);
    const targetLook = new THREE.Vector3(...PRESETS[0].target);

    PRESETS.forEach((p, i) => {
      const b = document.createElement('button');
      b.className = 'ctrl' + (i === 0 ? ' active' : '');
      b.textContent = p.label;
      b.onclick = () => {
        document.querySelectorAll('#preset-btns .ctrl').forEach((el) => el.classList.remove('active'));
        b.classList.add('active');
        targetCamPos.set(...p.position);
        targetLook.set(...p.target);
        flying = true;
      };
      presetWrap.appendChild(b);
    });

    controls.addEventListener('start', () => { flying = false; });

    function selectLandmark(id) {
      const lm = LANDMARKS.find((x) => x.id === id);
      if (!lm) return;
      document.getElementById('info-kicker').textContent = lm.categoryLabel + ' · ' + lm.englishName;
      document.getElementById('info-title').textContent = lm.name;
      document.getElementById('info-desc').textContent = lm.description;
      document.getElementById('info-card').classList.add('show');
      labelMap.forEach((el, k) => el.classList.toggle('active', k === id));
      targetLook.set(lm.position[0], lm.position[1] + 1.5, lm.position[2]);
      targetCamPos.set(lm.position[0] + lm.cameraOffset[0], lm.position[1] + lm.cameraOffset[1], lm.position[2] + lm.cameraOffset[2]);
      flying = true;
    }

    selectEl.onchange = (e) => { if (e.target.value) selectLandmark(e.target.value); };
    document.getElementById('info-close').onclick = () => {
      document.getElementById('info-card').classList.remove('show');
      labelMap.forEach((el) => el.classList.remove('active'));
    };

    const dockWrap = document.getElementById('dock-wrap');
    const dockToggle = document.getElementById('dock-toggle');
    dockToggle.onclick = () => {
      const c = dockWrap.classList.toggle('collapsed');
      dockToggle.textContent = c ? '▴ แสดงแถบควบคุม' : '▾ ซ่อนแถบควบคุม';
    };

    let showLabels = true;
    const toggleLabelsBtn = document.getElementById('toggle-labels');
    toggleLabelsBtn.onclick = () => {
      showLabels = !showLabels;
      toggleLabelsBtn.classList.toggle('active', showLabels);
      labelsLayer.style.display = showLabels ? 'block' : 'none';
    };

    document.querySelectorAll('[data-time]').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('[data-time]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const t = btn.getAttribute('data-time');
        if (t === 'day') { scene.background.set('#cce9fb'); scene.fog.color.set('#cce9fb'); sun.color.set('#fffbeb'); sun.intensity = 1.65; }
        if (t === 'sunset') { scene.background.set('#fed7aa'); scene.fog.color.set('#fed7aa'); sun.color.set('#fb923c'); sun.intensity = 1.7; }
        if (t === 'night') { scene.background.set('#0f172a'); scene.fog.color.set('#0f172a'); sun.color.set('#93c5fd'); sun.intensity = 0.6; }
      };
    });

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };
    renderer.domElement.addEventListener('pointerdown', (e) => { downPos = { x: e.clientX, y: e.clientY }; });
    renderer.domElement.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;
      mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(hitboxes, false);
      if (hits.length > 0) selectLandmark(hits[0].object.userData.id);
    });

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    const clock = new THREE.Clock();
    const proj = new THREE.Vector3();
    function tick() {
      requestAnimationFrame(tick);
      const dt = Math.min(clock.getDelta(), 0.1);
      if (flying) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamPos.x, 6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamPos.y, 6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamPos.z, 6, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, targetLook.x, 6, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, targetLook.y, 6, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, targetLook.z, 6, dt);
        if (camera.position.distanceTo(targetCamPos) < 0.25) flying = false;
      }
      controls.update();
      renderer.render(scene, camera);

      if (showLabels) {
        LANDMARKS.forEach((lm) => {
          const el = labelMap.get(lm.id);
          if (!el) return;
          proj.set(lm.position[0], lm.position[1] + (lm.labelHeightOffset || 6), lm.position[2]).project(camera);
          if (proj.z > 1 || proj.z < -1) { el.style.opacity = '0'; return; }
          const sx = ((proj.x + 1) / 2) * window.innerWidth;
          const sy = (-(proj.y - 1) / 2) * window.innerHeight;
          el.style.transform = \`translate3d(\${sx.toFixed(1)}px, \${sy.toFixed(1)}px, 0) translate(-50%, -100%)\`;
          el.style.opacity = '1';
        });
      }
    }
    tick();
  </script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'cmt-chiangmai-3d-school-map.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
