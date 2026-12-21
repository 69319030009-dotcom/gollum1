/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Volume2, VolumeX } from 'lucide-react';
import { CockpitCanvas } from './scene/CockpitCanvas';
import { ControlDock } from './components/ControlDock';
import { VehicleSimulation } from './simulation/vehicleEngine';
import { CockpitAudio } from './audio/cockpitAudio';
import type { CameraPreset, GearMode, HeadlightMode } from './types/cockpit';

interface TelemetryView {
  engineOn: boolean;
  speedKmh: number;
  rpm: number;
  gear: GearMode;
  autoGearNumber: number;
  throttle: number;
  brake: number;
  steeringAngle: number;
  leftSignal: boolean;
  rightSignal: boolean;
  signalBlinkOn: boolean;
  headlights: HeadlightMode;
  coolantTempC: number;
  fuelPct: number;
  batteryPct: number;
  regenActive: boolean;
  odoKm: number;
  tripKm: number;
  warningText: string | null;
}

export default function App() {
  const audioRef = useRef<CockpitAudio>(new CockpitAudio());
  const simRef = useRef<VehicleSimulation>(
    new VehicleSimulation((ev) => audioRef.current.playEvent(ev))
  );

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('front');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [telemetry, setTelemetry] = useState<TelemetryView>(() => ({
    engineOn: simRef.current.state.engineOn,
    speedKmh: 0,
    rpm: simRef.current.state.rpm,
    gear: simRef.current.state.gear,
    autoGearNumber: 1,
    throttle: 0,
    brake: 0,
    steeringAngle: 0,
    leftSignal: false,
    rightSignal: false,
    signalBlinkOn: false,
    headlights: simRef.current.state.headlights,
    coolantTempC: simRef.current.state.coolantTempC,
    fuelPct: simRef.current.state.fuelPct,
    batteryPct: simRef.current.state.batteryPct,
    regenActive: false,
    odoKm: simRef.current.state.odoKm,
    tripKm: simRef.current.state.tripKm,
    warningText: null,
  }));

  const unlockAudio = useCallback(() => {
    audioRef.current.unlock();
  }, []);

  const toggleMute = useCallback(() => {
    audioRef.current.unlock();
    setMuted((prev) => {
      const next = !prev;
      audioRef.current.setMuted(next);
      return next;
    });
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial inside restricted iframe
    }
  }, []);

  const selectPreset = useCallback((preset: CameraPreset) => {
    audioRef.current.unlock();
    audioRef.current.playEvent('click');
    setCameraPreset(preset);
    setPresetTrigger((n) => n + 1);
  }, []);

  // Track fullscreen changes
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Cleanup audio synth on unmount
  useEffect(() => {
    const audio = audioRef.current;
    return () => audio.dispose();
  }, []);

  // Global keyboard controls matching the specification
  useEffect(() => {
    const sim = simRef.current;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const key = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        e.preventDefault();
      }

      audioRef.current.unlock();

      if (key === 'w' || key === 'arrowup') {
        sim.inputs.throttlePressed = true;
      } else if (key === 's' || key === 'arrowdown' || key === ' ') {
        sim.inputs.brakePressed = true;
      } else if (key === 'a' || key === 'arrowleft') {
        sim.inputs.steerLeftPressed = true;
      } else if (key === 'd' || key === 'arrowright') {
        sim.inputs.steerRightPressed = true;
      } else if (!e.repeat) {
        if (key === 'p') sim.setGear('P');
        else if (key === 'r') sim.setGear('R');
        else if (key === 'n') sim.setGear('N');
        else if (key === 'g') sim.setGear('D');
        else if (key === 'l') sim.cycleHeadlights();
        else if (key === 'q') sim.toggleLeftSignal();
        else if (key === 'e') sim.toggleRightSignal();
        else if (key === 'h') setDockCollapsed((c) => !c);
        else if (key === 'm') toggleMute();
        else if (key === 'f') void toggleFullscreen();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'w' || key === 'arrowup') sim.inputs.throttlePressed = false;
      else if (key === 's' || key === 'arrowdown' || key === ' ') sim.inputs.brakePressed = false;
      else if (key === 'a' || key === 'arrowleft') sim.inputs.steerLeftPressed = false;
      else if (key === 'd' || key === 'arrowright') sim.inputs.steerRightPressed = false;
    };

    const handleBlur = () => {
      sim.inputs.throttlePressed = false;
      sim.inputs.brakePressed = false;
      sim.inputs.steerLeftPressed = false;
      sim.inputs.steerRightPressed = false;
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [toggleFullscreen, toggleMute]);

  const handleTelemetryTick = useCallback((snap: TelemetryView) => {
    setTelemetry(snap);
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#F8F2F6] text-[#3B1E2A]">
      {/* Full-Viewport Bright Pearl 3D Stage */}
      <div className="absolute inset-0 z-0">
        <CockpitCanvas
          simRef={simRef}
          audioRef={audioRef}
          cameraPreset={cameraPreset}
          presetTrigger={presetTrigger}
          onTelemetryTick={handleTelemetryTick}
        />
      </div>

      {/* Minimal Single-Row Top Navigation Header (3 clean zones, zero clutter) */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-6 px-5 py-4 sm:px-7">
        {/* Zone 1: Single-line brand title */}
        <h1 className="pointer-events-auto font-display text-lg font-semibold tracking-tight text-[#3B1E2A] whitespace-nowrap shrink-0 sm:text-xl">
          Pink White Cockpit
        </h1>

        {/* Zone 2: Camera angle selector */}
        <nav
          aria-label="Camera views"
          className="pointer-events-auto hidden items-center gap-1 rounded-xl border border-[#DFC2CC]/75 bg-[#FFFBFD]/92 p-1 shadow-[0_4px_14px_rgba(120,64,84,0.06)] sm:flex"
        >
          {(['front', 'angle', 'rear'] as CameraPreset[]).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => selectPreset(preset)}
              aria-pressed={cameraPreset === preset}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                cameraPreset === preset
                  ? 'bg-[#CC5A7F] text-white'
                  : 'text-[#6B4354] hover:bg-[#F5E8EE] hover:text-[#3B1E2A]'
              }`}
            >
              {preset}
            </button>
          ))}
        </nav>

        {/* Zone 3: Audio & Fullscreen actions */}
        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title={muted ? 'Unmute sound (M)' : 'Mute sound (M)'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#DFC2CC]/80 bg-[#FFFBFD]/92 text-[#5E3848] shadow-[0_4px_14px_rgba(120,64,84,0.06)] transition-colors hover:bg-white hover:text-[#3B1E2A]"
          >
            {muted ? <VolumeX className="h-4.5 w-4.5" /> : <Volume2 className="h-4.5 w-4.5" />}
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            title="Toggle fullscreen (F)"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#DFC2CC]/80 bg-[#FFFBFD]/92 text-[#5E3848] shadow-[0_4px_14px_rgba(120,64,84,0.06)] transition-colors hover:bg-white hover:text-[#3B1E2A]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4.5 w-4.5" />
            ) : (
              <Maximize2 className="h-4.5 w-4.5" />
            )}
          </button>
        </div>
      </header>

      {/* Collapsible Bottom Control Dock */}
      <ControlDock
        telemetry={telemetry}
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((c) => !c)}
        onToggleEngine={() => simRef.current.toggleEngine()}
        onReset={() => {
          simRef.current.reset();
          selectPreset('front');
        }}
        onSelectGear={(g) => simRef.current.setGear(g)}
        onToggleLeftSignal={() => simRef.current.toggleLeftSignal()}
        onToggleRightSignal={() => simRef.current.toggleRightSignal()}
        onCycleHeadlights={() => simRef.current.cycleHeadlights()}
        onThrottleChange={(pressed) => {
          simRef.current.inputs.throttlePressed = pressed;
        }}
        onBrakeChange={(pressed) => {
          simRef.current.inputs.brakePressed = pressed;
        }}
        onManualSteering={(angle) => {
          simRef.current.inputs.manualSteeringTarget = angle;
        }}
        onAudioUnlock={unlockAudio}
      />
    </div>
  );
}
