import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface LoginScene3DProps {
  transitioning?: boolean;
}

function createCrestTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Deep matte obsidian dial face
  const grad = ctx.createRadialGradient(size / 2, size / 2, 60, size / 2, size / 2, size / 2);
  grad.addColorStop(0, '#222126');
  grad.addColorStop(0.7, '#121216');
  grad.addColorStop(1, '#09090B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric hairline rings
  ctx.strokeStyle = 'rgba(201, 162, 75, 0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 435, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(229, 199, 123, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 392, 0, Math.PI * 2);
  ctx.stroke();

  // Luxury chapter ticks
  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isMajor = i % 5 === 0;
    const inner = isMajor ? 394 : 410;
    const outer = 431;
    ctx.strokeStyle = isMajor ? '#E5C77B' : 'rgba(201, 162, 75, 0.45)';
    ctx.lineWidth = isMajor ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(size / 2 + Math.cos(angle) * inner, size / 2 + Math.sin(angle) * inner);
    ctx.lineTo(size / 2 + Math.cos(angle) * outer, size / 2 + Math.sin(angle) * outer);
    ctx.stroke();
  }

  // Top diamond ornament
  ctx.fillStyle = '#E5C77B';
  ctx.beginPath();
  ctx.moveTo(size / 2, 232);
  ctx.lineTo(size / 2 + 16, 256);
  ctx.lineTo(size / 2, 280);
  ctx.lineTo(size / 2 - 16, 256);
  ctx.closePath();
  ctx.fill();

  // Engraved metallic RA monogram
  const textGrad = ctx.createLinearGradient(0, 340, 0, 620);
  textGrad.addColorStop(0, '#F6E6BD');
  textGrad.addColorStop(0.5, '#C9A24B');
  textGrad.addColorStop(1, '#8F6A20');
  ctx.fillStyle = textGrad;
  ctx.font = '700 280px "Playfair Display", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RA', size / 2, 505);

  // Subtle Heritage Subtitle
  ctx.fillStyle = '#E5C77B';
  ctx.font = '500 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('EST. HYDERABAD', size / 2, 680);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 240, 196, 1)');
  grad.addColorStop(0.28, 'rgba(229, 199, 123, 0.85)');
  grad.addColorStop(0.62, 'rgba(201, 162, 75, 0.25)');
  grad.addColorStop(1, 'rgba(201, 162, 75, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export function LoginScene3D({ transitioning = false }: LoginScene3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const transitioningRef = useRef(transitioning);
  transitioningRef.current = transitioning;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Detect software WebGL strictly by renderer string (never UA)
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x09090b);
    scene.fog = new THREE.FogExp2(0x09090b, 0.048);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    camera.position.set(0, 1.35, 11.4);
    camera.lookAt(0, 0.25, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Mandatory studio environment map for brushed metallic gold reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Balanced warm/cool studio lighting rig
    const hemiLight = new THREE.HemisphereLight(0xd9e0ee, 0x261d10, 0.7);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffdf9e, 2.4);
    keyLight.position.set(5.5, 7, 6);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -5;
      keyLight.shadow.camera.right = 5;
      keyLight.shadow.camera.top = 5;
      keyLight.shadow.camera.bottom = -5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc9a24b, 1.5);
    rimLight.position.set(-5, 3, -4);
    scene.add(rimLight);

    const candleLight = new THREE.PointLight(0xffa445, 2.2, 6, 2);
    candleLight.position.set(-1.35, -0.35, 1.55);
    scene.add(candleLight);

    // Shared PBR materials
    const brushedGold = new THREE.MeshPhysicalMaterial({
      color: 0xd4b05c,
      metalness: 0.94,
      roughness: 0.22,
      clearcoat: 0.4,
      clearcoatRoughness: 0.25,
    });
    const brightGold = new THREE.MeshStandardMaterial({
      color: 0xf1d78f,
      metalness: 0.98,
      roughness: 0.14,
    });
    const matteObsidian = new THREE.MeshStandardMaterial({
      color: 0x16161b,
      metalness: 0.18,
      roughness: 0.62,
    });
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xffd27a,
    });

    const disposables: Array<{ dispose: () => void }> = [
      brushedGold,
      brightGold,
      matteObsidian,
      flameMat,
      envTex,
    ];

    // Hero composite assembly: Pedestal + Table + Royal RA Crest + Dining Cloche + Candle
    const heroGroup = new THREE.Group();
    heroGroup.position.set(0, -1.65, 0);
    heroGroup.scale.setScalar(0.84);
    scene.add(heroGroup);

    // 1. Turned brass pedestal base (LatheGeometry)
    const basePoints = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(1.05, 0),
      new THREE.Vector2(1.02, 0.08),
      new THREE.Vector2(0.84, 0.18),
      new THREE.Vector2(0.5, 0.34),
      new THREE.Vector2(0.24, 0.65),
      new THREE.Vector2(0.2, 1.15),
      new THREE.Vector2(0.32, 1.28),
      new THREE.Vector2(0.26, 1.38),
      new THREE.Vector2(0.01, 1.4),
    ];
    const baseGeo = new THREE.LatheGeometry(basePoints, 48);
    const baseMesh = new THREE.Mesh(baseGeo, brushedGold);
    baseMesh.receiveShadow = true;
    baseMesh.castShadow = true;
    heroGroup.add(baseMesh);
    disposables.push(baseGeo);

    // 2. Round obsidian tabletop with brass outer trim
    const topGeo = new THREE.CylinderGeometry(2.1, 2.04, 0.1, 64);
    const topMesh = new THREE.Mesh(topGeo, matteObsidian);
    topMesh.position.y = 1.42;
    topMesh.receiveShadow = true;
    heroGroup.add(topMesh);

    const rimGeo = new THREE.TorusGeometry(2.08, 0.035, 16, 80);
    const rimMesh = new THREE.Mesh(rimGeo, brightGold);
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.y = 1.42;
    heroGroup.add(rimMesh);
    disposables.push(topGeo, rimGeo);

    // 3. Crest stand dome & central royal medallion
    const crestMountGroup = new THREE.Group();
    crestMountGroup.position.set(0, 1.47, 0);
    heroGroup.add(crestMountGroup);

    const domeGeo = new THREE.SphereGeometry(0.42, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const domeMesh = new THREE.Mesh(domeGeo, brushedGold);
    crestMountGroup.add(domeMesh);

    const collarGeo = new THREE.TorusGeometry(0.44, 0.03, 12, 48);
    const collarMesh = new THREE.Mesh(collarGeo, brightGold);
    collarMesh.rotation.x = Math.PI / 2;
    collarMesh.position.y = 0.02;
    crestMountGroup.add(collarMesh);
    disposables.push(domeGeo, collarGeo);

    const crestGroup = new THREE.Group();
    crestGroup.position.set(0, 1.66, 0);
    crestMountGroup.add(crestGroup);

    const outerBezelGeo = new THREE.TorusGeometry(1.24, 0.085, 24, 72);
    const outerBezel = new THREE.Mesh(outerBezelGeo, brushedGold);
    crestGroup.add(outerBezel);

    const innerBezelGeo = new THREE.TorusGeometry(1.13, 0.025, 16, 72);
    const innerBezel = new THREE.Mesh(innerBezelGeo, brightGold);
    crestGroup.add(innerBezel);

    const dialBodyGeo = new THREE.CylinderGeometry(1.12, 1.12, 0.09, 64);
    const dialBody = new THREE.Mesh(dialBodyGeo, brushedGold);
    dialBody.rotation.x = Math.PI / 2;
    crestGroup.add(dialBody);

    const dialFaceGeo = new THREE.CircleGeometry(1.11, 64);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const crestTex = createCrestTexture(maxAniso);
    const dialFaceMat = new THREE.MeshStandardMaterial({
      map: crestTex,
      roughness: 0.46,
      metalness: 0.22,
    });
    const frontDial = new THREE.Mesh(dialFaceGeo, dialFaceMat);
    frontDial.position.z = 0.048;
    crestGroup.add(frontDial);

    const backDial = new THREE.Mesh(dialFaceGeo, dialFaceMat);
    backDial.rotation.y = Math.PI;
    backDial.position.z = -0.048;
    crestGroup.add(backDial);
    disposables.push(outerBezelGeo, innerBezelGeo, dialBodyGeo, dialFaceGeo, crestTex, dialFaceMat);

    // Dual orbiting golden astrolabe rings
    const orbitRing1Geo = new THREE.TorusGeometry(1.56, 0.016, 12, 96);
    const orbitRing1 = new THREE.Mesh(orbitRing1Geo, brightGold);
    orbitRing1.rotation.set(0.45, 0.35, 0.2);
    crestGroup.add(orbitRing1);

    const orbitRing2Geo = new THREE.TorusGeometry(1.78, 0.012, 12, 96);
    const orbitRing2 = new THREE.Mesh(orbitRing2Geo, brushedGold);
    orbitRing2.rotation.set(-0.55, 0.65, -0.35);
    crestGroup.add(orbitRing2);
    disposables.push(orbitRing1Geo, orbitRing2Geo);

    // 4. Sculptural food cloche dome & small brass taper candle on tabletop
    const clocheGroup = new THREE.Group();
    clocheGroup.position.set(1.22, 1.47, 0.85);
    heroGroup.add(clocheGroup);

    const plateGeo = new THREE.CylinderGeometry(0.44, 0.38, 0.035, 36);
    const plateMesh = new THREE.Mesh(plateGeo, brightGold);
    plateMesh.position.y = 0.018;
    clocheGroup.add(plateMesh);

    const clocheCoverGeo = new THREE.SphereGeometry(0.36, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2);
    const clocheCover = new THREE.Mesh(clocheCoverGeo, brushedGold);
    clocheCover.position.y = 0.035;
    clocheGroup.add(clocheCover);

    const knobGeo = new THREE.SphereGeometry(0.055, 16, 16);
    const knobMesh = new THREE.Mesh(knobGeo, brightGold);
    knobMesh.position.y = 0.42;
    clocheGroup.add(knobMesh);
    disposables.push(plateGeo, clocheCoverGeo, knobGeo);

    // Candle holder & flame
    const candleGroup = new THREE.Group();
    candleGroup.position.set(-1.18, 1.47, 0.92);
    heroGroup.add(candleGroup);

    const holderGeo = new THREE.CylinderGeometry(0.08, 0.14, 0.18, 24);
    const holder = new THREE.Mesh(holderGeo, brushedGold);
    holder.position.y = 0.09;
    candleGroup.add(holder);

    const waxGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.28, 16);
    const waxMat = new THREE.MeshStandardMaterial({ color: 0xf4eee0, roughness: 0.75 });
    const wax = new THREE.Mesh(waxGeo, waxMat);
    wax.position.y = 0.32;
    candleGroup.add(wax);

    const flameGeo = new THREE.ConeGeometry(0.032, 0.12, 12);
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.y = 0.51;
    candleGroup.add(flame);
    disposables.push(holderGeo, waxGeo, waxMat, flameGeo);

    // Floating golden food spice / dust particles (Points)
    const particleCount = 160;
    const positions = new Float32Array(particleCount * 3);
    const speeds = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 9;
      speeds[i] = 0.08 + Math.random() * 0.22;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particleTex = createParticleTexture();
    const pMat = new THREE.PointsMaterial({
      color: 0xf4d88c,
      map: particleTex,
      size: 0.14,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      depthWrite: false,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);
    disposables.push(pGeo, particleTex, pMat);

    // Pointer parallax target
    let targetMouseX = 0;
    let targetMouseY = 0;
    const onPointerMove = (e: PointerEvent) => {
      targetMouseX = (e.clientX / window.innerWidth - 0.5) * 0.6;
      targetMouseY = (e.clientY / window.innerHeight - 0.5) * 0.35;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const startTime = performance.now();
    let lastTime = startTime;
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const delta = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      crestGroup.rotation.y = Math.sin(elapsed * 0.45) * 0.24 + targetMouseX * 0.3;
      crestGroup.rotation.x = Math.sin(elapsed * 0.3) * 0.04;
      orbitRing1.rotation.z += delta * 0.28;
      orbitRing2.rotation.y -= delta * 0.22;

      flame.scale.set(
        1 + Math.sin(elapsed * 12) * 0.08,
        1 + Math.sin(elapsed * 15) * 0.14,
        1
      );
      candleLight.intensity = 2.0 + Math.sin(elapsed * 11) * 0.28;

      const posAttr = pGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        let y = posAttr.getY(i) + speeds[i] * delta;
        if (y > 4.2) y = -4.2;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;

      const targetZ = transitioningRef.current ? 5.6 : 11.4;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetMouseX * 0.8, 3, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 1.35 - targetMouseY * 0.4, 3, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetZ, 3, delta);
      camera.lookAt(0, 0.25, 0);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      data-testid="login-3d-canvas"
      className="fixed inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    />
  );
}
