import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { InstrumentCluster } from './InstrumentCluster';
import type { VehicleSimulation } from '../simulation/vehicleEngine';
import type { CockpitAudio } from '../audio/cockpitAudio';
import type { CameraPreset, VehicleTelemetry } from '../types/cockpit';

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  front: { pos: [0, 1.55, 8.2], target: [0, 1.25, 0.2] },
  angle: { pos: [4.6, 2.35, 6.7], target: [0, 1.32, 0.15] },
  rear: { pos: [-3.4, 2.5, -7.2], target: [0, 1.4, -0.1] },
};

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function StudioEnvironmentRig({ isSoftwareGl }: { isSoftwareGl: boolean }) {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = new RoomEnvironment();
    const envTex = pmrem.fromScene(env, 0.04).texture;
    scene.environment = envTex;

    let softbox1: THREE.RectAreaLight | null = null;
    let softbox2: THREE.RectAreaLight | null = null;
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      softbox1 = new THREE.RectAreaLight('#FFF5F8', 2.6, 8, 2.8);
      softbox1.position.set(0, 6.2, 4.8);
      softbox1.lookAt(0, 1.6, 0);
      scene.add(softbox1);

      softbox2 = new THREE.RectAreaLight('#FFEBF2', 1.8, 6, 2.2);
      softbox2.position.set(-5.5, 3.2, 4.5);
      softbox2.lookAt(0, 1.5, 0);
      scene.add(softbox2);
    }

    return () => {
      if (softbox1) scene.remove(softbox1);
      if (softbox2) scene.remove(softbox2);
      scene.environment = null;
      envTex.dispose();
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene, isSoftwareGl]);

  return null;
}

function CameraPresetController({
  preset,
  presetTrigger,
  isSoftwareGl,
}: {
  preset: CameraPreset;
  presetTrigger: number;
  isSoftwareGl: boolean;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const animatingRef = useRef(false);

  useEffect(() => {
    if (presetTrigger > 0) {
      animatingRef.current = true;
    }
  }, [preset, presetTrigger]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls || !animatingRef.current) return;

    const dt = Math.min(delta, 0.05);
    const goal = CAMERA_PRESETS[preset];
    _targetPos.set(goal.pos[0], goal.pos[1], goal.pos[2]);
    _targetLook.set(goal.target[0], goal.target[1], goal.target[2]);

    camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 5.5, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 5.5, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 5.5, dt);

    controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 5.5, dt);
    controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 5.5, dt);
    controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 5.5, dt);
    controls.update();

    if (
      camera.position.distanceTo(_targetPos) < 0.03 &&
      controls.target.distanceTo(_targetLook) < 0.03
    ) {
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={!isSoftwareGl}
      dampingFactor={0.07}
      enablePan={false}
      minDistance={3.6}
      maxDistance={15}
      minPolarAngle={0.2}
      maxPolarAngle={Math.PI * 0.49}
      target={CAMERA_PRESETS.front.target}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
}

interface CockpitCanvasProps {
  simRef: React.MutableRefObject<VehicleSimulation>;
  audioRef: React.MutableRefObject<CockpitAudio>;
  cameraPreset: CameraPreset;
  presetTrigger: number;
  onTelemetryTick: (snap: Omit<VehicleTelemetry, 'startupSweepActive' | 'maxSpeedKmh' | 'maxRpm'>) => void;
}

export function CockpitCanvas({
  simRef,
  audioRef,
  cameraPreset,
  presetTrigger,
  onTelemetryTick,
}: CockpitCanvasProps) {
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);
  const [contextLost, setContextLost] = useState(false);

  if (contextLost) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#F9F4F7] text-[#3B1E2A]">
        <div className="max-w-sm rounded-2xl border border-[#D4A4B2] bg-white p-6 text-center shadow-sm">
          <h2 className="font-display text-lg font-semibold">3D Display Paused</h2>
          <p className="mt-2 text-sm text-[#754E5E]">
            The graphics context was temporarily interrupted. Click below to restore the cockpit view.
          </p>
          <button
            type="button"
            onClick={() => setContextLost(false)}
            className="mt-4 rounded-xl bg-[#CC5A7F] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#B84A6F]"
          >
            Restore 3D Cockpit
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full">
      <Canvas
        shadows={!isSoftwareGl}
        dpr={isSoftwareGl ? 1 : [1, 2]}
        camera={{
          fov: 40,
          near: 0.1,
          far: 80,
          position: CAMERA_PRESETS.front.pos,
        }}
        gl={{
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
        }}
        onCreated={({ gl }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
          const canvas = gl.domElement;
          const onLost = (e: Event) => {
            e.preventDefault();
            setContextLost(true);
          };
          const onRestored = () => {
            setContextLost(false);
          };
          canvas.addEventListener('webglcontextlost', onLost, false);
          canvas.addEventListener('webglcontextrestored', onRestored, false);
        }}
      >
        <color attach="background" args={['#F8F2F6']} />
        <fog attach="fog" args={['#F8F2F6', 14, 34]} />

        {/* Studio Environment Map (RoomEnvironment) */}
        <StudioEnvironmentRig isSoftwareGl={isSoftwareGl} />

        {/* Three-point Bright Pearl Studio Lighting Rig */}
        <hemisphereLight args={['#FFFFFF', '#ECD9E3', 1.15]} />
        <directionalLight
          color="#FFF7F4"
          intensity={2.05}
          position={[4.8, 7.5, 6.2]}
          castShadow={!isSoftwareGl}
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-6}
          shadow-camera-right={6}
          shadow-camera-top={5}
          shadow-camera-bottom={-3}
          shadow-camera-near={1}
          shadow-camera-far={24}
          shadow-bias={-0.0005}
          shadow-normalBias={0.02}
        />
        <directionalLight color="#F9D9E7" intensity={1.15} position={[-5.2, 4.2, -5.8]} />
        <directionalLight color="#FFFFFF" intensity={0.7} position={[-5.5, 2.5, 5.5]} />

        <InstrumentCluster
          simRef={simRef}
          audioRef={audioRef}
          isSoftwareGl={isSoftwareGl}
          onTelemetryTick={onTelemetryTick}
        />

        <CameraPresetController
          preset={cameraPreset}
          presetTrigger={presetTrigger}
          isSoftwareGl={isSoftwareGl}
        />
      </Canvas>
    </div>
  );
}
