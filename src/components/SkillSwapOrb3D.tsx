import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Module-scoped reusable helpers (zero GC inside animation loop)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export const SkillSwapOrb3D: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Detect software WebGL from GPU renderer string (never UA)
    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) {
        setFallbackMode(true);
        return;
      }
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      setFallbackMode(true);
      return;
    }

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallbackMode(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 480;
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Procedural Studio Environment Map for metallic & iridescent reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.15, 6.2);

    // Balanced 3-point + hemisphere studio rig
    const hemiLight = new THREE.HemisphereLight(0x8b5cf6, 0x0b1020, 1.0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfef9ec, 2.4);
    keyLight.position.set(4.5, 5.2, 5.0);
    scene.add(keyLight);

    const rimLimeLight = new THREE.DirectionalLight(0xc4ff33, 2.2);
    rimLimeLight.position.set(-4.8, 2.6, -2.4);
    scene.add(rimLimeLight);

    const fillCobaltLight = new THREE.PointLight(0x3b82f6, 3.2, 14);
    fillCobaltLight.position.set(2.4, -3.2, 2.8);
    scene.add(fillCobaltLight);

    // Composite multi-part hero group representing Peer Skill Exchange
    const sculptureGroup = new THREE.Group();
    scene.add(sculptureGroup);

    const disposables: { dispose: () => void }[] = [envTexture];

    // Part 1: Interlocking iridescent violet-obsidian torus knot (primary silhouette)
    const knotGeo = new THREE.TorusKnotGeometry(1.14, 0.24, 180, 32, 2, 3);
    const knotMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#271c5c'),
      metalness: 0.88,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      iridescence: 0.92,
      iridescenceIOR: 1.42,
      iridescenceThicknessRange: [160, 480],
    });
    const knotMesh = new THREE.Mesh(knotGeo, knotMat);
    sculptureGroup.add(knotMesh);
    disposables.push(knotGeo, knotMat);

    // Part 2: Brushed titanium secondary orbital band (distinct roughness + metalness)
    const ringGeo = new THREE.TorusGeometry(1.76, 0.052, 24, 128);
    const ringMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#475569'),
      metalness: 0.94,
      roughness: 0.26,
      clearcoat: 0.4,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.set(Math.PI * 0.34, Math.PI * 0.16, 0);
    sculptureGroup.add(ringMesh);
    disposables.push(ringGeo, ringMat);

    // Part 3: Precision electric-lime exchange ring (accent highlight)
    const limeRingGeo = new THREE.TorusGeometry(2.04, 0.022, 16, 128);
    const limeRingMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#c4ff33'),
      emissive: new THREE.Color('#9be816'),
      emissiveIntensity: 0.85,
      metalness: 0.45,
      roughness: 0.42,
    });
    const limeRingMesh = new THREE.Mesh(limeRingGeo, limeRingMat);
    limeRingMesh.rotation.set(-Math.PI * 0.28, Math.PI * 0.22, Math.PI * 0.12);
    sculptureGroup.add(limeRingMesh);
    disposables.push(limeRingGeo, limeRingMat);

    // Part 4: Faceted cobalt-cyan crystalline core
    const coreGeo = new THREE.IcosahedronGeometry(0.42, 0);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#38bdf8'),
      emissive: new THREE.Color('#1d4ed8'),
      emissiveIntensity: 0.35,
      metalness: 0.25,
      roughness: 0.12,
      clearcoat: 1.0,
      iridescence: 0.7,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    sculptureGroup.add(coreMesh);
    disposables.push(coreGeo, coreMat);

    // Part 5: Geodesic structural cage around core
    const cageGeo = new THREE.IcosahedronGeometry(0.62, 1);
    const cageMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#a78bfa'),
      wireframe: true,
      transparent: true,
      opacity: 0.28,
    });
    const cageMesh = new THREE.Mesh(cageGeo, cageMat);
    sculptureGroup.add(cageMesh);
    disposables.push(cageGeo, cageMat);

    // Part 6: Dual orbiting credit-token satellites (mentor & learner exchange pair)
    const satGeo = new THREE.OctahedronGeometry(0.12, 0);
    const satLimeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#c4ff33'),
      emissive: new THREE.Color('#c4ff33'),
      emissiveIntensity: 0.7,
      metalness: 0.5,
      roughness: 0.25,
    });
    const satVioletMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#a78bfa'),
      emissive: new THREE.Color('#7c3aed'),
      emissiveIntensity: 0.7,
      metalness: 0.5,
      roughness: 0.25,
    });
    const satA = new THREE.Mesh(satGeo, satLimeMat);
    const satB = new THREE.Mesh(satGeo, satVioletMat);
    sculptureGroup.add(satA, satB);
    disposables.push(satGeo, satLimeMat, satVioletMat);

    // Part 7: Instanced peer-network constellation nodes (42 nodes)
    const NODE_COUNT = 42;
    const nodeGeo = new THREE.SphereGeometry(0.036, 12, 12);
    const nodeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffffff'),
      emissive: new THREE.Color('#22263a'),
      metalness: 0.3,
      roughness: 0.35,
    });
    const nodeInstances = new THREE.InstancedMesh(nodeGeo, nodeMat, NODE_COUNT);
    nodeInstances.frustumCulled = false;

    const paletteHex = [0xc4ff33, 0x8b5cf6, 0x38bdf8, 0x60a5fa];
    const nodeCoords: [number, number, number][] = [];

    for (let i = 0; i < NODE_COUNT; i++) {
      // Golden-angle Fibonacci sphere distribution around radius 2.25..2.85
      const phi = Math.acos(1 - (2 * (i + 0.5)) / NODE_COUNT);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const radius = 2.25 + ((i * 7) % 5) * 0.14;
      const x = radius * Math.sin(phi) * Math.cos(theta);
      const y = radius * Math.cos(phi) * 0.88;
      const z = radius * Math.sin(phi) * Math.sin(theta);
      nodeCoords.push([x, y, z]);

      _dummy.position.set(x, y, z);
      const scale = 0.85 + ((i * 13) % 4) * 0.15;
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      nodeInstances.setMatrixAt(i, _dummy.matrix);

      _color.setHex(paletteHex[i % paletteHex.length]);
      nodeInstances.setColorAt(i, _color);
    }
    nodeInstances.instanceMatrix.needsUpdate = true;
    if (nodeInstances.instanceColor) nodeInstances.instanceColor.needsUpdate = true;
    nodeInstances.computeBoundingSphere();

    const cloudGroup = new THREE.Group();
    cloudGroup.add(nodeInstances);
    sculptureGroup.add(cloudGroup);
    disposables.push(nodeGeo, nodeMat);

    // Part 8: Subtle connecting network filaments between close peer nodes
    const linePositions: number[] = [];
    for (let i = 0; i < NODE_COUNT; i++) {
      for (let j = i + 1; j < NODE_COUNT; j++) {
        const dx = nodeCoords[i][0] - nodeCoords[j][0];
        const dy = nodeCoords[i][1] - nodeCoords[j][1];
        const dz = nodeCoords[i][2] - nodeCoords[j][2];
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq < 1.95) {
          linePositions.push(
            nodeCoords[i][0],
            nodeCoords[i][1],
            nodeCoords[i][2],
            nodeCoords[j][0],
            nodeCoords[j][1],
            nodeCoords[j][2],
          );
        }
      }
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#8b5cf6'),
      transparent: true,
      opacity: 0.2,
    });
    const networkLines = new THREE.LineSegments(lineGeo, lineMat);
    cloudGroup.add(networkLines);
    disposables.push(lineGeo, lineMat);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Pointer parallax state
    const pointerTarget = { x: 0, y: 0 };
    const pointerCurrent = { x: 0, y: 0 };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      pointerTarget.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointerTarget.y = THREE.MathUtils.clamp(ny, -1, 1);
    };

    const handlePointerLeave = () => {
      pointerTarget.x = 0;
      pointerTarget.y = 0;
    };

    container.addEventListener('pointermove', handlePointerMove);
    container.addEventListener('pointerleave', handlePointerLeave);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        if (prefersReducedMotion) {
          renderer.render(scene, camera);
        }
      }
    });
    resizeObserver.observe(container);

    let disposed = false;
    let frameId = 0;
    let timeoutId = 0;
    const clock = new THREE.Clock();

    function updateScene(elapsed: number, delta: number) {
      pointerCurrent.x = THREE.MathUtils.damp(pointerCurrent.x, pointerTarget.x, 4.5, delta);
      pointerCurrent.y = THREE.MathUtils.damp(pointerCurrent.y, pointerTarget.y, 4.5, delta);

      knotMesh.rotation.y = elapsed * 0.24;
      knotMesh.rotation.x = Math.sin(elapsed * 0.35) * 0.18;

      ringMesh.rotation.z = elapsed * 0.2;
      limeRingMesh.rotation.z = -elapsed * 0.28;

      coreMesh.rotation.y = -elapsed * 0.5;
      coreMesh.rotation.x = elapsed * 0.32;
      cageMesh.rotation.y = elapsed * 0.35;

      // Orbit satellites cleanly around the exchange rings
      const orbitA = elapsed * 0.9;
      satA.position.set(Math.cos(orbitA) * 2.04, Math.sin(orbitA) * 1.18, Math.sin(orbitA) * 1.55);
      satA.rotation.y = elapsed * 1.5;

      const orbitB = orbitA + Math.PI;
      satB.position.set(Math.cos(orbitB) * 1.76, -Math.sin(orbitB) * 1.15, Math.sin(orbitB) * 1.25);
      satB.rotation.x = elapsed * 1.3;

      cloudGroup.rotation.y = -elapsed * 0.08;
      cloudGroup.rotation.x = Math.sin(elapsed * 0.15) * 0.08;

      sculptureGroup.rotation.y = pointerCurrent.x * 0.32;
      sculptureGroup.rotation.x = -pointerCurrent.y * 0.22;
      sculptureGroup.position.y = Math.sin(elapsed * 0.8) * 0.08;
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          timeoutId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          timeoutId = window.setTimeout(cb, 80);
        }
      };
      timeoutId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      updateScene(elapsed, delta);
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (prefersReducedMotion) {
      updateScene(1.2, 0.016);
      renderer.render(scene, camera);
    } else {
      tick();
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(timeoutId);
      resizeObserver.disconnect();
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (fallbackMode) {
    return (
      <div className="relative flex h-full min-h-[380px] w-full items-center justify-center rounded-2xl border border-white/[0.08] bg-[#0B0E17] overflow-hidden">
        <svg viewBox="0 0 420 420" className="h-80 w-80" aria-label="SkillSwap interlocking exchange emblem">
          <defs>
            <linearGradient id="orbFallbackGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#8B5CF6" />
              <stop offset="55%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#C4FF33" />
            </linearGradient>
          </defs>
          <circle cx="210" cy="210" r="145" fill="none" stroke="url(#orbFallbackGrad)" strokeWidth="2.5" strokeOpacity="0.65" />
          <ellipse cx="210" cy="210" rx="165" ry="72" transform="rotate(-28 210 210)" fill="none" stroke="#C4FF33" strokeWidth="2" />
          <ellipse cx="210" cy="210" rx="165" ry="72" transform="rotate(32 210 210)" fill="none" stroke="#8B5CF6" strokeWidth="2.5" />
          <polygon points="210,140 270,210 210,280 150,210" fill="#182038" stroke="#38BDF8" strokeWidth="2" />
        </svg>
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-[380px] lg:min-h-[500px] w-full overflow-hidden rounded-3xl bg-[#10131C] shadow-2xl">
      {/* Subtle atmospheric glow behind canvas */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 52% 46%, rgba(139, 92, 246, 0.22) 0%, rgba(59, 130, 246, 0.10) 36%, rgba(183, 255, 53, 0.06) 58%, rgba(9, 11, 16, 0) 78%)',
        }}
      />
      {/* Isolated WebGL mount container */}
      <div ref={containerRef} className="relative z-10 h-full w-full cursor-grab active:cursor-grabbing" />
      {/* Clean opaque corner annotations (no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute bottom-4 left-4 right-4 z-20 flex items-center justify-between text-xs text-[#9299A8]">
        <span className="bg-[#090B10]/85 px-3 py-1.5 rounded-xl font-mono tabular-nums">
          1 hr taught = 1 hr learned
        </span>
        <span className="bg-[#090B10]/85 px-3 py-1.5 rounded-xl">
          Move cursor to orbit
        </span>
      </div>
    </div>
  );
};
