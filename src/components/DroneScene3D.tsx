import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface DroneScene3DProps {
  currentPhase: number;
  alertLevel: number;
  pidRoll: number;
  pidPitch: number;
  altitudeM?: number;
  statusText?: string;
  cameraView?: 'tactical' | 'macro_chip' | 'top_down';
  cameraStatus?: string;
}

export const DroneScene3D: React.FC<DroneScene3DProps> = ({
  currentPhase,
  alertLevel,
  pidRoll,
  pidPitch,
  altitudeM = 7.5,
  cameraView = 'tactical',
  cameraStatus = 'STANDBY',
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({
    currentPhase,
    alertLevel,
    pidRoll,
    pidPitch,
    altitudeM,
    cameraView,
    cameraStatus,
  });

  // Keep stateRef up to date without triggering re-initialization
  useEffect(() => {
    stateRef.current = {
      currentPhase,
      alertLevel,
      pidRoll,
      pidPitch,
      altitudeM,
      cameraView,
      cameraStatus,
    };
  }, [currentPhase, alertLevel, pidRoll, pidPitch, altitudeM, cameraView, cameraStatus]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let frameId = 0;
    let destroyed = false;

    // 1. Software-WebGL detection
    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    // 2. Scene & Renderer setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0d14);
    scene.fog = new THREE.FogExp2(0x0a0d14, 0.04);

    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    camera.position.set(4.5, 3.8, 5.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(renderer.domElement);

    // 3. Studio Environment Map (PMREM)
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    } catch (e) {
      console.warn('RoomEnvironment generation fallback:', e);
    }

    // 4. Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x60a5fa, 0x111827, 0.7);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.4);
    keyLight.position.set(5, 8, 4);
    keyLight.castShadow = !isSoftwareGl;
    if (keyLight.shadow) {
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 25;
      keyLight.shadow.camera.left = -4;
      keyLight.shadow.camera.right = 4;
      keyLight.shadow.camera.top = 4;
      keyLight.shadow.camera.bottom = -4;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const cyanRim = new THREE.PointLight(0x06b6d4, 1.8, 12);
    cyanRim.position.set(-4, 2, -3);
    scene.add(cyanRim);

    // Ground Grid & Runway Target
    const gridHelper = new THREE.GridHelper(30, 60, 0x0ea5e9, 0x1e293b);
    gridHelper.position.y = 0;
    scene.add(gridHelper);

    // Cyber landing circle pad
    const padGeo = new THREE.RingGeometry(0.8, 1.6, 32);
    const padMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.35,
    });
    const padMesh = new THREE.Mesh(padGeo, padMat);
    padMesh.rotation.x = -Math.PI / 2;
    padMesh.position.y = 0.02;
    scene.add(padMesh);

    // Inner landing cross
    const crossGeo = new THREE.PlaneGeometry(0.2, 1.4);
    const crossMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5 });
    const cross1 = new THREE.Mesh(crossGeo, crossMat);
    cross1.rotation.x = -Math.PI / 2;
    cross1.position.y = 0.025;
    scene.add(cross1);
    const cross2 = cross1.clone();
    cross2.rotation.z = Math.PI / 2;
    scene.add(cross2);

    // Soft Radial Contact Shadow
    const shadowGeo = new THREE.CircleGeometry(1.5, 32);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.01;
    scene.add(contactShadow);

    // ==========================================
    // 5. COMPOSITE PROCEDURAL DRONE + ESP8266 MESH
    // ==========================================
    const droneGroup = new THREE.Group();
    scene.add(droneGroup);

    // Materials
    const carbonFiberMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.55,
      metalness: 0.8,
    });
    const matteArmMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.85,
      metalness: 0.2,
    });
    const motorBellMat = new THREE.MeshStandardMaterial({
      color: 0xd97706, // Anodized gold/copper brushless motor
      roughness: 0.2,
      metalness: 0.95,
    });
    const propMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.1,
      metalness: 0.1,
      transparent: true,
      opacity: 0.75,
    });
    const pcbMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a8a, // NodeMCU blue PCB
      roughness: 0.4,
      metalness: 0.2,
    });
    const metalShieldMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0, // Chrome ESP8266 RF Shielding Can
      roughness: 0.25,
      metalness: 0.9,
    });
    const goldAntennaMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.3,
      metalness: 0.9,
    });
    const icBlackMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.7,
      metalness: 0.1,
    });

    // A. Main Center Hull
    const hullGeo = new THREE.CylinderGeometry(0.55, 0.65, 0.16, 8);
    const hullMesh = new THREE.Mesh(hullGeo, carbonFiberMat);
    hullMesh.position.y = 0.5;
    hullMesh.castShadow = !isSoftwareGl;
    hullMesh.receiveShadow = !isSoftwareGl;
    droneGroup.add(hullMesh);

    // B. Quad Arms & Brushless Motors & Rotors
    const armGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.3, 12);
    const motorGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.14, 16);
    const propBladeGeo = new THREE.BoxGeometry(1.0, 0.015, 0.1);

    const rotors: THREE.Group[] = [];
    const armAngles = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];

    armAngles.forEach((angle, idx) => {
      // Arm tube
      const arm = new THREE.Mesh(armGeo, matteArmMat);
      arm.rotation.z = Math.PI / 2;
      arm.rotation.y = angle;
      arm.position.y = 0.48;
      arm.position.x = Math.cos(angle) * 0.65;
      arm.position.z = Math.sin(angle) * 0.65;
      arm.castShadow = !isSoftwareGl;
      droneGroup.add(arm);

      // Motor mount & bell
      const motor = new THREE.Mesh(motorGeo, motorBellMat);
      motor.position.set(Math.cos(angle) * 1.25, 0.55, Math.sin(angle) * 1.25);
      motor.castShadow = !isSoftwareGl;
      droneGroup.add(motor);

      // Rotor group (spins!)
      const rotorGroup = new THREE.Group();
      rotorGroup.position.set(Math.cos(angle) * 1.25, 0.64, Math.sin(angle) * 1.25);

      const propBlade1 = new THREE.Mesh(propBladeGeo, propMat);
      propBlade1.rotation.y = idx % 2 === 0 ? 0.2 : -0.2; // Aerofoil pitch
      propBlade1.castShadow = !isSoftwareGl;
      rotorGroup.add(propBlade1);

      // Shaft hub
      const capGeo = new THREE.ConeGeometry(0.05, 0.08, 12);
      const capMesh = new THREE.Mesh(capGeo, metalShieldMat);
      capMesh.position.y = 0.04;
      rotorGroup.add(capMesh);

      droneGroup.add(rotorGroup);
      rotors.push(rotorGroup);
    });

    // C. Landing Skids (Legs)
    const legGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8);
    const skidGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.2, 8);
    [-0.35, 0.35].forEach((zSide) => {
      // Front and back struts
      [-0.4, 0.4].forEach((xSide) => {
        const strut = new THREE.Mesh(legGeo, matteArmMat);
        strut.position.set(xSide, 0.25, zSide);
        strut.rotation.z = xSide > 0 ? 0.3 : -0.3;
        droneGroup.add(strut);
      });
      // Longitudinal tube
      const skid = new THREE.Mesh(skidGeo, carbonFiberMat);
      skid.rotation.z = Math.PI / 2;
      skid.position.set(0, 0.04, zSide);
      droneGroup.add(skid);
    });

    // D. ESP8266 NodeMCU BOARD ON TOP
    const nodeMcuGroup = new THREE.Group();
    nodeMcuGroup.position.set(0, 0.6, 0);
    droneGroup.add(nodeMcuGroup);

    // 1. PCB Board
    const pcbGeo = new THREE.BoxGeometry(0.55, 0.03, 0.85);
    const pcbMesh = new THREE.Mesh(pcbGeo, pcbMat);
    pcbMesh.castShadow = !isSoftwareGl;
    nodeMcuGroup.add(pcbMesh);

    // 2. RF Shielding Can (ESP-12F Module)
    const shieldGeo = new THREE.BoxGeometry(0.38, 0.05, 0.42);
    const shieldMesh = new THREE.Mesh(shieldGeo, metalShieldMat);
    shieldMesh.position.set(0, 0.035, -0.15);
    shieldMesh.castShadow = !isSoftwareGl;
    nodeMcuGroup.add(shieldMesh);

    // 3. Meander PCB Wi-Fi Antenna Trace
    const antGeo = new THREE.BoxGeometry(0.34, 0.01, 0.12);
    const antMesh = new THREE.Mesh(antGeo, goldAntennaMat);
    antMesh.position.set(0, 0.02, -0.36);
    nodeMcuGroup.add(antMesh);

    // 4. CP2102 Serial IC & LM393 Comparator
    const cp2102Geo = new THREE.BoxGeometry(0.12, 0.025, 0.12);
    const cp2102 = new THREE.Mesh(cp2102Geo, icBlackMat);
    cp2102.position.set(0, 0.025, 0.14);
    nodeMcuGroup.add(cp2102);

    // LM393 Comparator IC
    const lm393Geo = new THREE.BoxGeometry(0.14, 0.025, 0.1);
    const lm393 = new THREE.Mesh(lm393Geo, icBlackMat);
    lm393.position.set(0.15, 0.025, 0.22);
    nodeMcuGroup.add(lm393);

    // Micro USB Connector
    const usbGeo = new THREE.BoxGeometry(0.14, 0.045, 0.1);
    const usbMesh = new THREE.Mesh(usbGeo, metalShieldMat);
    usbMesh.position.set(0, 0.03, 0.42);
    nodeMcuGroup.add(usbMesh);

    // GPIO Header Pins
    const pinRowGeo = new THREE.BoxGeometry(0.04, 0.06, 0.75);
    [-0.24, 0.24].forEach((xSide) => {
      const pinRow = new THREE.Mesh(pinRowGeo, icBlackMat);
      pinRow.position.set(xSide, 0.04, 0.02);
      nodeMcuGroup.add(pinRow);
    });

    // 5. Acoustic TDOA Ultrasonic Sensor Horns (Pointing Downward)
    const acousticGroup = new THREE.Group();
    acousticGroup.position.set(0, 0.42, 0);
    const hornGeo = new THREE.CylinderGeometry(0.08, 0.05, 0.12, 16);
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.8,
      roughness: 0.2,
    });
    [-0.18, 0.18].forEach((xOffset) => {
      const horn = new THREE.Mesh(hornGeo, hornMat);
      horn.rotation.x = Math.PI; // Face downward
      horn.position.set(xOffset, 0, 0.15);
      acousticGroup.add(horn);
    });
    droneGroup.add(acousticGroup);

    // 6. Interactive Telemetry LED Beacons
    const ledBlueMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const ledRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const ledGreenMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });

    const statusLedGeo = new THREE.BoxGeometry(0.04, 0.02, 0.04);
    const wifiLed = new THREE.Mesh(statusLedGeo, ledBlueMat);
    wifiLed.position.set(-0.12, 0.03, 0.32);
    nodeMcuGroup.add(wifiLed);

    const alertLed = new THREE.Mesh(statusLedGeo, ledRedMat);
    alertLed.position.set(0.12, 0.03, 0.32);
    nodeMcuGroup.add(alertLed);

    // Acoustic downward pulse wave rings (procedural visual feedback!)
    const pulseRingGeo = new THREE.RingGeometry(0.1, 0.18, 32);
    const pulseRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.8,
    });
    const pulseRing = new THREE.Mesh(pulseRingGeo, pulseRingMat);
    pulseRing.rotation.x = -Math.PI / 2;
    // 7. Front Optical Targeting Camera Gimbal
    const cameraGimbal = new THREE.Group();
    cameraGimbal.position.set(0, 0.44, 0.52);
    const cameraHousingGeo = new THREE.SphereGeometry(0.12, 16, 16);
    const cameraHousingMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.9,
      roughness: 0.2,
    });
    const cameraHousing = new THREE.Mesh(cameraHousingGeo, cameraHousingMat);
    cameraGimbal.add(cameraHousing);

    const lensBarrelGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.08, 16);
    const lensBarrelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.95,
      roughness: 0.1,
    });
    const lensBarrel = new THREE.Mesh(lensBarrelGeo, lensBarrelMat);
    lensBarrel.rotation.x = Math.PI / 2;
    lensBarrel.position.z = 0.08;
    cameraGimbal.add(lensBarrel);

    const cameraLensGeo = new THREE.CircleGeometry(0.05, 16);
    const cameraLensMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
    const cameraLens = new THREE.Mesh(cameraLensGeo, cameraLensMat);
    cameraLens.position.z = 0.121;
    cameraGimbal.add(cameraLens);

    droneGroup.add(cameraGimbal);

    // Front Optical Targeting Laser Cone
    const targetingConeGeo = new THREE.ConeGeometry(0.9, 3.2, 16, 1, true);
    const targetingConeMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const targetingCone = new THREE.Mesh(targetingConeGeo, targetingConeMat);
    targetingCone.rotation.x = -Math.PI / 2;
    targetingCone.position.set(0, 0.44, 2.1);
    targetingCone.visible = false;
    droneGroup.add(targetingCone);

    // ==========================================
    // 6. ANIMATION & EXPONENTIAL DAMPING LOOP
    // ==========================================
    let lastTime = performance.now();
    let pulseScale = 1.0;
    let pulseTimer = 0;

    // Scratch math vectors
    const targetCamPos = new THREE.Vector3();
    const targetLookAt = new THREE.Vector3();
    const currentLookAt = new THREE.Vector3(0, 1.2, 0);

    const animate = (currentTime: number) => {
      if (destroyed) return;

      const rawDt = (currentTime - lastTime) / 1000;
      lastTime = currentTime;
      const dt = Math.min(rawDt, 0.05);

      const { currentPhase, alertLevel, pidRoll, pidPitch } = stateRef.current;

      // 1. Calculate Drone Elevation & Flight Mechanics
      let targetHeight = 1.8;
      if (currentPhase === 1) {
        targetHeight = 2.2;
      } else if (currentPhase === 2) {
        // Descents wobbling
        targetHeight = 1.3 + Math.sin(currentTime * 0.006) * 0.25;
      } else if (currentPhase === 3) {
        // Approaching ground (touchdown proximity)
        targetHeight = 0.55 + Math.sin(currentTime * 0.003) * 0.06;
      } else if (currentPhase === 4) {
        // Phase 4: Optical Targeting Active - hovering at eye-level 0.7m!
        targetHeight = 0.7 + Math.sin(currentTime * 0.002) * 0.04;
      } else if (currentPhase === 5) {
        // Phase 5: Neutralized and landed on pad!
        targetHeight = 0.05;
      } else if (currentPhase === -1) {
        // Lockdown emergency descent / halt
        targetHeight = 0.05;
      }

      // Smooth height interpolation
      droneGroup.position.y += (targetHeight - droneGroup.position.y) * (1 - Math.exp(-4 * dt));

      // 2. Drone Roll and Pitch Attitude (from telemetry!)
      let rollRad = pidRoll * 0.12;
      let pitchRad = pidPitch * 0.12;

      if (currentPhase === 2) {
        // Destabilization wobble oscillation
        rollRad += Math.sin(currentTime * 0.008) * 0.22;
        pitchRad += Math.cos(currentTime * 0.009) * 0.18;
      } else if (currentPhase === 4 || currentPhase === -1) {
        rollRad = 0;
        pitchRad = 0;
      }

      droneGroup.rotation.z += (rollRad - droneGroup.rotation.z) * (1 - Math.exp(-6 * dt));
      droneGroup.rotation.x += (pitchRad - droneGroup.rotation.x) * (1 - Math.exp(-6 * dt));

      // 3. Rotors Spin Speed
      const isLanded = currentPhase === 5 || currentPhase === -1;
      const rotorSpeed = isLanded ? 0 : currentPhase === 4 ? 24 : 38;
      rotors.forEach((rotor, i) => {
        const direction = i % 2 === 0 ? 1 : -1;
        rotor.rotation.y += rotorSpeed * dt * direction;
      });

      // 4. Contact shadow sizing based on height
      const shadowScale = THREE.MathUtils.clamp(1.5 - droneGroup.position.y * 0.35, 0.4, 1.8);
      contactShadow.scale.set(shadowScale, shadowScale, shadowScale);
      contactShadow.position.x = droneGroup.position.x;
      contactShadow.position.z = droneGroup.position.z;

      // 5. Status LEDs, Acoustic Wave & Optical Targeting Laser
      if (alertLevel > 60) {
        alertLed.material = ledRedMat;
        alertLed.visible = Math.sin(currentTime * 0.02) > 0;
      } else {
        alertLed.material = currentPhase === 5 ? ledGreenMat : ledBlueMat;
        alertLed.visible = true;
      }

      // Optical Targeting Laser
      if (currentPhase === 4) {
        targetingCone.visible = true;
        const camStatus = stateRef.current.cameraStatus;
        if (camStatus === 'TARGET_LOCKED') {
          targetingConeMat.color.setHex(0xef4444);
          cameraLensMat.color.setHex(0xef4444);
          targetingConeMat.opacity = 0.35 + Math.sin(currentTime * 0.015) * 0.15;
        } else if (camStatus === 'OPTICAL_OVERRIDE') {
          targetingConeMat.color.setHex(0x10b981);
          cameraLensMat.color.setHex(0x10b981);
          targetingConeMat.opacity = 0.4;
        } else {
          targetingConeMat.color.setHex(0x06b6d4);
          cameraLensMat.color.setHex(0x06b6d4);
          targetingConeMat.opacity = 0.25 + Math.sin(currentTime * 0.005) * 0.1;
        }
      } else {
        targetingCone.visible = false;
        cameraLensMat.color.setHex(0x06b6d4);
      }

      // Acoustic wave propagation
      pulseTimer += dt;
      if (currentPhase === 3 || currentPhase === 2) {
        pulseRing.visible = true;
        pulseScale += dt * 3.5;
        if (pulseScale > 4.5) pulseScale = 0.8;
        pulseRing.scale.set(pulseScale, pulseScale, pulseScale);
        pulseRing.position.y = Math.max(0.04, droneGroup.position.y - 0.2 - (pulseScale * 0.3));
        (pulseRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 - pulseScale * 0.2);
      } else {
        pulseRing.visible = false;
      }

      // 6. Camera View Presets
      const view = stateRef.current.cameraView;
      if (view === 'macro_chip') {
        // Tight focus on NodeMCU chip
        targetCamPos.set(0.6, droneGroup.position.y + 0.5, 0.8);
        targetLookAt.set(0, droneGroup.position.y + 0.6, 0);
      } else if (view === 'top_down') {
        // Overhead tactical HUD
        targetCamPos.set(0.01, 7.5, 0.01);
        targetLookAt.set(0, 0.5, 0);
      } else {
        // Standard tactical isometric view
        targetCamPos.set(3.8, droneGroup.position.y + 2.0, 4.2);
        targetLookAt.set(0, droneGroup.position.y * 0.7, 0);
      }

      camera.position.lerp(targetCamPos, 1 - Math.exp(-4 * dt));
      currentLookAt.lerp(targetLookAt, 1 - Math.exp(-4 * dt));
      camera.lookAt(currentLookAt);

      // Render
      renderer.render(scene, camera);

      if (!destroyed) {
        frameId = requestAnimationFrame(animate);
      }
    };

    frameId = requestAnimationFrame(animate);

    // Resize Handler
    const handleResize = () => {
      if (!container || destroyed) return;
      const width = container.clientWidth;
      const height = container.clientHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      destroyed = true;
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      if (renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  return <div ref={mountRef} className="w-full h-full relative" data-testid="drone-viewport-3d" />;
};
