import * as THREE from 'three';
import { CAMPUS_LANDMARKS, CampusLandmark } from '../data/campusData';
import {
  createColorfulCourtTexture,
  createFacadeWindowTexture,
  createFootballFieldTexture,
  createGreenBasketballTexture,
  createRoadTexture,
  createRoofLabelTexture,
  createSchoolSignTexture,
} from './textures';

export interface AnimatedVehicle {
  group: THREE.Group;
  axis: 'x' | 'z';
  min: number;
  max: number;
  speed: number;
  direction: 1 | -1;
}

export interface WavingFlag {
  mesh: THREE.Mesh;
  basePositions: Float32Array;
}

export interface BuiltCampusResult {
  root: THREE.Group;
  hitboxes: THREE.Mesh[];
  landmarkGroups: Map<string, THREE.Group>;
  vehicles: AnimatedVehicle[];
  flags: WavingFlag[];
  clouds: THREE.Group[];
  lampBulbMaterials: THREE.MeshStandardMaterial[];
  windowMaterials: THREE.MeshStandardMaterial[];
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

function createHippedRoofGeometry(width: number, height: number, depth: number): THREE.BufferGeometry {
  const hw = width / 2;
  const hd = depth / 2;
  const ridgeHalf = Math.max(0.2, (width >= depth ? hw - hd * 0.55 : hd - hw * 0.55));
  const alongX = width >= depth;

  const p0 = [-hw, 0, hd];
  const p1 = [hw, 0, hd];
  const p2 = [hw, 0, -hd];
  const p3 = [-hw, 0, -hd];

  const r0 = alongX ? [-ridgeHalf, height, 0] : [0, height, ridgeHalf];
  const r1 = alongX ? [ridgeHalf, height, 0] : [0, height, -ridgeHalf];

  const verts: number[] = [];
  const pushTri = (a: number[], b: number[], c: number[]) => {
    verts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  if (alongX) {
    // Front slope (p0, p1, r1, r0)
    pushTri(p0, p1, r1);
    pushTri(p0, r1, r0);
    // Back slope (p2, p3, r0, r1)
    pushTri(p2, p3, r0);
    pushTri(p2, r0, r1);
    // Left hip (p3, p0, r0)
    pushTri(p3, p0, r0);
    // Right hip (p1, p2, r1)
    pushTri(p1, p2, r1);
  } else {
    // Right slope
    pushTri(p1, p2, r1);
    pushTri(p1, r1, r0);
    // Left slope
    pushTri(p3, p0, r0);
    pushTri(p3, r0, r1);
    // Front hip
    pushTri(p0, p1, r0);
    // Back hip
    pushTri(p2, p3, r1);
  }

  // Bottom cap
  pushTri(p0, p3, p2);
  pushTri(p0, p2, p1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

function createBarrelDomeRoofGeometry(
  lengthX: number,
  spanZ: number,
  archHeight: number,
  segments = 10
): THREE.BufferGeometry {
  const halfX = lengthX / 2;
  const halfZ = spanZ / 2;
  const verts: number[] = [];
  const uvs: number[] = [];

  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const a0 = t0 * Math.PI;
    const a1 = t1 * Math.PI;

    const z0 = -Math.cos(a0) * halfZ;
    const y0 = Math.sin(a0) * archHeight;
    const z1 = -Math.cos(a1) * halfZ;
    const y1 = Math.sin(a1) * archHeight;

    // Two triangles per curved strip along X
    verts.push(-halfX, y0, z0, halfX, y0, z0, halfX, y1, z1);
    uvs.push(0, t0, 1, t0, 1, t1);

    verts.push(-halfX, y0, z0, halfX, y1, z1, -halfX, y1, z1);
    uvs.push(0, t0, 1, t1, 0, t1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

export function buildLowPolyCampus(maxAnisotropy: number): BuiltCampusResult {
  const root = new THREE.Group();
  const hitboxes: THREE.Mesh[] = [];
  const landmarkGroups = new Map<string, THREE.Group>();
  const vehicles: AnimatedVehicle[] = [];
  const flags: WavingFlag[] = [];
  const clouds: THREE.Group[] = [];
  const lampBulbMaterials: THREE.MeshStandardMaterial[] = [];
  const windowMaterials: THREE.MeshStandardMaterial[] = [];

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // Shared PBR Materials (varied roughness/metalness for low-poly tactility)
  const grassOuterMat = trackMat(new THREE.MeshStandardMaterial({ color: '#86efac', roughness: 0.92, metalness: 0 }));
  const campusPavingMat = trackMat(new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.88, metalness: 0.02 }));
  const sidewalkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.82, metalness: 0.02 }));
  const wallBrickMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.78, metalness: 0.04 }));
  const brickPillarMat = trackMat(new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.8, metalness: 0.05 }));
  const plinthMat = trackMat(new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85, metalness: 0.05 }));
  const fasciaMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, metalness: 0.08 }));
  const metalPoleMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.25, metalness: 0.85 }));
  const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.3, metalness: 0.75 }));
  const darkTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.55, metalness: 0.35 }));
  const waterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#38bdf8',
      roughness: 0.14,
      metalness: 0.05,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    })
  );
  const canalMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#0ea5e9',
      roughness: 0.18,
      metalness: 0.05,
      clearcoat: 0.85,
    })
  );

  // =========================================================
  // 1. CONTINUOUS WORLD GROUND, CAMPUS YARD, ROADS & MOAT
  // =========================================================
  const outerGround = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(420, 420)), grassOuterMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.08;
  outerGround.receiveShadow = true;
  root.add(outerGround);

  // Main campus courtyard concrete slab (100 x 56 centered at z = -1)
  const campusYard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(100, 0.16, 56)), campusPavingMat);
  campusYard.position.set(0, -0.02, -1.5);
  campusYard.receiveShadow = true;
  root.add(campusYard);

  // South Main Road (ถนนใหญ่ ทิศใต้)
  const southRoadTex = trackTex(createRoadTexture(maxAnisotropy, false));
  southRoadTex.wrapS = THREE.RepeatWrapping;
  southRoadTex.repeat.set(8, 1);
  const southRoadMat = trackMat(new THREE.MeshStandardMaterial({ map: southRoadTex, roughness: 0.88, metalness: 0.02 }));
  const southRoad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(150, 0.1, 10)), southRoadMat);
  southRoad.position.set(5, 0.01, 31.5);
  southRoad.receiveShadow = true;
  root.add(southRoad);

  // South Sidewalk strip
  const southSidewalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(104, 0.14, 2.2)), sidewalkMat);
  southSidewalk.position.set(0, 0.02, 26.1);
  southSidewalk.receiveShadow = true;
  root.add(southSidewalk);

  // East Road: ถนนคชสาร (Khotchasan Rd)
  const eastRoadTex = trackTex(createRoadTexture(maxAnisotropy, true, 'ถนนคชสาร'));
  const eastRoadMat = trackMat(new THREE.MeshStandardMaterial({ map: eastRoadTex, roughness: 0.88, metalness: 0.02 }));
  const eastRoad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.5, 0.11, 86)), eastRoadMat);
  eastRoad.position.set(55.5, 0.02, -1);
  eastRoad.receiveShadow = true;
  root.add(eastRoad);

  // East Sidewalk
  const eastSidewalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.14, 62)), sidewalkMat);
  eastSidewalk.position.set(50.2, 0.02, -1.5);
  eastSidewalk.receiveShadow = true;
  root.add(eastSidewalk);

  // Blue Canal / Moat beside ถนนคชสาร (from Image 1)
  const canal = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.12, 86)), canalMat);
  canal.position.set(63.2, -0.01, -1);
  canal.receiveShadow = true;
  root.add(canal);

  const canalBank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.0, 0.22, 86)), sidewalkMat);
  canalBank.position.set(60.4, 0.03, -1);
  canalBank.receiveShadow = true;
  root.add(canalBank);

  // =========================================================
  // 2. CAMPUS PERIMETER WALLS & PILLARS
  // =========================================================
  const addWallSegment = (x: number, z: number, w: number, d: number) => {
    const wall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 1.5, d)), wallBrickMat);
    wall.position.set(x, 0.75, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    root.add(wall);

    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.15, 0.18, d + 0.15)), brickPillarMat);
    cap.position.set(x, 1.55, z);
    root.add(cap);
  };

  // North Wall
  addWallSegment(0, -29.5, 99, 0.45);
  // West Wall
  addWallSegment(-49.5, -1.5, 0.45, 56);
  // South Wall segments (leaving gap only for Side Gate at x=-20)
  addWallSegment(-38, 25.0, 22, 0.45);
  addWallSegment(18.2, 25.0, 62.5, 0.45);
  // East Wall segments (leaving gap for Front Gate & right-side College Sign at z=-3.5..14.4)
  addWallSegment(49.2, -16.5, 0.45, 26);
  addWallSegment(49.2, 19.8, 0.45, 10.8);

  // =========================================================
  // 3. BUILD LANDMARKS (3-12 PART COMPOSITE MODELS)
  // =========================================================
  const addHitbox = (landmark: CampusLandmark, group: THREE.Group, hOverride?: number) => {
    const [w, h, d] = landmark.size;
    const hitH = hOverride ?? Math.max(h + 2.5, 4);
    const hitGeo = trackGeo(new THREE.BoxGeometry(w + 1.2, hitH, d + 1.2));
    const hitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const hitbox = new THREE.Mesh(hitGeo, hitMat);
    hitbox.position.set(0, hitH / 2, 0);
    hitbox.layers.set(1);
    hitbox.userData.landmarkId = landmark.id;
    group.add(hitbox);
    hitboxes.push(hitbox);
  };

  const buildAcademicBuilding = (lm: CampusLandmark) => {
    const group = new THREE.Group();
    group.position.set(...lm.position);
    const [w, h, d] = lm.size;
    const floors = lm.floors ?? 2;
    const wallHex = lm.wallColor ?? '#f8fafc';

    // 1. Concrete plinth base
    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.6, 0.45, d + 0.6)), plinthMat);
    plinth.position.y = 0.225;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    // 2. Main building body with procedural window facade
    const bodyH = h - 0.45;
    const winTex = trackTex(createFacadeWindowTexture(wallHex, floors, maxAnisotropy));
    const winMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: winTex,
        roughness: 0.45,
        metalness: 0.12,
        emissive: new THREE.Color('#fef08a'),
        emissiveMap: winTex,
        emissiveIntensity: 0,
      })
    );
    windowMaterials.push(winMat);
    const sideMat = trackMat(new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.72, metalness: 0.04 }));

    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, bodyH, d)), [
      sideMat,
      sideMat,
      sideMat,
      sideMat,
      winMat,
      winMat,
    ]);
    body.position.y = 0.45 + bodyH / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // 3. Cute entrance awning / ground colonnade trim
    const awning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.75, 0.22, 1.4)), fasciaMat);
    awning.position.set(0, 2.3, d / 2 + 0.65);
    awning.castShadow = true;
    group.add(awning);

    const pillarCount = Math.max(2, Math.floor(w / 4));
    for (let i = 0; i < pillarCount; i++) {
      const px = -w * 0.34 + (i / Math.max(1, pillarCount - 1)) * (w * 0.68);
      const pillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 2.2, 8)), fasciaMat);
      pillar.position.set(px, 1.15, d / 2 + 1.15);
      pillar.castShadow = true;
      group.add(pillar);
    }

    // 4. Stepped roof fascia overhang
    const fascia = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 1.1, 0.35, d + 1.1)), fasciaMat);
    fascia.position.y = h + 0.15;
    fascia.castShadow = true;
    group.add(fascia);

    // 5. Vibrant Low-Poly Hipped Roof
    const roofH = Math.min(3.2, Math.max(2.0, Math.min(w, d) * 0.38));
    const roofGeo = trackGeo(createHippedRoofGeometry(w + 1.2, roofH, d + 1.2));
    const roofMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: lm.roofColor,
        roughness: 0.55,
        metalness: 0.08,
        flatShading: true,
      })
    );
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = h + 0.32;
    roof.castShadow = true;
    roof.receiveShadow = true;
    roof.userData.roofMesh = true;
    roof.userData.baseColor = new THREE.Color(lm.roofColor);
    group.add(roof);

    // 6. Crisp Roof Label Plaque (top-readable like Image 1)
    const labelTex = trackTex(createRoofLabelTexture(lm.name, lm.roofColor, maxAnisotropy));
    const labelMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: labelTex,
        roughness: 0.6,
        metalness: 0.05,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    const plaqueW = Math.min(w * 0.68, 12);
    const plaqueD = Math.min(d * 0.52, 4.2);
    const plaque = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(plaqueW, 0.12, plaqueD)), labelMat);
    plaque.position.y = h + roofH * 0.72;
    if (d > w) {
      plaque.rotation.y = Math.PI / 2;
    }
    group.add(plaque);

    // Special annex walkway along อาคารจันทร์ (matching Image 1)
    if (lm.id === 'chan') {
      const annexWalkwayRoof = new THREE.Mesh(
        trackGeo(createHippedRoofGeometry(2.4, 0.9, 24)),
        roofMat
      );
      annexWalkwayRoof.position.set(-4.6, 2.5, -5.5);
      annexWalkwayRoof.castShadow = true;
      group.add(annexWalkwayRoof);

      for (let wz = -16; wz <= 5; wz += 3.5) {
        const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 2.5, 6)), fasciaMat);
        post.position.set(-4.6, 1.25, wz);
        group.add(post);
      }
    }

    addHitbox(lm, group, h + roofH + 1);
    root.add(group);
    landmarkGroups.set(lm.id, group);
  };

  const buildSportsField = (lm: CampusLandmark) => {
    const group = new THREE.Group();
    group.position.set(...lm.position);
    const [w, , d] = lm.size;

    // Ground trim border
    const border = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.8, 0.08, d + 0.8)), fasciaMat);
    border.position.y = 0.04;
    border.receiveShadow = true;
    group.add(border);

    let tex: THREE.CanvasTexture;
    if (lm.id === 'lan10') {
      tex = trackTex(createFootballFieldTexture(maxAnisotropy));
    } else if (lm.id === 'basketball-east') {
      tex = trackTex(createGreenBasketballTexture(maxAnisotropy));
    } else {
      tex = trackTex(createColorfulCourtTexture(maxAnisotropy));
    }

    const courtMat = trackMat(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88, metalness: 0 }));
    const surface = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.08, d)), courtMat);
    surface.position.y = 0.08;
    surface.receiveShadow = true;
    group.add(surface);

    if (lm.id === 'lan10') {
      // Football Goals (East & West ends)
      const addGoal = (gx: number) => {
        const goalGroup = new THREE.Group();
        goalGroup.position.set(gx, 0.12, 0);
        const postGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 8));
        const p1 = new THREE.Mesh(postGeo, fasciaMat);
        p1.position.set(0, 1.1, -2.2);
        const p2 = new THREE.Mesh(postGeo, fasciaMat);
        p2.position.set(0, 1.1, 2.2);
        const cross = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 4.5, 8)), fasciaMat);
        cross.rotation.x = Math.PI / 2;
        cross.position.set(0, 2.2, 0);
        const net = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.1, 2.1, 4.3)),
          trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, roughness: 0.9 }))
        );
        net.position.set(gx < 0 ? -0.55 : 0.55, 1.05, 0);
        goalGroup.add(p1, p2, cross, net);
        group.add(goalGroup);
      };
      addGoal(-w / 2 + 1.1);
      addGoal(w / 2 - 1.1);

      // Podium & Animated Thai Flag at North edge (from Image 1)
      const podium = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.7, 2.0)), darkTrimMat);
      podium.position.set(-1.5, 0.35, -d / 2 - 1.2);
      podium.castShadow = true;
      group.add(podium);

      const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 8.5, 10)), metalPoleMat);
      pole.position.set(1.5, 4.25, -d / 2 - 1.2);
      pole.castShadow = true;
      group.add(pole);

      const finial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 10, 10)), goldMat);
      finial.position.set(1.5, 8.6, -d / 2 - 1.2);
      group.add(finial);

      // Thai Tricolor Flag Texture
      const fCanvas = document.createElement('canvas');
      fCanvas.width = 256;
      fCanvas.height = 160;
      const fctx = fCanvas.getContext('2d')!;
      const stripes = [
        { h: 26, c: '#ef4444' },
        { h: 26, c: '#ffffff' },
        { h: 56, c: '#1d4ed8' },
        { h: 26, c: '#ffffff' },
        { h: 26, c: '#ef4444' },
      ];
      let fy = 0;
      stripes.forEach((s) => {
        fctx.fillStyle = s.c;
        fctx.fillRect(0, fy, 256, s.h);
        fy += s.h;
      });
      const flagTex = trackTex(new THREE.CanvasTexture(fCanvas));
      flagTex.colorSpace = THREE.SRGBColorSpace;
      const flagGeo = trackGeo(new THREE.PlaneGeometry(2.6, 1.6, 12, 4));
      const flagMat = trackMat(new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.75 }));
      const flagMesh = new THREE.Mesh(flagGeo, flagMat);
      flagMesh.position.set(1.5 + 1.3, 7.6, -d / 2 - 1.2);
      group.add(flagMesh);
      flags.push({
        mesh: flagMesh,
        basePositions: new Float32Array(flagGeo.attributes.position.array),
      });
    } else {
      // Basketball Hoops
      const addHoop = (hx: number, hz: number, rotY: number) => {
        const hoop = new THREE.Group();
        hoop.position.set(hx, 0.12, hz);
        hoop.rotation.y = rotY;
        const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.12, 3.0, 8)), darkTrimMat);
        post.position.y = 1.5;
        post.castShadow = true;
        const board = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 1.1, 1.6)), fasciaMat);
        board.position.set(0.45, 2.8, 0);
        const rim = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.28, 0.04, 8, 16)),
          trackMat(new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.4 }))
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.set(0.8, 2.5, 0);
        hoop.add(post, board, rim);
        group.add(hoop);
      };

      if (lm.id === 'basketball-east') {
        addHoop(-w / 2 + 0.8, 0, 0);
        addHoop(w / 2 - 0.8, 0, Math.PI);

        // =========================================================
        // BASKETBALL COURT DOME (หลังคาโดมสนามบาส)
        // =========================================================
        const domeEaveY = 5.4;
        const domeArchH = 3.2;
        const domeLenX = w + 1.4;
        const domeSpanZ = d + 1.4;
        const trussXs = [-w * 0.45, -w * 0.15, w * 0.15, w * 0.45];

        // 1. Concrete footings + Steel columns along North & South edges
        for (const cx of trussXs) {
          for (const side of [-1, 1]) {
            const cz = side * (domeSpanZ / 2 - 0.35);
            const footing = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(0.68, 0.45, 0.68)),
              plinthMat
            );
            footing.position.set(cx, 0.225, cz);
            footing.castShadow = true;
            group.add(footing);

            const col = new THREE.Mesh(
              trackGeo(new THREE.CylinderGeometry(0.16, 0.2, domeEaveY - 0.3, 8)),
              fasciaMat
            );
            col.position.set(cx, domeEaveY / 2 + 0.15, cz);
            col.castShadow = true;
            group.add(col);
          }

          // 2. Curved Steel Arch Truss spanning North-South
          const archPoints: THREE.Vector3[] = [];
          const archSegs = 10;
          for (let s = 0; s <= archSegs; s++) {
            const a = (s / archSegs) * Math.PI;
            archPoints.push(
              new THREE.Vector3(
                cx,
                domeEaveY + Math.sin(a) * domeArchH - 0.12,
                -Math.cos(a) * (domeSpanZ / 2 - 0.35)
              )
            );
          }
          const archCurve = new THREE.CatmullRomCurve3(archPoints);
          const trussMesh = new THREE.Mesh(
            trackGeo(new THREE.TubeGeometry(archCurve, 12, 0.12, 6, false)),
            darkTrimMat
          );
          trussMesh.castShadow = true;
          group.add(trussMesh);
        }

        // 3. Longitudinal Eave & Ridge Purlin Beams
        for (const side of [-1, 1]) {
          const eaveBeam = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(domeLenX, 0.28, 0.32)),
            fasciaMat
          );
          eaveBeam.position.set(0, domeEaveY, side * (domeSpanZ / 2 - 0.35));
          group.add(eaveBeam);
        }
        const ridgeBeam = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(domeLenX, 0.22, 0.26)),
          darkTrimMat
        );
        ridgeBeam.position.set(0, domeEaveY + domeArchH - 0.12, 0);
        group.add(ridgeBeam);

        // 4. Low-Poly Barrel-Vault Dome Roof Shell
        const domeGeo = trackGeo(createBarrelDomeRoofGeometry(domeLenX, domeSpanZ, domeArchH, 10));
        const domeMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: '#0284c7',
            roughness: 0.45,
            metalness: 0.12,
            flatShading: true,
            side: THREE.DoubleSide,
          })
        );
        const domeMesh = new THREE.Mesh(domeGeo, domeMat);
        domeMesh.position.y = domeEaveY;
        domeMesh.castShadow = true;
        domeMesh.receiveShadow = true;
        domeMesh.userData.roofMesh = true;
        domeMesh.userData.baseColor = new THREE.Color('#0284c7');
        group.add(domeMesh);

        // 5. Crisp White Skylight Arch Strips on the Dome
        const skylightGeo = trackGeo(createBarrelDomeRoofGeometry(4.2, domeSpanZ + 0.08, domeArchH + 0.05, 10));
        const skylightMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: '#e0f2fe',
            roughness: 0.3,
            metalness: 0.05,
            transparent: true,
            opacity: 0.78,
            side: THREE.DoubleSide,
          })
        );
        for (const sx of [-4.4, 4.4]) {
          const skyBand = new THREE.Mesh(skylightGeo, skylightMat);
          skyBand.position.set(sx, domeEaveY, 0);
          group.add(skyBand);
        }

        // 6. Roof Label Plaque on Dome Crown
        const domeLabelTex = trackTex(createRoofLabelTexture('โดมสนามบาส', '#0284c7', maxAnisotropy));
        const domeLabelMat = trackMat(
          new THREE.MeshStandardMaterial({
            map: domeLabelTex,
            roughness: 0.55,
            polygonOffset: true,
            polygonOffsetFactor: -1,
          })
        );
        const domePlaque = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.5, 0.14, 3.6)), domeLabelMat);
        domePlaque.position.set(0, domeEaveY + domeArchH + 0.06, 0);
        group.add(domePlaque);
      } else {
        addHoop(0, -d / 2 + 0.8, -Math.PI / 2);
        addHoop(0, d / 2 - 0.8, Math.PI / 2);
      }
    }

    addHitbox(lm, group, lm.id === 'basketball-east' ? 9.5 : 3.5);
    root.add(group);
    landmarkGroups.set(lm.id, group);
  };

  const buildThaiPavilion = (px: number, pz: number, roofColor: string, scale = 1): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(px, 0, pz);
    g.scale.setScalar(scale);

    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.35, 3.2)), plinthMat);
    deck.position.y = 0.175;
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);

    const colMat = trackMat(new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.6 }));
    for (const sx of [-1.25, 1.25]) {
      for (const sz of [-1.25, 1.25]) {
        const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 2.2, 8)), colMat);
        col.position.set(sx, 1.45, sz);
        col.castShadow = true;
        g.add(col);
      }
    }

    const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.55, flatShading: true }));
    const roof1 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.6, 1.4, 4)), roofMat);
    roof1.rotation.y = Math.PI / 4;
    roof1.position.y = 3.2;
    roof1.castShadow = true;
    g.add(roof1);

    const spire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.16, 0.65, 6)), goldMat);
    spire.position.y = 4.1;
    g.add(spire);

    return g;
  };

  const buildGardenZone = (lm: CampusLandmark) => {
    const group = new THREE.Group();
    group.position.set(...lm.position);
    const [w, , d] = lm.size;

    const lawn = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, 0.14, d)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.92 }))
    );
    lawn.position.y = 0.07;
    lawn.receiveShadow = true;
    group.add(lawn);

    if (lm.id === 'pavilions-west') {
      group.add(buildThaiPavilion(-2.0, 0.5, '#b45309', 0.95));
      group.add(buildThaiPavilion(2.2, 0.5, '#b45309', 0.95));
    } else if (lm.id === 'garden-east') {
      // Two cute blue-roofed gazebos matching Image 3 & Image 5!
      group.add(buildThaiPavilion(-2.8, 3.6, '#0284c7', 1.0));
      group.add(buildThaiPavilion(2.2, 3.6, '#0284c7', 1.0));

      // Circular blue fountain pond matching Image 1
      const rim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.1, 2.3, 0.45, 16)), fasciaMat);
      rim.position.set(0.5, 0.25, -3.2);
      rim.castShadow = true;
      group.add(rim);

      const pondWater = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.85, 1.85, 0.35, 16)), waterMat);
      pondWater.position.set(0.5, 0.35, -3.2);
      group.add(pondWater);

      // Red flower hedge border matching Image 3
      const hedgeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e11d48', roughness: 0.85 }));
      const hedge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.5, 0.55, 0.7)), hedgeMat);
      hedge.position.set(-0.3, 0.35, 6.2);
      hedge.castShadow = true;
      group.add(hedge);

      // Corner reception pavilion at SE corner of garden
      group.add(buildThaiPavilion(4.8, 5.5, '#ea580c', 0.85));
    }

    addHitbox(lm, group, 4.8);
    root.add(group);
    landmarkGroups.set(lm.id, group);
  };

  const buildCollegeMonumentSign = (signTex: THREE.Texture): THREE.Group => {
    const signGroup = new THREE.Group();
    const maroonMat = trackMat(new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.65 }));
    const signFrontMat = trackMat(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 }));
    const shrubMat = trackMat(new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.9 }));

    // Stone base flush with wall centerline
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.8, 0.65, 1.25)), plinthMat);
    base.position.y = 0.325;
    base.castShadow = true;
    signGroup.add(base);

    // Main straight maroon wall with gold college emblem & Thai/EN lettering
    const wall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.4, 3.2, 0.72)), [
      maroonMat,
      maroonMat,
      maroonMat,
      maroonMat,
      signFrontMat,
      signFrontMat,
    ]);
    wall.position.y = 0.65 + 1.6;
    wall.castShadow = true;
    wall.userData.roofMesh = true;
    wall.userData.baseColor = new THREE.Color('#7f1d1d');
    signGroup.add(wall);

    // Straight stepped gable pediment flush with the sign wall (Image 2)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-2.6, 0);
    gableShape.lineTo(2.6, 0);
    gableShape.lineTo(2.6, 0.28);
    gableShape.lineTo(1.5, 0.28);
    gableShape.lineTo(0, 1.05);
    gableShape.lineTo(-1.5, 0.28);
    gableShape.lineTo(-2.6, 0.28);
    gableShape.closePath();
    const crestGeo = trackGeo(
      new THREE.ExtrudeGeometry(gableShape, { depth: 0.72, bevelEnabled: false })
    );
    crestGeo.translate(0, 0, -0.36);
    const crest = new THREE.Mesh(crestGeo, maroonMat);
    crest.position.y = 3.85;
    crest.castShadow = true;
    signGroup.add(crest);

    // Manicured dark green hedge neatly in front facing the road
    const shrubs = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.0, 0.6, 0.52)), shrubMat);
    shrubs.position.set(0, 0.3, 0.72);
    shrubs.castShadow = true;
    signGroup.add(shrubs);

    return signGroup;
  };

  const sharedSchoolSignTex = trackTex(createSchoolSignTexture(maxAnisotropy));

  const buildEntranceOrSign = (lm: CampusLandmark) => {
    const group = new THREE.Group();
    group.position.set(...lm.position);

    if (lm.id === 'side-gate') {
      // Side Gate + Orange Guardhouse (from Image 1)
      group.add(buildThaiPavilion(-2.8, -0.8, '#f97316', 0.9));

      const pillar1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 3.0, 0.9)), brickPillarMat);
      pillar1.position.set(-0.5, 1.5, 0.2);
      pillar1.castShadow = true;
      const pillar2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 3.0, 0.9)), brickPillarMat);
      pillar2.position.set(4.5, 1.5, 0.2);
      pillar2.castShadow = true;
      group.add(pillar1, pillar2);

      const arch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.55, 0.55)), brickPillarMat);
      arch.position.set(2.0, 3.1, 0.2);
      group.add(arch);
    } else if (lm.id === 'front-gate') {
      // East Front Gate at z_rel = +3.5 (world z = 10.7) aligned on x = 49.2 facing ถนนคชสาร (+X)
      const p1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 3.6, 0.9)), fasciaMat);
      p1.position.set(0, 1.8, 0.6);
      p1.castShadow = true;
      const p2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 3.6, 0.9)), fasciaMat);
      p2.position.set(0, 1.8, 6.4);
      p2.castShadow = true;
      const arch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.6, 6.8)), fasciaMat);
      arch.position.set(0, 3.7, 3.5);
      group.add(p1, p2, arch);

      // Decorative white arched gate fitting cleanly underneath the top beam
      const gateArch = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(2.1, 0.08, 8, 16, Math.PI)),
        fasciaMat
      );
      gateArch.rotation.y = Math.PI / 2;
      gateArch.position.set(0, 1.35, 3.5);
      group.add(gateArch);

      // College Front Sign placed flush on the RIGHT side next to the entrance by ถนนคชสาร
      const rightSideSign = buildCollegeMonumentSign(sharedSchoolSignTex);
      rightSideSign.rotation.y = Math.PI / 2;
      rightSideSign.position.set(0, 0, -5.25);
      group.add(rightSideSign);
    }

    addHitbox(lm, group, 5.4);
    root.add(group);
    landmarkGroups.set(lm.id, group);
  };

  for (const lm of CAMPUS_LANDMARKS) {
    if (lm.category === 'academic' || lm.id === 'canteen') {
      buildAcademicBuilding(lm);
    } else if (lm.category === 'sport') {
      buildSportsField(lm);
    } else if (lm.id === 'pavilions-west' || lm.id === 'garden-east') {
      buildGardenZone(lm);
    } else {
      buildEntranceOrSign(lm);
    }
  }

  // Extra detail from Image 1: Top-left corner red pavilion + tiny blue shed
  root.add(buildThaiPavilion(-43, -24.5, '#dc2626', 1.1));
  const tinyBlueShed = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.5, 2.2, 3.5)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.6 }))
  );
  tinyBlueShed.position.set(-46.8, 1.1, -24.5);
  tinyBlueShed.castShadow = true;
  root.add(tinyBlueShed);

  // Bottom-left blue fountain pond in tree grid (Image 1)
  const swLawn = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(16, 0.14, 15)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.92 }))
  );
  swLawn.position.set(-40.5, 0.05, 17);
  swLawn.receiveShadow = true;
  root.add(swLawn);

  const swFountainRim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.7, 1.9, 0.4, 16)), fasciaMat);
  swFountainRim.position.set(-37.5, 0.25, 19.5);
  root.add(swFountainRim);
  const swFountainWater = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.45, 1.45, 0.3, 16)), waterMat);
  swFountainWater.position.set(-37.5, 0.35, 19.5);
  root.add(swFountainWater);

  // =========================================================
  // 4. INSTANCED LOW-POLY TREES & STREETLAMPS
  // =========================================================
  const treePositions: Array<{ x: number; z: number; scale: number; tint: string }> = [
    // SW 3x3 tree grid (Image 1)
    ...[-45.5, -42.0, -38.5].flatMap((tx) =>
      [12.5, 16.5, 20.5].map((tz) => ({ x: tx, z: tz, scale: 0.95, tint: '#22c55e' }))
    ),
    // South wall lining trees
    ...[-34, -30, -26, -12, -8, -4, 0, 12, 16, 20, 24, 34, 38, 42].map((tx) => ({
      x: tx,
      z: 23.8,
      scale: 0.85,
      tint: '#16a34a',
    })),
    // East wall / ถนนคชสาร trees (clear of front gate & college sign)
    ...[-25, -20, -15, -10, -5, 16, 22].map((tz) => ({
      x: 47.4,
      z: tz,
      scale: 0.9,
      tint: '#15803d',
    })),
    // Around East Basketball court & Morakot
    { x: 11.5, z: -9.5, scale: 1.0, tint: '#22c55e' },
    { x: 24.5, z: -9.5, scale: 1.0, tint: '#16a34a' },
    { x: 30.5, z: -9.5, scale: 0.95, tint: '#22c55e' },
    { x: 14.5, z: 9.8, scale: 1.0, tint: '#15803d' },
    // Far West big trees
    { x: -45.5, z: -18.5, scale: 1.55, tint: '#15803d' },
    { x: -45.0, z: -6.5, scale: 1.05, tint: '#22c55e' },
    // Canal roadside greenery
    ...[-24, -14, -4, 6, 16, 26].map((tz) => ({ x: 67.5, z: tz, scale: 1.05, tint: '#4ade80' })),
  ];

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 1.6, 7));
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.9 }));
  const canopyGeo = trackGeo(new THREE.IcosahedronGeometry(1.15, 1));
  const canopyMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82, flatShading: true }));

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treePositions.length);
  trunkInst.castShadow = true;
  canopyInst.castShadow = true;
  canopyInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  treePositions.forEach((tp, idx) => {
    const jitter = 0.92 + ((idx * 17) % 16) / 100;
    const s = tp.scale * jitter;

    dummy.position.set(tp.x, 0.8 * s, tp.z);
    dummy.rotation.set(0, (idx * 1.1) % Math.PI, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tp.x, 2.25 * s, tp.z);
    dummy.scale.set(s * 1.05, s * 1.1, s * 1.05);
    dummy.updateMatrix();
    canopyInst.setMatrixAt(idx, dummy.matrix);

    tmpColor.set(tp.tint);
    canopyInst.setColorAt(idx, tmpColor);
  });

  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();
  root.add(trunkInst, canopyInst);

  // Streetlamps along South Road & ถนนคชสาร
  const lampBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: new THREE.Color('#fde047'),
      emissiveIntensity: 0.15,
      roughness: 0.3,
    })
  );
  lampBulbMaterials.push(lampBulbMat);

  const lampCoords: Array<[number, number]> = [
    [-42, 26.8],
    [-26, 26.8],
    [-10, 26.8],
    [6, 26.8],
    [22, 26.8],
    [38, 26.8],
    [50.6, -22],
    [50.6, -6],
    [50.6, 18],
  ];
  lampCoords.forEach(([lx, lz]) => {
    const lampGroup = new THREE.Group();
    lampGroup.position.set(lx, 0, lz);
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 4.2, 6)), darkTrimMat);
    pole.position.y = 2.1;
    pole.castShadow = true;
    const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 8, 8)), lampBulbMat);
    bulb.position.y = 4.3;
    lampGroup.add(pole, bulb);
    root.add(lampGroup);
  });

  // =========================================================
  // 5. CUTE LOW-POLY VEHICLES (RED SONGTHAEW & CARS)
  // =========================================================
  const buildCuteVehicle = (
    bodyColor: string,
    isSongthaew: boolean,
    axis: 'x' | 'z',
    fixedCoord: number,
    min: number,
    max: number,
    speed: number,
    direction: 1 | -1
  ) => {
    const car = new THREE.Group();
    const bodyMat = trackMat(new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.42, metalness: 0.12 }));
    const wheelMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 }));
    const cabinGlassMat = trackMat(new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.2, metalness: 0.3 }));

    // Chassis
    const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 0.85, 1.45)), bodyMat);
    chassis.position.y = 0.68;
    chassis.castShadow = true;
    car.add(chassis);

    // Cabin / Songthaew roof
    const cabin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(isSongthaew ? 2.1 : 1.5, 0.78, 1.3)),
      isSongthaew ? bodyMat : cabinGlassMat
    );
    cabin.position.set(isSongthaew ? -0.15 : 0.1, 1.45, 0);
    cabin.castShadow = true;
    car.add(cabin);

    if (isSongthaew) {
      // White roof trim on Chiang Mai Red Songthaew
      const whiteRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.16, 1.36)), fasciaMat);
      whiteRoof.position.set(-0.15, 1.9, 0);
      car.add(whiteRoof);
    }

    // Wheels
    const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10));
    for (const wx of [-0.85, 0.85]) {
      for (const wz of [-0.72, 0.72]) {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.rotation.x = Math.PI / 2;
        w.position.set(wx, 0.32, wz);
        car.add(w);
      }
    }

    if (axis === 'x') {
      car.position.set((min + max) / 2, 0.06, fixedCoord);
      car.rotation.y = direction === 1 ? 0 : Math.PI;
    } else {
      car.position.set(fixedCoord, 0.06, (min + max) / 2);
      car.rotation.y = direction === 1 ? -Math.PI / 2 : Math.PI / 2;
    }

    root.add(car);
    vehicles.push({ group: car, axis, min, max, speed, direction });
  };

  // Two cute Red Songthaews & two pastel cars on South Road and Khotchasan Rd
  buildCuteVehicle('#dc2626', true, 'x', 29.2, -62, 62, 6.8, -1);
  buildCuteVehicle('#38bdf8', false, 'x', 33.8, -62, 62, 8.2, 1);
  buildCuteVehicle('#dc2626', true, 'z', 53.5, -42, 42, 6.2, 1);
  buildCuteVehicle('#facc15', false, 'z', 57.5, -42, 42, 7.4, -1);

  // =========================================================
  // 6. DISTANT DOI SUTHEP HILLS & DRIFTING CLOUDS
  // =========================================================
  const hillMat1 = trackMat(new THREE.MeshStandardMaterial({ color: '#6ee7b7', roughness: 0.95, flatShading: true }));
  const hillMat2 = trackMat(new THREE.MeshStandardMaterial({ color: '#34d399', roughness: 0.95, flatShading: true }));
  const hillsData = [
    { x: -95, z: -105, r: 44, h: 32, mat: hillMat1 },
    { x: -45, z: -115, r: 52, h: 42, mat: hillMat2 },
    { x: 15, z: -110, r: 46, h: 34, mat: hillMat1 },
    { x: 75, z: -105, r: 38, h: 26, mat: hillMat2 },
  ];
  hillsData.forEach((hd) => {
    const hill = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(hd.r, hd.h, 7)), hd.mat);
    hill.position.set(hd.x, hd.h * 0.42, hd.z);
    root.add(hill);
  });

  // Low-poly neighborhood context blocks outside the campus
  const ctxBlockMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.85 }));
  const ctxRoofMat = trackMat(new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.75 }));
  const contextBlocks: Array<[number, number, number, number, number]> = [
    [-72, -16, 14, 5, 10],
    [-70, 6, 12, 4, 14],
    [76, -18, 12, 6, 12],
    [78, 12, 14, 5, 12],
    [-35, -48, 18, 4.5, 9],
    [15, -48, 16, 5, 9],
  ];
  contextBlocks.forEach(([bx, bz, bw, bh, bd]) => {
    const b = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bw, bh, bd)), ctxBlockMat);
    b.position.set(bx, bh / 2, bz);
    b.receiveShadow = true;
    const r = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bw + 0.6, 0.6, bd + 0.6)), ctxRoofMat);
    r.position.set(bx, bh + 0.3, bz);
    root.add(b, r);
  });

  // Fluffy Low-Poly Clouds
  const cloudMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true }));
  const cloudSpecs: Array<[number, number, number, number]> = [
    [-45, 34, -36, 1.3],
    [18, 38, -42, 1.5],
    [54, 33, -10, 1.1],
    [-25, 36, 14, 1.0],
  ];
  cloudSpecs.forEach(([cx, cy, cz, cs]) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(cs);
    const p1 = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(2.6, 1)), cloudMat);
    const p2 = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(2.0, 1)), cloudMat);
    p2.position.set(2.4, -0.3, 0.3);
    const p3 = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(1.9, 1)), cloudMat);
    p3.position.set(-2.2, -0.4, -0.2);
    cg.add(p1, p2, p3);
    root.add(cg);
    clouds.push(cg);
  });

  return {
    root,
    hitboxes,
    landmarkGroups,
    vehicles,
    flags,
    clouds,
    lampBulbMaterials,
    windowMaterials,
    disposables: { geometries, materials, textures },
  };
}
