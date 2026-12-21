import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  createBrushedMetalTexture,
  createContactShadowTexture,
  createRpmDialTexture,
  createSpeedDialTexture,
  createStatusDialTexture,
  drawRpmCenterDisplay,
  drawSpeedCenterDisplay,
  drawStatusCenterDisplay,
  GAUGE_START_ANGLE,
  GAUGE_SWEEP_ANGLE,
  valueToGaugeAngle,
} from './dialTextures';
import { createCockpitMaterials } from './materials';
import type { VehicleSimulation } from '../simulation/vehicleEngine';
import type { CockpitAudio } from '../audio/cockpitAudio';

interface InstrumentClusterProps {
  simRef: React.MutableRefObject<VehicleSimulation>;
  audioRef: React.MutableRefObject<CockpitAudio>;
  isSoftwareGl: boolean;
  onTelemetryTick: (snap: {
    engineOn: boolean;
    speedKmh: number;
    rpm: number;
    gear: VehicleSimulation['state']['gear'];
    autoGearNumber: number;
    throttle: number;
    brake: number;
    steeringAngle: number;
    leftSignal: boolean;
    rightSignal: boolean;
    signalBlinkOn: boolean;
    headlights: VehicleSimulation['state']['headlights'];
    coolantTempC: number;
    fuelPct: number;
    batteryPct: number;
    regenActive: boolean;
    odoKm: number;
    tripKm: number;
    warningText: string | null;
  }) => void;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const COLOR_LED_OFF = new THREE.Color('#EADCE3');
const COLOR_LED_PINK = new THREE.Color('#E37298');
const COLOR_LED_ROSE = new THREE.Color('#D43B6E');
const COLOR_LED_RED = new THREE.Color('#C22552');

function buildHousingShape(): THREE.Shape {
  // Panoramic luxury sculpted binnacle silhouette (7.6 wide x 2.7 tall)
  const s = new THREE.Shape();
  s.moveTo(-2.75, -1.08);
  s.quadraticCurveTo(-3.68, -1.04, -3.72, -0.18);
  s.quadraticCurveTo(-3.72, 0.88, -2.55, 1.04);
  // Smooth sweep up to center speedometer crown
  s.bezierCurveTo(-1.82, 1.12, -1.48, 1.44, 0, 1.44);
  s.bezierCurveTo(1.48, 1.44, 1.82, 1.12, 2.55, 1.04);
  s.quadraticCurveTo(3.72, 0.88, 3.72, -0.18);
  s.quadraticCurveTo(3.68, -1.04, 2.75, -1.08);
  // Slight sculpted lower arch
  s.quadraticCurveTo(0, -1.24, -2.75, -1.08);
  return s;
}

function buildRearPlateShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-2.45, -0.9);
  s.quadraticCurveTo(-3.3, -0.86, -3.32, -0.16);
  s.quadraticCurveTo(-3.32, 0.72, -2.35, 0.85);
  s.bezierCurveTo(-1.62, 0.92, -1.32, 1.18, 0, 1.18);
  s.bezierCurveTo(1.32, 1.18, 1.62, 0.92, 2.35, 0.85);
  s.quadraticCurveTo(3.32, 0.72, 3.32, -0.16);
  s.quadraticCurveTo(3.3, -0.86, 2.45, -0.9);
  s.quadraticCurveTo(0, -1.02, -2.45, -0.9);
  return s;
}

function buildBezelLatheGeometry(innerR: number, outerR: number, depth: number): THREE.LatheGeometry {
  // Clockwise profile in (r, y) yields outward-facing normals in Three.js LatheGeometry
  const pts = [
    new THREE.Vector2(innerR, 0),
    new THREE.Vector2(outerR, 0),
    new THREE.Vector2(outerR, depth * 0.55),
    new THREE.Vector2(outerR - (outerR - innerR) * 0.24, depth),
    new THREE.Vector2(innerR + (outerR - innerR) * 0.22, depth),
    new THREE.Vector2(innerR, depth * 0.65),
    new THREE.Vector2(innerR, 0),
  ];
  const geo = new THREE.LatheGeometry(pts, 72);
  geo.rotateX(Math.PI / 2);
  return geo;
}

