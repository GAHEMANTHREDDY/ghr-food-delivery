import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface DeliveryBike3DProps {
  /** Travel heading in degrees [0, 360), where 0 = North */
  headingDeg?: number;
  /** True only when a real delivery partner is actively sharing live GPS */
  isLiveMoving?: boolean;
  className?: string;
}

function createCrestCanvasTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0D0D11';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#C9A24B';
    ctx.lineWidth = 10;
    ctx.strokeRect(18, 18, 220, 220);

    ctx.strokeStyle = 'rgba(229,199,123,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(30, 30, 196, 196);

    ctx.fillStyle = '#E5C77B';
    ctx.font = 'bold 92px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RA', 128, 114);

    ctx.fillStyle = '#F5F2EB';
    ctx.font = '600 18px sans-serif';
    ctx.fillText('REDDY ANNA', 128, 178);

    ctx.fillStyle = '#C9A24B';
    ctx.font = '500 13px sans-serif';
    ctx.fillText('ROYAL DELIVERY', 128, 200);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createGroundGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 120);
    grad.addColorStop(0, 'rgba(201,162,75,0.28)');
    grad.addColorStop(0.55, 'rgba(201,162,75,0.08)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function DeliveryBike3D({
  headingDeg = 35,
  isLiveMoving = false,
  className = '',
}: DeliveryBike3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const targetHeadingRef = useRef(headingDeg);
  const movingRef = useRef(isLiveMoving);

  useEffect(() => {
    targetHeadingRef.current = headingDeg;
  }, [headingDeg]);

  useEffect(() => {
    movingRef.current = isLiveMoving;
  }, [isLiveMoving]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const gl = renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(rendererStr);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 240);
    const height = Math.max(container.clientHeight, 200);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
    camera.position.set(3.4, 2.15, 3.6);
    camera.lookAt(0, 0.65, 0);

    // Lighting
    const hemi = new THREE.HemisphereLight('#F7E8C3', '#15151C', 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF3D6', 2.4);
    keyLight.position.set(4, 6.5, 4);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 20;
      keyLight.shadow.radius = 4;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#C9A24B', 1.4);
    rimLight.position.set(-4, 2.5, -3.5);
    scene.add(rimLight);

    // Materials
    const matObsidian = new THREE.MeshStandardMaterial({
      color: '#111116',
      metalness: 0.72,
      roughness: 0.28,
    });
    const matGold = new THREE.MeshStandardMaterial({
      color: '#D4AD53',
      metalness: 0.92,
      roughness: 0.22,
    });
    const matRubber = new THREE.MeshStandardMaterial({
      color: '#1A1A20',
      metalness: 0.08,
      roughness: 0.88,
    });
    const matChrome = new THREE.MeshStandardMaterial({
      color: '#D8D8DF',
      metalness: 0.96,
      roughness: 0.14,
    });
    const matLeather = new THREE.MeshStandardMaterial({
      color: '#2A241E',
      metalness: 0.05,
      roughness: 0.72,
    });
    const matVisor = new THREE.MeshStandardMaterial({
      color: '#080B10',
      metalness: 0.95,
      roughness: 0.06,
    });
    const matHeadlight = new THREE.MeshStandardMaterial({
      color: '#FFF6D8',
      emissive: '#FFE4A3',
      emissiveIntensity: 2.2,
      roughness: 0.1,
    });
    const matTaillight = new THREE.MeshStandardMaterial({
      color: '#FF3B30',
      emissive: '#D61F1F',
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    const crestTex = createCrestCanvasTexture();
    const matBoxFrontBack = new THREE.MeshStandardMaterial({
      map: crestTex,
      metalness: 0.35,
      roughness: 0.38,
    });

    // Ground platform & compass ring
    const glowTex = createGroundGlowTexture();
    const groundDisc = new THREE.Mesh(
      new THREE.CircleGeometry(2.15, 48),
      new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false })
    );
    groundDisc.rotation.x = -Math.PI / 2;
    groundDisc.position.y = 0.005;
    scene.add(groundDisc);

    const shadowPlane = new THREE.Mesh(
      new THREE.CircleGeometry(2.5, 40),
      new THREE.ShadowMaterial({ opacity: 0.42 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    const compassRing = new THREE.Mesh(
      new THREE.RingGeometry(1.58, 1.63, 64),
      new THREE.MeshBasicMaterial({
        color: '#C9A24B',
        transparent: true,
        opacity: 0.4,
        side: THREE.DoubleSide,
      })
    );
    compassRing.rotation.x = -Math.PI / 2;
    compassRing.position.y = 0.01;
    scene.add(compassRing);

    // Direction arrow on compass ring aligned with bike +Z forward
    const bikeGroup = new THREE.Group();
    scene.add(bikeGroup);

    const headingArrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.28, 3),
      matGold
    );
    headingArrow.rotation.x = Math.PI / 2;
    headingArrow.position.set(0, 0.04, 1.72);
    bikeGroup.add(headingArrow);

    const chassisGroup = new THREE.Group();
    bikeGroup.add(chassisGroup);

    // Helper: Wheel builder
    const makeWheel = (zPos: number) => {
      const wheel = new THREE.Group();
      wheel.position.set(0, 0.34, zPos);

      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.085, 16, 32), matRubber);
      tire.rotation.y = Math.PI / 2;
      tire.castShadow = true;
      wheel.add(tire);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 12, 24), matGold);
      rim.rotation.y = Math.PI / 2;
      wheel.add(rim);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.14, 16), matChrome);
      hub.rotation.z = Math.PI / 2;
      wheel.add(hub);

      for (let i = 0; i < 6; i++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.38, 0.018), matGold);
        spoke.rotation.x = (i * Math.PI) / 6;
        wheel.add(spoke);
      }
      return wheel;
    };

    const frontWheel = makeWheel(0.74);
    const rearWheel = makeWheel(-0.68);
    chassisGroup.add(frontWheel, rearWheel);

    // Lower deck & frame
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 1.05), matObsidian);
    lowerBody.position.set(0, 0.42, 0.02);
    lowerBody.castShadow = true;
    chassisGroup.add(lowerBody);

    const sideTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.96), matGold);
    sideTrimL.position.set(0.22, 0.46, 0.02);
    const sideTrimR = sideTrimL.clone();
    sideTrimR.position.x = -0.22;
    chassisGroup.add(sideTrimL, sideTrimR);

    // Engine / battery housing
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.38, 16), matChrome);
    engine.rotation.z = Math.PI / 2;
    engine.position.set(0, 0.38, -0.2);
    chassisGroup.add(engine);

    // Front fairing & mudguard
    const frontShield = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, 0.22), matObsidian);
    frontShield.position.set(0, 0.72, 0.5);
    frontShield.rotation.x = -0.34;
    frontShield.castShadow = true;
    chassisGroup.add(frontShield);

    const frontStripe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.03), matGold);
    frontStripe.position.set(0, 0.74, 0.62);
    frontStripe.rotation.x = -0.34;
    chassisGroup.add(frontStripe);

    // Front forks
    for (const side of [-0.11, 0.11]) {
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.022, 0.68, 10), matChrome);
      fork.position.set(side, 0.64, 0.65);
      fork.rotation.x = -0.24;
      chassisGroup.add(fork);
    }

    // Front fender
    const frontFender = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.18, 20, 1, true, -0.7, 1.4),
      matObsidian
    );
    frontFender.rotation.z = Math.PI / 2;
    frontFender.position.set(0, 0.38, 0.74);
    chassisGroup.add(frontFender);

    // Handlebars & mirrors
    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 12), matChrome);
    handleBar.rotation.z = Math.PI / 2;
    handleBar.position.set(0, 1.05, 0.42);
    chassisGroup.add(handleBar);

    for (const side of [-0.34, 0.34]) {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.14, 12), matRubber);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(side, 1.05, 0.42);
      chassisGroup.add(grip);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 8), matChrome);
      stem.position.set(side * 0.75, 1.16, 0.44);
      stem.rotation.z = side > 0 ? -0.35 : 0.35;
      chassisGroup.add(stem);

      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.025), matObsidian);
      mirror.position.set(side * 0.88, 1.25, 0.44);
      chassisGroup.add(mirror);
    }

    // Headlight & warm beam glow
    const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.06, 20), matHeadlight);
    headlight.rotation.x = Math.PI / 2;
    headlight.position.set(0, 0.88, 0.65);
    chassisGroup.add(headlight);

    const beamLight = new THREE.SpotLight('#FFE3A1', 2.0, 4.8, Math.PI / 5, 0.65, 1.2);
    beamLight.position.set(0, 0.86, 0.72);
    beamLight.target.position.set(0, 0.15, 2.8);
    chassisGroup.add(beamLight, beamLight.target);

    // Seat & rear cowling
    const rearCowl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.78), matObsidian);
    rearCowl.position.set(0, 0.64, -0.35);
    rearCowl.castShadow = true;
    chassisGroup.add(rearCowl);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.62), matLeather);
    seat.position.set(0, 0.78, -0.1);
    seat.castShadow = true;
    chassisGroup.add(seat);

    // Taillight
    const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.04), matTaillight);
    taillight.position.set(0, 0.68, -0.76);
    chassisGroup.add(taillight);

    // Branded Restaurant Delivery Box (Rear Rack)
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 0.48), matChrome);
    rack.position.set(0, 0.79, -0.68);
    chassisGroup.add(rack);

    const boxMats = [
      matBoxFrontBack, // +X
      matBoxFrontBack, // -X
      matObsidian, // +Y
      matObsidian, // -Y
      matObsidian, // +Z
      matBoxFrontBack, // -Z (rear logo visible behind rider)
    ];
    const deliveryBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.54), boxMats);
    deliveryBox.position.set(0, 1.09, -0.72);
    deliveryBox.castShadow = true;
    chassisGroup.add(deliveryBox);

    const boxTopTrim = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.045, 0.56), matGold);
    boxTopTrim.position.set(0, 1.37, -0.72);
    chassisGroup.add(boxTopTrim);

    // Rider with Helmet
    const riderGroup = new THREE.Group();
    chassisGroup.add(riderGroup);

    // Torso (black jacket with gold shoulder stripe)
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.34, 8, 16), matObsidian);
    torso.position.set(0, 1.14, 0.04);
    torso.rotation.x = 0.28;
    torso.castShadow = true;
    riderGroup.add(torso);

    const jacketStripe = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.055, 0.24), matGold);
    jacketStripe.position.set(0, 1.24, 0.08);
    jacketStripe.rotation.x = 0.28;
    riderGroup.add(jacketStripe);

    // Arms reaching handlebars
    for (const side of [-0.21, 0.21]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.34, 6, 12), matObsidian);
      arm.position.set(side * 1.12, 1.14, 0.28);
      arm.rotation.x = 1.02;
      arm.rotation.z = side > 0 ? 0.16 : -0.16;
      arm.castShadow = true;
      riderGroup.add(arm);
    }

    // Legs resting on deck
    for (const side of [-0.15, 0.15]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.3, 6, 12), matLeather);
      leg.position.set(side, 0.72, 0.16);
      leg.rotation.x = -0.35;
      riderGroup.add(leg);
    }

    // Helmet (matte black + metallic gold ridge + dark glossy visor)
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 18), matObsidian);
    helmet.position.set(0, 1.54, 0.16);
    helmet.scale.set(0.95, 1, 1.08);
    helmet.castShadow = true;
    riderGroup.add(helmet);

    const helmetBand = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.016, 8, 24), matGold);
    helmetBand.position.set(0, 1.54, 0.16);
    helmetBand.rotation.x = Math.PI / 2 - 0.15;
    riderGroup.add(helmetBand);

    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.165, 20, 12, -0.75, 1.5, 1.05, 0.8),
      matVisor
    );
    visor.position.set(0, 1.53, 0.21);
    visor.rotation.y = Math.PI / 2;
    riderGroup.add(visor);

    // Resize handling
    const handleResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 240);
      const h = Math.max(container.clientHeight, 200);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // Context loss handler
    const onContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(rafId);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    let rafId = 0;
    let lastTime = performance.now();
    let currentYaw = (targetHeadingRef.current * Math.PI) / 180;
    let elapsed = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      const moving = movingRef.current;
      const desiredYaw = ((targetHeadingRef.current - 90) * Math.PI) / 180;
      let diff = desiredYaw - currentYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      currentYaw += diff * Math.min(1, dt * 4.2);

      // Gentle showroom orbit when parked waiting for GPS; real locked heading when live GPS active
      bikeGroup.rotation.y = moving
        ? -currentYaw
        : -currentYaw + Math.sin(elapsed * 0.45) * 0.28;

      if (moving) {
        frontWheel.rotation.x += dt * 11;
        rearWheel.rotation.x += dt * 11;
        chassisGroup.position.y = Math.sin(elapsed * 14) * 0.014;
        chassisGroup.rotation.z = Math.max(-0.14, Math.min(0.14, diff * 0.25));
      } else {
        chassisGroup.position.y = Math.sin(elapsed * 1.8) * 0.008;
        chassisGroup.rotation.z = 0;
      }

      headlight.scale.setScalar(1 + Math.sin(elapsed * 3.5) * 0.03);
      renderer.render(scene, camera);

      if (!isSoftwareGl) {
        rafId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      tick(performance.now());
    } else {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      crestTex.dispose();
      glowTex.dispose();
      envTarget.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={containerRef} className={`w-full h-full ${className}`} />;
}
