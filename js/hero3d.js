/**
 * Aitmaad Engineering - 3D Steel Portal Frame Hero
 * Reworked for smoothness: clean assembly animation, delta-clamped render loop,
 * frame-rate-independent easing, WebGL context-loss recovery, and full teardown.
 */

export class Hero3DScene {
  constructor(canvasContainerId) {
    this.container = document.getElementById(canvasContainerId);
    this.fallbackEl = document.querySelector('.hero-fallback-bg');
    if (!this.container) return;

    this.checkReducedMotion();
    if (this.reducedMotion || window.matchMedia('(max-width: 768px)').matches || window.matchMedia('(pointer: coarse)').matches) {
      this.activateFallback();
      return;
    }

    this.mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };
    this.isPaused = false;
    this.members = [];
    this._disposed = false;

    // Bind handlers once so they can be removed on destroy.
    this._onResize = this.onResize.bind(this);
    this._onPointerMove = this.onPointerMove.bind(this);
    this._onVisibility = this.onVisibility.bind(this);
    this._onContextLost = this.onContextLost.bind(this);
    this._onContextRestored = this.onContextRestored.bind(this);
    this._tick = this.tick.bind(this);

    this.init();
  }

  checkReducedMotion() {
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  activateFallback() {
    if (this.fallbackEl) this.fallbackEl.classList.add('active');
  }

  init() {
    if (typeof THREE === 'undefined') {
      console.warn('Three.js not loaded, triggering fallback.');
      this.activateFallback();
      return;
    }

    try {
      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;

      this.scene = new THREE.Scene();
      this.scene.fog = new THREE.FogExp2(0x071218, 0.018);

      const isMobile = width < 768;
      this.isMobile = isMobile;

      // Camera base positions kept as fields so the loop reads one source of truth.
      this.camBase = {
        x: isMobile ? 8 : 22,
        y: isMobile ? 12 : 14,
        z: isMobile ? 22 : 28,
        lookY: isMobile ? 3.5 : 4.5
      };
      this.camera = new THREE.PerspectiveCamera(isMobile ? 65 : 45, width / height, 0.1, 1000);
      this.camera.position.set(this.camBase.x, this.camBase.y, this.camBase.z);
      this.camera.lookAt(0, this.camBase.lookY, 0);

      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setSize(width, height);
      // Cap pixel ratio at 1.75 — sharper than 1, far cheaper than 2+ on retina.
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = isMobile ? 1.4 : 1.1;
      this.container.appendChild(this.renderer.domElement);

      // Lights
      this.scene.add(new THREE.AmbientLight(0x2A3B4D, isMobile ? 2.2 : 1.4));

      const keyLight = new THREE.DirectionalLight(0xEE1C25, isMobile ? 3.2 : 2.0);
      keyLight.position.set(20, 30, 20);
      this.scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xF8F9FA, isMobile ? 2.4 : 1.6);
      fillLight.position.set(-20, 15, -15);
      this.scene.add(fillLight);

      if (isMobile) {
        const rimLight = new THREE.DirectionalLight(0x4FA8FF, 1.8);
        rimLight.position.set(0, -10, -20);
        this.scene.add(rimLight);
      }

      // Warm accent point light — adds depth and a premium glow around the
      // structure's centre without flattening the directional key/fill.
      this.accentLight = new THREE.PointLight(0xEE1C25, isMobile ? 1.4 : 1.1, 70, 2);
      this.accentLight.position.set(0, 9, 6);
      this.scene.add(this.accentLight);

      // Ground blueprint grid
      this.grid = new THREE.GridHelper(60, 30, 0xEE1C25, 0x22364A);
      this.grid.position.y = -0.05;
      this.grid.material.opacity = isMobile ? 0.45 : 0.28;
      this.grid.material.transparent = true;
      this.scene.add(this.grid);

      this.buildPortalStructure();

      // Listeners
      window.addEventListener('resize', this._onResize, { passive: true });
      window.addEventListener('pointermove', this._onPointerMove, { passive: true });
      document.addEventListener('visibilitychange', this._onVisibility);
      this.renderer.domElement.addEventListener('webglcontextlost', this._onContextLost, false);
      this.renderer.domElement.addEventListener('webglcontextrestored', this._onContextRestored, false);

      this.setupObserver();

      this.clock = new THREE.Clock();
      this.elapsed = 0; // our own accumulator (clamped) — never jumps after tab switch
      this.tick();
    } catch (e) {
      console.warn('WebGL init failed, activating fallback hero', e);
      this.activateFallback();
    }
  }

  buildPortalStructure() {
    this.structureGroup = new THREE.Group();
    this.scene.add(this.structureGroup);

    this.steelMaterial = new THREE.MeshStandardMaterial({
      color: 0x3A4D5F, metalness: 0.75, roughness: 0.35
    });
    this.jointMaterial = new THREE.MeshStandardMaterial({
      color: 0xEE1C25, metalness: 0.85, roughness: 0.2,
      emissive: 0xEE1C25, emissiveIntensity: 0.35
    });

    const bayCount = 5;
    const baySpacing = 6;
    const span = 16;
    const columnHeight = 7.5;
    const apexHeight = 10.5;

    const createIBeam = (length, depth = 0.45, flangeWidth = 0.25, thickness = 0.05) => {
      const group = new THREE.Group();
      group.add(new THREE.Mesh(new THREE.BoxGeometry(thickness, depth, length), this.steelMaterial));
      const flangeGeo = new THREE.BoxGeometry(flangeWidth, thickness, length);
      const top = new THREE.Mesh(flangeGeo, this.steelMaterial); top.position.y = depth / 2; group.add(top);
      const bot = new THREE.Mesh(flangeGeo, this.steelMaterial); bot.position.y = -depth / 2; group.add(bot);
      return group;
    };

    let idx = 0;
    for (let b = 0; b < bayCount; b++) {
      const z = (b - (bayCount - 1) / 2) * baySpacing;

      const leftCol = createIBeam(columnHeight);
      leftCol.rotation.x = Math.PI / 2;
      leftCol.position.set(-span / 2, columnHeight / 2, z);
      this.registerMember(leftCol, idx++);

      const rightCol = createIBeam(columnHeight);
      rightCol.rotation.x = Math.PI / 2;
      rightCol.position.set(span / 2, columnHeight / 2, z);
      this.registerMember(rightCol, idx++);

      const rafterLen = Math.sqrt((span / 2) ** 2 + (apexHeight - columnHeight) ** 2);
      const rafterAngle = Math.atan2(apexHeight - columnHeight, span / 2);

      const leftRafter = createIBeam(rafterLen);
      leftRafter.position.set(-span / 4, (columnHeight + apexHeight) / 2, z);
      leftRafter.rotation.z = -rafterAngle;
      leftRafter.rotation.y = Math.PI / 2;
      this.registerMember(leftRafter, idx++);

      const rightRafter = createIBeam(rafterLen);
      rightRafter.position.set(span / 4, (columnHeight + apexHeight) / 2, z);
      rightRafter.rotation.z = rafterAngle;
      rightRafter.rotation.y = Math.PI / 2;
      this.registerMember(rightRafter, idx++);

      const apexJoint = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), this.jointMaterial);
      apexJoint.position.set(0, apexHeight, z);
      this.registerMember(apexJoint, idx++);

      const baseL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.15, 0.8), this.jointMaterial);
      baseL.position.set(-span / 2, 0.08, z);
      this.registerMember(baseL, idx++);

      const baseR = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.15, 0.8), this.jointMaterial);
      baseR.position.set(span / 2, 0.08, z);
      this.registerMember(baseR, idx++);
    }

    const purlinGeo = new THREE.BoxGeometry(0.08, 0.12, (bayCount - 1) * baySpacing + 2);
    [
      { x: 0, y: apexHeight + 0.25 },
      { x: -3.5, y: apexHeight - 1.2 }, { x: 3.5, y: apexHeight - 1.2 },
      { x: -7, y: apexHeight - 2.5 }, { x: 7, y: apexHeight - 2.5 },
      { x: -span / 2, y: columnHeight }, { x: span / 2, y: columnHeight }
    ].forEach((pos) => {
      const purlin = new THREE.Mesh(purlinGeo, this.steelMaterial);
      purlin.position.set(pos.x, pos.y, 0);
      this.registerMember(purlin, idx++);
    });
  }

  registerMember(mesh, index) {
    this.structureGroup.add(mesh);
    const targetY = mesh.position.y;
    mesh.userData = {
      targetY,
      startY: targetY + 25 + (index % 5) * 4,
      delay: index * 0.045,
      progress: 0
    };
    // Start hidden and lifted so the assembly actually reads as a build-up
    // (previous version snapped every member to its final spot first — the fix).
    mesh.position.y = mesh.userData.startY;
    mesh.visible = false;
    this.members.push(mesh);
  }

  setupObserver() {
    this.observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => { this.offScreen = !entry.isIntersecting; });
    }, { threshold: 0.05 });
    this.observer.observe(this.container);
  }

  onVisibility() {
    this.tabHidden = document.hidden;
  }

  onResize() {
    if (!this.container || !this.renderer) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;
    const isMobile = width < 768;
    this.isMobile = isMobile;
    this.camBase = {
      x: isMobile ? 8 : 22, y: isMobile ? 12 : 14,
      z: isMobile ? 22 : 28, lookY: isMobile ? 3.5 : 4.5
    };
    this.camera.fov = isMobile ? 65 : 45;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  }

  onPointerMove(e) {
    this.mouse.targetX = (e.clientX / window.innerWidth) * 2 - 1;
    this.mouse.targetY = -(e.clientY / window.innerHeight) * 2 + 1;
  }

  onContextLost(e) {
    e.preventDefault();
    this.contextLost = true;
    this.activateFallback();
  }

  onContextRestored() {
    this.contextLost = false;
    if (this.fallbackEl) this.fallbackEl.classList.remove('active');
  }

  tick() {
    if (this._disposed) return;
    this.rafId = requestAnimationFrame(this._tick);

    // Pause cleanly when off-screen, tab hidden, or context lost — saves battery/GPU.
    if (this.offScreen || this.tabHidden || this.contextLost) {
      this.clock.getDelta(); // consume so the next delta stays small
      return;
    }

    // Clamp delta so returning from a background tab doesn't cause a jump.
    const delta = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += delta;
    const elapsed = this.elapsed;

    // Frame-rate-independent smoothing factor for parallax.
    const lerp = 1 - Math.pow(0.001, delta); // ~fast but smooth, consistent at any fps
    this.mouse.x += (this.mouse.targetX - this.mouse.x) * lerp;
    this.mouse.y += (this.mouse.targetY - this.mouse.y) * lerp;

    if (this.structureGroup) {
      // Gentle continuous rotation + subtle parallax drift (reduced from before so it reads calm).
      this.structureGroup.rotation.y = elapsed * 0.05;
      this.structureGroup.position.x = this.mouse.x * 1.1;
      this.structureGroup.position.z = this.mouse.y * 1.1;
    }

    // Subtle "powered" glow pulse on the red steel joints + accent light.
    if (this.jointMaterial) {
      this.jointMaterial.emissiveIntensity = 0.3 + Math.sin(elapsed * 1.6) * 0.12;
    }
    if (this.accentLight) {
      this.accentLight.intensity = (this.isMobile ? 1.4 : 1.1) + Math.sin(elapsed * 1.6) * 0.25;
    }

    // Camera micro-movement from a single base source.
    this.camera.position.x = this.camBase.x + this.mouse.x * 2.2;
    this.camera.position.y = this.camBase.y + this.mouse.y * 1.6;
    this.camera.lookAt(0, this.camBase.lookY, 0);

    // Assembly drop-in — members fade/slide into place, staggered.
    this.members.forEach((m) => {
      if (elapsed > m.userData.delay && m.userData.progress < 1) {
        m.visible = true;
        m.userData.progress = Math.min(1, m.userData.progress + delta * 1.3);
        const p = m.userData.progress;
        const ease = 1 - Math.pow(1 - p, 4); // quintic ease-out
        m.position.y = m.userData.startY + (m.userData.targetY - m.userData.startY) * ease;
      }
    });

    this.renderer.render(this.scene, this.camera);
  }

  /** Full teardown — call if the hero is ever removed from the DOM. */
  destroy() {
    this._disposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointerMove);
    document.removeEventListener('visibilitychange', this._onVisibility);
    if (this.observer) this.observer.disconnect();
    if (this.renderer) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this._onContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this._onContextRestored);
      this.scene?.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach(mt => mt.dispose());
        }
      });
      this.renderer.dispose();
      this.renderer.domElement.remove();
    }
  }
}
