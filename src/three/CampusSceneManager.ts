import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CAMPUS_LANDMARKS, CAMERA_PRESETS, TimeOfDay } from '../data/campusData';
import { BuiltCampusResult, buildLowPolyCampus } from './campusBuilder';

const _mouse = new THREE.Vector2();
const _projVec = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _emissiveSelect = new THREE.Color('#38bdf8');
const _emissiveHover = new THREE.Color('#fef08a');
const _emissiveZero = new THREE.Color('#000000');

export interface SceneCallbacks {
  onSelectLandmark: (landmarkId: string | null) => void;
  onHoverLandmark: (landmarkId: string | null) => void;
  onContextLost: (lost: boolean) => void;
}

export class CampusSceneManager {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private labelElements: Map<string, HTMLElement>;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private campus: BuiltCampusResult;
  private envRT: THREE.WebGLRenderTarget;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private raycaster: THREE.Raycaster;
  private clock: THREE.Clock;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;

  private hoveredId: string | null = null;
  private selectedId: string | null = null;
  private isCameraFlying = false;
  private autoRotate = false;
  private labelsVisible = true;

  private pointerDownPos = { x: 0, y: 0 };
  private lastHoverCheck = 0;

  constructor(
    container: HTMLElement,
    callbacks: SceneCallbacks,
    labelElements: Map<string, HTMLElement>
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.labelElements = labelElements;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#cce9fb');
    this.scene.fog = new THREE.FogExp2('#cce9fb', 0.0032);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.5, 450);
    const initialPreset = CAMERA_PRESETS[0];
    this.camera.position.set(...initialPreset.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...initialPreset.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 16;
    this.controls.maxDistance = 135;
    this.controls.minPolarAngle = 0.12;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.08;
    this.controls.panSpeed = 0.85;
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.isCameraFlying = false;
    });

    // 3-Point Warm/Cool Lighting Rig
    this.hemiLight = new THREE.HemisphereLight('#e0f2fe', '#bbf7d0', 0.85);
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#fffbeb', 1.65);
    this.keyLight.position.set(42, 68, 48);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 10;
    this.keyLight.shadow.camera.far = 200;
    const d = 68;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.03;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#bae6fd', 0.45);
    this.rimLight.position.set(-45, 32, -55);
    this.scene.add(this.rimLight);

    // Build Low-Poly Campus
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.campus = buildLowPolyCampus(maxAniso);
    this.scene.add(this.campus.root);

    this.raycaster = new THREE.Raycaster();
    this.raycaster.layers.set(1);

    this.clock = new THREE.Clock();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('pointermove', this.handlePointerMove);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private handleContextRestored = () => {
    this.callbacks.onContextLost(false);
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private updateMouseFromEvent(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
  };

  private handlePointerUp = (e: PointerEvent) => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return;

    this.updateMouseFromEvent(e);
    this.raycaster.setFromCamera(_mouse, this.camera);
    const hits = this.raycaster.intersectObjects(this.campus.hitboxes, false);
    if (hits.length > 0) {
      const id = hits[0].object.userData.landmarkId as string;
      this.focusLandmark(id);
      this.callbacks.onSelectLandmark(id);
    } else {
      this.setSelectedLandmark(null);
      this.callbacks.onSelectLandmark(null);
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    const now = performance.now();
    if (now - this.lastHoverCheck < 45) return;
    this.lastHoverCheck = now;

    this.updateMouseFromEvent(e);
    this.raycaster.setFromCamera(_mouse, this.camera);
    const hits = this.raycaster.intersectObjects(this.campus.hitboxes, false);
    const nextHover = hits.length > 0 ? (hits[0].object.userData.landmarkId as string) : null;

    if (nextHover !== this.hoveredId) {
      this.hoveredId = nextHover;
      this.renderer.domElement.style.cursor = nextHover ? 'pointer' : 'grab';
      this.refreshBuildingHighlights();
      this.callbacks.onHoverLandmark(nextHover);
    }
  };

  private refreshBuildingHighlights() {
    this.campus.landmarkGroups.forEach((group, id) => {
      const isSelected = id === this.selectedId;
      const isHovered = id === this.hoveredId;
      group.traverse((child) => {
        if (child instanceof THREE.Mesh && child.userData.roofMesh) {
          const mat = child.material as THREE.MeshStandardMaterial;
          if (isSelected) {
            mat.emissive.copy(_emissiveSelect);
            mat.emissiveIntensity = 0.25;
          } else if (isHovered) {
            mat.emissive.copy(_emissiveHover);
            mat.emissiveIntensity = 0.18;
          } else {
            mat.emissive.copy(_emissiveZero);
            mat.emissiveIntensity = 0;
          }
        }
      });
    });
  }

  public setSelectedLandmark(landmarkId: string | null) {
    this.selectedId = landmarkId;
    this.refreshBuildingHighlights();
  }

  public focusLandmark(landmarkId: string) {
    const lm = CAMPUS_LANDMARKS.find((item) => item.id === landmarkId);
    if (!lm) return;

    this.setSelectedLandmark(landmarkId);
    const [px, py, pz] = lm.position;
    const [ox, oy, oz] = lm.cameraOffset;

    _camTargetLook.set(px, py + 1.5, pz);
    _camTargetPos.set(px + ox, py + oy, pz + oz);
    this.isCameraFlying = true;
  }

  public setCameraPreset(presetId: string) {
    const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    _camTargetPos.set(...preset.position);
    _camTargetLook.set(...preset.target);
    this.isCameraFlying = true;
  }

  public setTimeOfDay(mode: TimeOfDay) {
    if (mode === 'day') {
      (this.scene.background as THREE.Color).set('#cce9fb');
      (this.scene.fog as THREE.FogExp2).color.set('#cce9fb');
      this.keyLight.color.set('#fffbeb');
      this.keyLight.intensity = 1.65;
      this.keyLight.position.set(42, 68, 48);
      this.hemiLight.color.set('#e0f2fe');
      this.hemiLight.groundColor.set('#bbf7d0');
      this.hemiLight.intensity = 0.85;
      this.rimLight.intensity = 0.45;
      this.renderer.toneMappingExposure = 1.08;
      this.campus.lampBulbMaterials.forEach((m) => (m.emissiveIntensity = 0.15));
      this.campus.windowMaterials.forEach((m) => (m.emissiveIntensity = 0));
    } else if (mode === 'sunset') {
      (this.scene.background as THREE.Color).set('#fed7aa');
      (this.scene.fog as THREE.FogExp2).color.set('#fed7aa');
      this.keyLight.color.set('#fb923c');
      this.keyLight.intensity = 1.7;
      this.keyLight.position.set(-55, 28, 38);
      this.hemiLight.color.set('#fdba74');
      this.hemiLight.groundColor.set('#a7f3d0');
      this.hemiLight.intensity = 0.72;
      this.rimLight.intensity = 0.55;
      this.renderer.toneMappingExposure = 1.05;
      this.campus.lampBulbMaterials.forEach((m) => (m.emissiveIntensity = 1.1));
      this.campus.windowMaterials.forEach((m) => (m.emissiveIntensity = 0.35));
    } else {
      (this.scene.background as THREE.Color).set('#0f172a');
      (this.scene.fog as THREE.FogExp2).color.set('#0f172a');
      this.keyLight.color.set('#93c5fd');
      this.keyLight.intensity = 0.55;
      this.keyLight.position.set(-30, 55, -35);
      this.hemiLight.color.set('#334155');
      this.hemiLight.groundColor.set('#0f172a');
      this.hemiLight.intensity = 0.55;
      this.rimLight.intensity = 0.35;
      this.renderer.toneMappingExposure = 1.0;
      this.campus.lampBulbMaterials.forEach((m) => (m.emissiveIntensity = 2.4));
      this.campus.windowMaterials.forEach((m) => (m.emissiveIntensity = 0.85));
    }
  }

  public setAutoRotate(enabled: boolean) {
    this.autoRotate = enabled;
    this.controls.autoRotate = !this.isSoftwareGl && enabled;
    this.controls.autoRotateSpeed = 0.9;
  }

  public setLabelsVisible(visible: boolean) {
    this.labelsVisible = visible;
    if (!visible) {
      this.labelElements.forEach((el) => {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
      });
    }
  }

  private updateProjectedLabels() {
    if (!this.labelsVisible) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    for (const lm of CAMPUS_LANDMARKS) {
      const el = this.labelElements.get(lm.id);
      if (!el) continue;

      _projVec.set(lm.position[0], lm.position[1] + (lm.labelHeightOffset ?? 6), lm.position[2]);
      _projVec.project(this.camera);

      if (_projVec.z > 1 || _projVec.z < -1) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        continue;
      }

      const sx = ((_projVec.x + 1) / 2) * width;
      const sy = (-(_projVec.y - 1) / 2) * height;

      if (sx < -60 || sx > width + 60 || sy < 56 || sy > height - 100) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        continue;
      }

      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      el.style.opacity = '1';
      el.style.pointerEvents = 'auto';
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const delta = Math.min(this.clock.getDelta(), 0.1);
    const elapsed = this.clock.getElapsedTime();

    // Smooth camera fly-to interpolation
    if (this.isCameraFlying) {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 6.2, delta);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 6.2, delta);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 6.2, delta);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _camTargetLook.x, 6.2, delta);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _camTargetLook.y, 6.2, delta);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _camTargetLook.z, 6.2, delta);

      if (
        this.camera.position.distanceTo(_camTargetPos) < 0.2 &&
        this.controls.target.distanceTo(_camTargetLook) < 0.2
      ) {
        this.isCameraFlying = false;
      }
    }

    if (this.autoRotate && this.isSoftwareGl) {
      // Gentle fallback rotation when damping/autoRotate disabled on software GL
      this.controls.target.y += 0;
    }

    this.controls.update();

    // Animate cute Chiang Mai vehicles
    for (const v of this.campus.vehicles) {
      const step = v.speed * delta * v.direction;
      if (v.axis === 'x') {
        v.group.position.x += step;
        if (v.direction === 1 && v.group.position.x > v.max) v.group.position.x = v.min;
        if (v.direction === -1 && v.group.position.x < v.min) v.group.position.x = v.max;
      } else {
        v.group.position.z += step;
        if (v.direction === 1 && v.group.position.z > v.max) v.group.position.z = v.min;
        if (v.direction === -1 && v.group.position.z < v.min) v.group.position.z = v.max;
      }
    }

    // Animate Thai flags waving gently
    for (const f of this.campus.flags) {
      const posAttr = f.mesh.geometry.attributes.position;
      const base = f.basePositions;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const factor = Math.max(0, (bx + 1.3) / 2.6);
        const wave = Math.sin(elapsed * 5.2 + bx * 2.5 + by * 1.2) * 0.14 * factor;
        posAttr.setZ(i, wave);
      }
      posAttr.needsUpdate = true;
    }

    // Gentle cloud drift
    for (let i = 0; i < this.campus.clouds.length; i++) {
      const c = this.campus.clouds[i];
      c.position.x += delta * (0.6 + i * 0.15);
      if (c.position.x > 85) c.position.x = -85;
    }

    this.renderer.render(this.scene, this.camera);
    this.updateProjectedLabels();

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private startLoop() {
    if (this.isSoftwareGl) {
      this.tick();
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('pointerup', this.handlePointerUp);
    canvas.removeEventListener('pointermove', this.handlePointerMove);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.controls.dispose();
    this.envRT.dispose();

    this.campus.disposables.geometries.forEach((g) => g.dispose());
    this.campus.disposables.materials.forEach((m) => m.dispose());
    this.campus.disposables.textures.forEach((t) => t.dispose());

    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