function buildNeedleGeometry(length: number, baseHalfW: number): THREE.ExtrudeGeometry {
  // Points strictly along +X so rotation.z = valueToGaugeAngle() matches dial ticks 1:1
  const s = new THREE.Shape();
  s.moveTo(-length * 0.2, -baseHalfW * 1.1);
  s.lineTo(length * 0.96, -baseHalfW * 0.16);
  s.lineTo(length, 0);
  s.lineTo(length * 0.96, baseHalfW * 0.16);
  s.lineTo(-length * 0.2, baseHalfW * 1.1);
  s.lineTo(-length * 0.26, 0);
  s.closePath();

  return new THREE.ExtrudeGeometry(s, {
    depth: 0.032,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.006,
    bevelThickness: 0.008,
  });
}

function buildArrowChevronGeometry(): THREE.ExtrudeGeometry {
  // Right-pointing chevron arrow (flip X scale for left arrow)
  const s = new THREE.Shape();
  s.moveTo(-0.14, -0.065);
  s.lineTo(0.02, -0.065);
  s.lineTo(0.02, -0.14);
  s.lineTo(0.19, 0);
  s.lineTo(0.02, 0.14);
  s.lineTo(0.02, 0.065);
  s.lineTo(-0.14, 0.065);
  s.closePath();

  return new THREE.ExtrudeGeometry(s, {
    depth: 0.035,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
}

export function InstrumentCluster({
  simRef,
  audioRef,
  isSoftwareGl,
  onTelemetryTick,
}: InstrumentClusterProps) {
  const { gl } = useThree();
  const maxAniso = useMemo(() => Math.min(gl.capabilities.getMaxAnisotropy(), 8), [gl]);

  // Procedural textures & materials
  const resources = useMemo(() => {
    const brushed = createBrushedMetalTexture();
    const shadow = createContactShadowTexture();
    const speedDial = createSpeedDialTexture(maxAniso);
    const rpmDial = createRpmDialTexture(maxAniso);
    const statusDial = createStatusDialTexture(maxAniso);
    const mats = createCockpitMaterials(brushed, isSoftwareGl);

    // Dynamic LCD canvas textures
    const makeDynamic = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d')!;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      return { canvas, ctx, tex };
    };

    const speedLcd = makeDynamic();
    const rpmLcd = makeDynamic();
    const statusLcd = makeDynamic();

    // Sculpted geometries
    const housingGeo = new THREE.ExtrudeGeometry(buildHousingShape(), {
      depth: 0.88,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.1,
      bevelSegments: 6,
      curveSegments: 36,
    });
    housingGeo.translate(0, 0, -0.44);

    const trimRingShape = buildHousingShape();
    const innerHole = buildRearPlateShape();
    trimRingShape.holes.push(innerHole);
    const frontFrameGeo = new THREE.ExtrudeGeometry(trimRingShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 3,
      curveSegments: 32,
    });

    const rearPlateGeo = new THREE.ExtrudeGeometry(buildRearPlateShape(), {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 3,
      curveSegments: 24,
    });

    const speedBezelGeo = buildBezelLatheGeometry(1.13, 1.29, 0.24);
    const speedInnerRingGeo = buildBezelLatheGeometry(1.04, 1.09, 0.07);
    const sideBezelGeo = buildBezelLatheGeometry(0.84, 0.97, 0.2);
    const sideInnerRingGeo = buildBezelLatheGeometry(0.77, 0.81, 0.055);

    const speedNeedleGeo = buildNeedleGeometry(0.95, 0.048);
    const rpmNeedleGeo = buildNeedleGeometry(0.7, 0.04);
    const arrowGeo = buildArrowChevronGeometry();

    // Light bar strip along upper visor edge
    const lightBarGeo = new THREE.BoxGeometry(2.8, 0.048, 0.06);

    // Fin & screw geometry for InstancedMesh rear craftsmanship
    const finGeo = new THREE.BoxGeometry(0.055, 0.92, 0.14);
    const boltGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.04, 6);
    boltGeo.rotateX(Math.PI / 2);

    const ledPipSpeedGeo = new THREE.BoxGeometry(0.085, 0.028, 0.032);
    const ledPipRpmGeo = new THREE.BoxGeometry(0.072, 0.025, 0.03);

    return {
      brushed,
      shadow,
      speedDial,
      rpmDial,
      statusDial,
      mats,
      speedLcd,
      rpmLcd,
      statusLcd,
      housingGeo,
      frontFrameGeo,
      rearPlateGeo,
      speedBezelGeo,
      speedInnerRingGeo,
      sideBezelGeo,
      sideInnerRingGeo,
      speedNeedleGeo,
      rpmNeedleGeo,
      arrowGeo,
      lightBarGeo,
      finGeo,
      boltGeo,
      ledPipSpeedGeo,
      ledPipRpmGeo,
    };
  }, [maxAniso, isSoftwareGl]);

  // Dispose GPU assets on unmount
  useEffect(() => {
    return () => {
      resources.brushed.dispose();
      resources.shadow.dispose();
      resources.speedDial.dispose();
      resources.rpmDial.dispose();
      resources.statusDial.dispose();
      resources.speedLcd.tex.dispose();
      resources.rpmLcd.tex.dispose();
      resources.statusLcd.tex.dispose();
      resources.mats.dispose();
      resources.housingGeo.dispose();
      resources.frontFrameGeo.dispose();
      resources.rearPlateGeo.dispose();
      resources.speedBezelGeo.dispose();
      resources.speedInnerRingGeo.dispose();
      resources.sideBezelGeo.dispose();
      resources.sideInnerRingGeo.dispose();
      resources.speedNeedleGeo.dispose();
      resources.rpmNeedleGeo.dispose();
      resources.arrowGeo.dispose();
      resources.lightBarGeo.dispose();
      resources.finGeo.dispose();
      resources.boltGeo.dispose();
      resources.ledPipSpeedGeo.dispose();
      resources.ledPipRpmGeo.dispose();
    };
  }, [resources]);

  // Refs for animated 3D elements
  const speedNeedleRef = useRef<THREE.Group>(null);
  const rpmNeedleRef = useRef<THREE.Group>(null);
  const leftArrowMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rightArrowMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const lightBarMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const beamConeLeftMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const beamConeRightMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const rearFinsRef = useRef<THREE.InstancedMesh>(null);
  const rearBoltsRef = useRef<THREE.InstancedMesh>(null);
  const speedLedsRef = useRef<THREE.InstancedMesh>(null);
  const rpmLedsRef = useRef<THREE.InstancedMesh>(null);

  const SPEED_LED_COUNT = 44;
  const RPM_LED_COUNT = 32;

  // Populate static InstancedMesh transforms once
  useEffect(() => {
    if (rearFinsRef.current) {
      const count = 24;
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const x = -2.2 + t * 4.4;
        const archScale = 1 - Math.pow((t - 0.5) * 1.45, 2) * 0.25;
        _dummy.position.set(x, 0.02, -0.78);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, archScale, 1);
        _dummy.updateMatrix();
        rearFinsRef.current.setMatrixAt(i, _dummy.matrix);
      }
      rearFinsRef.current.instanceMatrix.needsUpdate = true;
      rearFinsRef.current.computeBoundingSphere();
    }

    if (rearBoltsRef.current) {
      const pts: Array<[number, number]> = [
        [-2.85, 0.55],
        [-2.85, -0.52],
        [-1.65, 0.84],
        [-1.65, -0.72],
        [1.65, 0.84],
        [1.65, -0.72],
        [2.85, 0.55],
        [2.85, -0.52],
      ];
      pts.forEach(([x, y], idx) => {
        _dummy.position.set(x, y, -0.72);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        rearBoltsRef.current!.setMatrixAt(idx, _dummy.matrix);
      });
      rearBoltsRef.current.instanceMatrix.needsUpdate = true;
      rearBoltsRef.current.computeBoundingSphere();
    }

    if (speedLedsRef.current) {
      const r = 1.015;
      for (let i = 0; i < SPEED_LED_COUNT; i++) {
        const t = i / (SPEED_LED_COUNT - 1);
        const angle = GAUGE_START_ANGLE - t * GAUGE_SWEEP_ANGLE;
        _dummy.position.set(Math.cos(angle) * r, Math.sin(angle) * r, 0.025);
        _dummy.rotation.set(0, 0, angle);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        speedLedsRef.current.setMatrixAt(i, _dummy.matrix);
        speedLedsRef.current.setColorAt(i, COLOR_LED_OFF);
      }
      speedLedsRef.current.instanceMatrix.needsUpdate = true;
      if (speedLedsRef.current.instanceColor) speedLedsRef.current.instanceColor.needsUpdate = true;
      speedLedsRef.current.computeBoundingSphere();
    }

    if (rpmLedsRef.current) {
      const r = 0.745;
      for (let i = 0; i < RPM_LED_COUNT; i++) {
        const t = i / (RPM_LED_COUNT - 1);
        const angle = GAUGE_START_ANGLE - t * GAUGE_SWEEP_ANGLE;
        _dummy.position.set(Math.cos(angle) * r, Math.sin(angle) * r, 0.022);
        _dummy.rotation.set(0, 0, angle);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        rpmLedsRef.current.setMatrixAt(i, _dummy.matrix);
        rpmLedsRef.current.setColorAt(i, COLOR_LED_OFF);
      }
      rpmLedsRef.current.instanceMatrix.needsUpdate = true;
      if (rpmLedsRef.current.instanceColor) rpmLedsRef.current.instanceColor.needsUpdate = true;
      rpmLedsRef.current.computeBoundingSphere();
    }
  }, []);

  // Throttle canvas redraws & React state sync for butter-smooth performance
  const accumRef = useRef({ lcd: 0, ui: 0 });
  const needleSmoothedRef = useRef({ speed: 0, rpm: 0 });

  useFrame((clockState, delta) => {
    const dt = Math.min(delta, 0.05);
    const sim = simRef.current;
    sim.step(dt, clockState.clock.elapsedTime);

    const s = sim.state;

    // Update audio engine continuously
    audioRef.current.updateEngine(s.rpm, s.speedKmh, s.throttle, s.engineOn);

    // Smooth needle spring-like damping
    needleSmoothedRef.current.speed = THREE.MathUtils.damp(
      needleSmoothedRef.current.speed,
      s.speedKmh,
      10,
      dt
    );
    needleSmoothedRef.current.rpm = THREE.MathUtils.damp(
      needleSmoothedRef.current.rpm,
      s.rpm,
      12,
      dt
    );

    if (speedNeedleRef.current) {
      speedNeedleRef.current.rotation.z = valueToGaugeAngle(
        needleSmoothedRef.current.speed,
        s.maxSpeedKmh
      );
    }
    if (rpmNeedleRef.current) {
      rpmNeedleRef.current.rotation.z = valueToGaugeAngle(
        needleSmoothedRef.current.rpm,
        s.maxRpm
      );
    }

    // Update 3D LED rim segments
    if (speedLedsRef.current) {
      const ratio = needleSmoothedRef.current.speed / s.maxSpeedKmh;
      for (let i = 0; i < SPEED_LED_COUNT; i++) {
        const pipT = i / (SPEED_LED_COUNT - 1);
        if (s.engineOn && pipT <= ratio && ratio > 0.01) {
          _color.copy(pipT > 0.78 ? COLOR_LED_RED : pipT > 0.5 ? COLOR_LED_ROSE : COLOR_LED_PINK);
        } else {
          _color.copy(COLOR_LED_OFF);
        }
        speedLedsRef.current.setColorAt(i, _color);
      }
      if (speedLedsRef.current.instanceColor) speedLedsRef.current.instanceColor.needsUpdate = true;
    }

    if (rpmLedsRef.current) {
      const ratio = needleSmoothedRef.current.rpm / s.maxRpm;
      for (let i = 0; i < RPM_LED_COUNT; i++) {
        const pipT = i / (RPM_LED_COUNT - 1);
        if (s.engineOn && pipT <= ratio && ratio > 0.015) {
          _color.copy(pipT > 0.8 ? COLOR_LED_RED : pipT > 0.55 ? COLOR_LED_ROSE : COLOR_LED_PINK);
        } else {
          _color.copy(COLOR_LED_OFF);
        }
        rpmLedsRef.current.setColorAt(i, _color);
      }
      if (rpmLedsRef.current.instanceColor) rpmLedsRef.current.instanceColor.needsUpdate = true;
    }

    // Turn signal jewel blink glow
    if (leftArrowMatRef.current) {
      const active = s.leftSignal && s.signalBlinkOn;
      leftArrowMatRef.current.color.set(active ? '#10B981' : '#DFCFD7');
      leftArrowMatRef.current.emissive.set(active ? '#10B981' : '#000000');
      leftArrowMatRef.current.emissiveIntensity = active ? 2.1 : 0;
    }
    if (rightArrowMatRef.current) {
      const active = s.rightSignal && s.signalBlinkOn;
      rightArrowMatRef.current.color.set(active ? '#10B981' : '#DFCFD7');
      rightArrowMatRef.current.emissive.set(active ? '#10B981' : '#000000');
      rightArrowMatRef.current.emissiveIntensity = active ? 2.1 : 0;
    }

    // Headlight optical bar + subtle glow cones
    if (lightBarMatRef.current) {
      if (s.headlights === 'HIGH') {
        lightBarMatRef.current.color.set('#EFF6FF');
        lightBarMatRef.current.emissive.set('#60A5FA');
        lightBarMatRef.current.emissiveIntensity = 2.6;
      } else if (s.headlights === 'LOW') {
        lightBarMatRef.current.color.set('#EBF4FF');
        lightBarMatRef.current.emissive.set('#93C5FD');
        lightBarMatRef.current.emissiveIntensity = 1.25;
      } else {
        lightBarMatRef.current.color.set('#EADCE3');
        lightBarMatRef.current.emissive.set('#000000');
        lightBarMatRef.current.emissiveIntensity = 0;
      }
    }

    const coneOpacity = s.headlights === 'HIGH' ? 0.14 : s.headlights === 'LOW' ? 0.065 : 0;
    if (beamConeLeftMatRef.current) {
      beamConeLeftMatRef.current.opacity = THREE.MathUtils.damp(
        beamConeLeftMatRef.current.opacity,
        coneOpacity,
        10,
        dt
      );
    }
    if (beamConeRightMatRef.current) {
      beamConeRightMatRef.current.opacity = THREE.MathUtils.damp(
        beamConeRightMatRef.current.opacity,
        coneOpacity,
        10,
        dt
      );
    }

    // Redraw crisp LCD displays at ~20Hz (plenty smooth, zero GC pressure)
    accumRef.current.lcd += dt;
    if (accumRef.current.lcd >= 0.048) {
      accumRef.current.lcd = 0;
      drawSpeedCenterDisplay(resources.speedLcd.ctx, 512, s);
      resources.speedLcd.tex.needsUpdate = true;

      drawRpmCenterDisplay(resources.rpmLcd.ctx, 512, s);
      resources.rpmLcd.tex.needsUpdate = true;

      drawStatusCenterDisplay(resources.statusLcd.ctx, 512, s);
      resources.statusLcd.tex.needsUpdate = true;
    }

    // Sync lightweight UI readout snapshot at ~14Hz
    accumRef.current.ui += dt;
    if (accumRef.current.ui >= 0.07) {
      accumRef.current.ui = 0;
      onTelemetryTick({
        engineOn: s.engineOn,
        speedKmh: s.speedKmh,
        rpm: s.rpm,
        gear: s.gear,
        autoGearNumber: s.autoGearNumber,
        throttle: s.throttle,
        brake: s.brake,
        steeringAngle: s.steeringAngle,
        leftSignal: s.leftSignal,
        rightSignal: s.rightSignal,
        signalBlinkOn: s.signalBlinkOn,
        headlights: s.headlights,
        coolantTempC: s.coolantTempC,
        fuelPct: s.fuelPct,
        batteryPct: s.batteryPct,
        regenActive: s.regenActive,
        odoKm: s.odoKm,
        tripKm: s.tripKm,
        warningText: s.warningText,
      });
    }
  });

  return (
    <group>
      {/* Bright Pearl Studio Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <primitive object={resources.mats.pearlFloor} attach="material" />
      </mesh>

      {/* Soft Contact Shadow Grounding Plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0.1]}>
        <planeGeometry args={[10.5, 4.6]} />
        <meshBasicMaterial map={resources.shadow} transparent depthWrite={false} opacity={0.85} />
      </mesh>

      {/* Grounded Sculpted Pedestal Support Feet (Flush at y = 0) */}
      <group position={[0, 0, 0]}>
        {/* Left pedestal foot */}
        <mesh position={[-1.95, 0.09, -0.05]} castShadow receiveShadow>
          <boxGeometry args={[1.05, 0.18, 1.38]} />
          <primitive object={resources.mats.pearlShell} attach="material" />
        </mesh>
        <mesh position={[-1.95, 0.21, -0.05]} castShadow receiveShadow>
          <boxGeometry args={[0.92, 0.06, 1.24]} />
          <primitive object={resources.mats.roseGold} attach="material" />
        </mesh>
        <mesh position={[-1.95, 0.44, -0.08]} castShadow>
          <boxGeometry args={[0.36, 0.46, 0.48]} />
          <primitive object={resources.mats.roseGoldSatin} attach="material" />
        </mesh>

        {/* Right pedestal foot */}
        <mesh position={[1.95, 0.09, -0.05]} castShadow receiveShadow>
          <boxGeometry args={[1.05, 0.18, 1.38]} />
          <primitive object={resources.mats.pearlShell} attach="material" />
        </mesh>
        <mesh position={[1.95, 0.21, -0.05]} castShadow receiveShadow>
          <boxGeometry args={[0.92, 0.06, 1.24]} />
          <primitive object={resources.mats.roseGold} attach="material" />
        </mesh>
        <mesh position={[1.95, 0.44, -0.08]} castShadow>
          <boxGeometry args={[0.36, 0.46, 0.48]} />
          <primitive object={resources.mats.roseGoldSatin} attach="material" />
        </mesh>

        {/* Subtle rose-gold cross-stabilizer bar */}
        <mesh position={[0, 0.28, -0.14]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.042, 0.042, 3.8, 24]} />
          <primitive object={resources.mats.roseGold} attach="material" />
        </mesh>
      </group>

      {/* Main Floating Panoramic 3D Instrument Cluster Assembly */}
      <group position={[0, 1.66, 0]}>
        {/* Outer Pearl White Lacquer Shell */}
        <mesh geometry={resources.housingGeo} castShadow receiveShadow>
          <primitive object={resources.mats.pearlShell} attach="material" />
        </mesh>

        {/* Front Rose Gold Chamfered Perimeter Frame */}
        <mesh geometry={resources.frontFrameGeo} position={[0, 0, 0.48]} castShadow receiveShadow>
          <primitive object={resources.mats.roseGold} attach="material" />
        </mesh>

        {/* Recessed Inner Pearl Silk Fascia */}
        <mesh geometry={resources.rearPlateGeo} position={[0, 0, 0.41]} receiveShadow>
          <primitive object={resources.mats.pearlInner} attach="material" />
        </mesh>

        {/* Sculpted Upper Visor Brow Arch (catches softbox highlights) */}
        <mesh position={[0, 1.38, 0.68]} rotation={[0.16, 0, 0]} castShadow>
          <boxGeometry args={[3.15, 0.08, 0.44]} />
          <primitive object={resources.mats.pearlShell} attach="material" />
        </mesh>
        <mesh position={[0, 1.35, 0.88]}>
          <boxGeometry args={[3.0, 0.032, 0.045]} />
          <primitive object={resources.mats.roseGold} attach="material" />
        </mesh>

        {/* Headlight Optical Glow Bar */}
        <mesh geometry={resources.lightBarGeo} position={[0, 1.24, 0.68]}>
          <meshStandardMaterial
            ref={lightBarMatRef}
            color="#EBF4FF"
            emissive="#93C5FD"
            emissiveIntensity={1.25}
            roughness={0.18}
            metalness={0.1}
          />
        </mesh>

        {/* Subtle Forward Headlight Volumetric Glow Cones */}
        <mesh position={[-1.05, 1.15, 1.6]} rotation={[Math.PI / 2.08, 0, 0.08]}>
          <coneGeometry args={[0.72, 1.9, 24, 1, true]} />
          <meshBasicMaterial
            ref={beamConeLeftMatRef}
            color="#93C5FD"
            transparent
            opacity={0.06}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[1.05, 1.15, 1.6]} rotation={[Math.PI / 2.08, 0, -0.08]}>
          <coneGeometry args={[0.72, 1.9, 24, 1, true]} />
          <meshBasicMaterial
            ref={beamConeRightMatRef}
            color="#93C5FD"
            transparent
            opacity={0.06}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Turn Signal Left 3D Chevron Jewel */}
        <mesh
          geometry={resources.arrowGeo}
          position={[-1.5, 0.9, 0.64]}
          scale={[-1.08, 1.08, 1]}
        >
          <meshStandardMaterial
            ref={leftArrowMatRef}
            color="#DFCFD7"
            roughness={0.22}
            metalness={0.15}
          />
        </mesh>

        {/* Turn Signal Right 3D Chevron Jewel */}
        <mesh
          geometry={resources.arrowGeo}
          position={[1.5, 0.9, 0.64]}
          scale={[1.08, 1.08, 1]}
        >
          <meshStandardMaterial
            ref={rightArrowMatRef}
            color="#DFCFD7"
            roughness={0.22}
            metalness={0.15}
          />
        </mesh>

        {/* Brushed Rear Structural Backplate & Cooling Fins (for 360° orbit inspection) */}
        <mesh
          geometry={resources.rearPlateGeo}
          position={[0, 0, -0.68]}
          rotation={[0, 0, 0]}
          castShadow
          receiveShadow
        >
          <primitive object={resources.mats.backPlate} attach="material" />
        </mesh>
        <instancedMesh
          ref={rearFinsRef}
          args={[resources.finGeo, resources.mats.roseGoldSatin, 24]}
          castShadow
        />
        <instancedMesh
          ref={rearBoltsRef}
          args={[resources.boltGeo, resources.mats.roseGold, 8]}
        />
        {/* Rear emblem nameplate bar */}
        <mesh position={[0, 0.02, -0.87]}>
          <boxGeometry args={[1.6, 0.24, 0.04]} />
          <primitive object={resources.mats.roseGold} attach="material" />
        </mesh>

        {/* ==================== CENTER HERO POD: SPEEDOMETER ==================== */}
        <group position={[0, 0.08, 0.68]}>
          {/* Stepped Rose Gold Outer Bezel */}
          <mesh geometry={resources.speedBezelGeo} castShadow receiveShadow>
            <primitive object={resources.mats.roseGold} attach="material" />
          </mesh>
          {/* Inner Chapter Ring */}
          <mesh geometry={resources.speedInnerRingGeo} position={[0, 0, 0.015]}>
            <primitive object={resources.mats.roseGoldSatin} attach="material" />
          </mesh>
          {/* Pearl Guilloché Speedometer Dial Face */}
          <mesh position={[0, 0, 0.012]}>
            <circleGeometry args={[1.135, 72]} />
            <meshStandardMaterial
              map={resources.speedDial}
              roughness={0.42}
              metalness={0.08}
            />
          </mesh>
          {/* Real 3D Radial LED Progress Pips */}
          <instancedMesh
            ref={speedLedsRef}
            args={[resources.ledPipSpeedGeo, undefined, SPEED_LED_COUNT]}
          >
            <meshStandardMaterial roughness={0.28} metalness={0.12} />
          </instancedMesh>
          {/* Dynamic Center Digital Speed / Gear / Steering Readout */}
          <mesh position={[0, -0.02, 0.028]}>
            <circleGeometry args={[0.565, 64]} />
            <meshStandardMaterial
              map={resources.speedLcd.tex}
              roughness={0.32}
              metalness={0.04}
              polygonOffset
              polygonOffsetFactor={-1}
            />
          </mesh>
          {/* Machined 3D Tapered Needle */}
          <group ref={speedNeedleRef} position={[0, 0, 0.088]}>
            <mesh geometry={resources.speedNeedleGeo} castShadow>
              <primitive object={resources.mats.needleSpine} attach="material" />
            </mesh>
            {/* Luminous raspberry-rose tip cap */}
            <mesh position={[0.74, 0, 0.019]}>
              <boxGeometry args={[0.42, 0.026, 0.026]} />
              <primitive object={resources.mats.needleTip} attach="material" />
            </mesh>
          </group>
          {/* Rose Gold Center Hub Cap */}
          <mesh position={[0, 0, 0.115]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.095, 0.125, 0.07, 40]} />
            <primitive object={resources.mats.roseGold} attach="material" />
          </mesh>
          <mesh position={[0, 0, 0.152]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.055, 0.055, 0.02, 32]} />
            <primitive object={resources.mats.pearlShell} attach="material" />
          </mesh>
          {/* Sapphire Optical Crystal Cover */}
          <mesh position={[0, 0, 0.215]} renderOrder={6}>
            <circleGeometry args={[1.155, 72]} />
            <primitive object={resources.mats.sapphireGlass} attach="material" />
          </mesh>
        </group>

        {/* ==================== LEFT POD: RPM TACHOMETER ==================== */}
        <group position={[-2.28, -0.06, 0.67]} rotation={[0, 0.09, 0]}>
          <mesh geometry={resources.sideBezelGeo} castShadow receiveShadow>
            <primitive object={resources.mats.roseGold} attach="material" />
          </mesh>
          <mesh geometry={resources.sideInnerRingGeo} position={[0, 0, 0.012]}>
            <primitive object={resources.mats.roseGoldSatin} attach="material" />
          </mesh>
          <mesh position={[0, 0, 0.01]}>
            <circleGeometry args={[0.845, 64]} />
            <meshStandardMaterial
              map={resources.rpmDial}
              roughness={0.42}
              metalness={0.08}
            />
          </mesh>
          <instancedMesh
            ref={rpmLedsRef}
            args={[resources.ledPipRpmGeo, undefined, RPM_LED_COUNT]}
          >
            <meshStandardMaterial roughness={0.28} metalness={0.12} />
          </instancedMesh>
          <mesh position={[0, -0.02, 0.024]}>
            <circleGeometry args={[0.42, 56]} />
            <meshStandardMaterial
              map={resources.rpmLcd.tex}
              roughness={0.32}
              metalness={0.04}
              polygonOffset
              polygonOffsetFactor={-1}
            />
          </mesh>
          <group ref={rpmNeedleRef} position={[0, 0, 0.078]}>
            <mesh geometry={resources.rpmNeedleGeo} castShadow>
              <primitive object={resources.mats.needleSpine} attach="material" />
            </mesh>
            <mesh position={[0.53, 0, 0.018]}>
              <boxGeometry args={[0.31, 0.024, 0.024]} />
              <primitive object={resources.mats.needleTip} attach="material" />
            </mesh>
          </group>
          <mesh position={[0, 0, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.075, 0.1, 0.06, 36]} />
            <primitive object={resources.mats.roseGold} attach="material" />
          </mesh>
          <mesh position={[0, 0, 0.18]} renderOrder={6}>
            <circleGeometry args={[0.86, 64]} />
            <primitive object={resources.mats.sapphireGlass} attach="material" />
          </mesh>
        </group>

        {/* ==================== RIGHT POD: STATUS & TELEMETRY ==================== */}
        <group position={[2.28, -0.06, 0.67]} rotation={[0, -0.09, 0]}>
          <mesh geometry={resources.sideBezelGeo} castShadow receiveShadow>
            <primitive object={resources.mats.roseGold} attach="material" />
          </mesh>
          <mesh geometry={resources.sideInnerRingGeo} position={[0, 0, 0.012]}>
            <primitive object={resources.mats.roseGoldSatin} attach="material" />
          </mesh>
          <mesh position={[0, 0, 0.01]}>
            <circleGeometry args={[0.845, 64]} />
            <meshStandardMaterial
              map={resources.statusDial}
              roughness={0.42}
              metalness={0.08}
            />
          </mesh>
          <mesh position={[0, 0, 0.028]}>
            <circleGeometry args={[0.69, 64]} />
            <meshStandardMaterial
              map={resources.statusLcd.tex}
              roughness={0.28}
              metalness={0.04}
              polygonOffset
              polygonOffsetFactor={-1}
            />
          </mesh>
          <mesh position={[0, 0, 0.18]} renderOrder={6}>
            <circleGeometry args={[0.86, 64]} />
            <primitive object={resources.mats.sapphireGlass} attach="material" />
          </mesh>
        </group>
      </group>
    </group>
  );
}
