import { useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  HelpCircle,
  Lightbulb,
  Power,
  RotateCcw,
  Sun,
} from 'lucide-react';
import { SteeringWheelControl } from './SteeringWheelControl';
import type { GearMode, HeadlightMode } from '../types/cockpit';

interface TelemetrySnapshot {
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

interface ControlDockProps {
  telemetry: TelemetrySnapshot;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onToggleEngine: () => void;
  onReset: () => void;
  onSelectGear: (gear: GearMode) => void;
  onToggleLeftSignal: () => void;
  onToggleRightSignal: () => void;
  onCycleHeadlights: () => void;
  onThrottleChange: (pressed: boolean) => void;
  onBrakeChange: (pressed: boolean) => void;
  onManualSteering: (angleDeg: number | null) => void;
  onAudioUnlock: () => void;
}

const GEARS: GearMode[] = ['P', 'R', 'N', 'D'];

export function ControlDock({
  telemetry,
  collapsed,
  onToggleCollapse,
  onToggleEngine,
  onReset,
  onSelectGear,
  onToggleLeftSignal,
  onToggleRightSignal,
  onCycleHeadlights,
  onThrottleChange,
  onBrakeChange,
  onManualSteering,
  onAudioUnlock,
}: ControlDockProps) {
  const [showKeys, setShowKeys] = useState(false);

  const leftActive = telemetry.leftSignal && telemetry.signalBlinkOn;
  const rightActive = telemetry.rightSignal && telemetry.signalBlinkOn;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center px-3 pb-3 sm:px-5 sm:pb-4">
      {/* Compact Keybindings Popover (only on click) */}
      {showKeys && !collapsed && (
        <div
          className="pointer-events-auto mb-2 w-full max-w-[680px] rounded-2xl border border-[#D8B4C0] bg-[#FFFBFD]/95 px-4 py-3 text-xs text-[#5B3545] shadow-[0_12px_32px_rgba(120,64,84,0.14)]"
          role="dialog"
          aria-label="Keyboard controls"
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="font-display text-sm font-semibold text-[#3B1E2A]">
              Keyboard Controls
            </span>
            <button
              type="button"
              onClick={() => setShowKeys(false)}
              className="rounded-lg px-2 py-1 text-xs font-medium text-[#754E5E] hover:bg-[#F5E8EE] hover:text-[#3B1E2A]"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 sm:grid-cols-3">
            <div><span className="font-mono font-semibold text-[#3B1E2A]">W / ↑</span> Accelerator</div>
            <div><span className="font-mono font-semibold text-[#3B1E2A]">S / ↓ / Space</span> Brake</div>
            <div><span className="font-mono font-semibold text-[#3B1E2A]">A / ←</span> Steer Left</div>
            <div><span className="font-mono font-semibold text-[#3B1E2A]">D / →</span> Steer Right</div>
            <div><span className="font-mono font-semibold text-[#3B1E2A]">P / R / N / G</span> P / R / N / D</div>
            <div><span className="font-mono font-semibold text-[#3B1E2A]">L</span> Headlights</div>
            <div><span className="font-mono font-semibold text-[#3B1E2A]">Q</span> Left Blinker</div>
            <div><span className="font-mono font-semibold text-[#3B1E2A]">E</span> Right Blinker</div>
            <div><span className="font-mono font-semibold text-[#3B1E2A]">H</span> Hide / Show Panel</div>
          </div>
        </div>
      )}

      {/* Dock Collapse Tab */}
      <button
        type="button"
        onClick={() => {
          onAudioUnlock();
          onToggleCollapse();
        }}
        className="pointer-events-auto mb-1.5 flex h-8 items-center gap-1.5 rounded-t-xl rounded-b-lg border border-[#D8B4C0]/70 bg-[#FFFBFD]/95 px-3.5 text-xs font-medium text-[#6B4354] shadow-[0_2px_10px_rgba(120,64,84,0.08)] transition-colors hover:bg-white hover:text-[#3B1E2A] whitespace-nowrap shrink-0"
      >
        {collapsed ? (
          <>
            <ChevronUp className="h-3.5 w-3.5" />
            Show Controls
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5" />
            Hide Controls
          </>
        )}
      </button>

      {/* Main Consolidated Interactive Control Dock */}
      {!collapsed && (
        <div
          className="pointer-events-auto w-full max-w-[960px] rounded-2xl border border-[#D8B4C0]/80 bg-[#FFFBFD]/95 px-3.5 py-3 shadow-[0_14px_38px_rgba(118,66,86,0.13)] sm:px-5 sm:py-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
            {/* 1. Ignition & Reset */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onAudioUnlock();
                  onToggleEngine();
                }}
                aria-pressed={telemetry.engineOn}
                className={`flex min-h-[46px] items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  telemetry.engineOn
                    ? 'border-[#CC5A7F] bg-[#CC5A7F] text-white shadow-[0_4px_14px_rgba(204,90,127,0.3)] hover:bg-[#BA4A6E]'
                    : 'border-[#D4B0BC] bg-white text-[#4A2535] hover:bg-[#F9EFF3]'
                }`}
              >
                <Power className="h-4 w-4" />
                {telemetry.engineOn ? 'Stop' : 'Start'}
              </button>

              <button
                type="button"
                onClick={() => {
                  onAudioUnlock();
                  onReset();
                }}
                aria-label="Reset system"
                title="Reset vehicle simulation"
                className="flex min-h-[46px] min-w-[46px] items-center justify-center rounded-xl border border-[#D8B8C3] bg-white px-3 text-xs font-medium text-[#6B4354] transition-colors hover:bg-[#F7ECF1] hover:text-[#3B1E2A] whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            {/* 2. Steering Wheel Control */}
            <SteeringWheelControl
              angleDeg={telemetry.steeringAngle}
              onManualChange={onManualSteering}
              onInteractStart={onAudioUnlock}
            />

            {/* 3. Gear Selector P / R / N / D */}
            <div className="flex flex-col items-center gap-1 shrink-0">
              <div
                className="flex items-center gap-1 rounded-xl border border-[#DFC2CC] bg-[#F5EAF0] p-1"
                role="group"
                aria-label="Gear selector"
              >
                {GEARS.map((g) => {
                  const active = telemetry.gear === g;
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => {
                        onAudioUnlock();
                        onSelectGear(g);
                      }}
                      aria-pressed={active}
                      className={`flex h-11 w-11 items-center justify-center rounded-lg font-display text-base font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#CC5A7F] text-white shadow-[0_3px_10px_rgba(204,90,127,0.3)]'
                          : 'text-[#6B4354] hover:bg-white/80 hover:text-[#3B1E2A]'
                      }`}
                    >
                      {g === 'D' && active && telemetry.engineOn
                        ? `D${telemetry.autoGearNumber}`
                        : g}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] font-medium text-[#8C6474]">
                Gear · P R N G
              </span>
            </div>

            {/* 4. Signals & Headlights */}
            <div className="flex flex-col items-center gap-1 shrink-0">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onAudioUnlock();
                    onToggleLeftSignal();
                  }}
                  aria-label="Left turn signal"
                  aria-pressed={telemetry.leftSignal}
                  title="Left blinker (Q)"
                  className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-colors shrink-0 ${
                    leftActive
                      ? 'border-[#059669] bg-[#10B981] text-white shadow-[0_0_14px_rgba(16,185,129,0.45)]'
                      : telemetry.leftSignal
                        ? 'border-[#10B981]/60 bg-[#ECFDF5] text-[#059669]'
                        : 'border-[#D8B8C3] bg-white text-[#6B4354] hover:bg-[#F7ECF1]'
                  }`}
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onAudioUnlock();
                    onCycleHeadlights();
                  }}
                  aria-label="Cycle headlights"
                  title="Cycle headlights: Off / Low / High (L)"
                  className={`flex h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    telemetry.headlights === 'HIGH'
                      ? 'border-[#1D4ED8] bg-[#2563EB] text-white shadow-[0_0_14px_rgba(37,99,235,0.35)]'
                      : telemetry.headlights === 'LOW'
                        ? 'border-[#60A5FA] bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'border-[#D8B8C3] bg-white text-[#6B4354] hover:bg-[#F7ECF1]'
                  }`}
                >
                  {telemetry.headlights === 'HIGH' ? (
                    <Sun className="h-4 w-4" />
                  ) : (
                    <Lightbulb className="h-4 w-4" />
                  )}
                  <span>{telemetry.headlights === 'OFF' ? 'Off' : telemetry.headlights === 'LOW' ? 'Low' : 'High'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onAudioUnlock();
                    onToggleRightSignal();
                  }}
                  aria-label="Right turn signal"
                  aria-pressed={telemetry.rightSignal}
                  title="Right blinker (E)"
                  className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-colors shrink-0 ${
                    rightActive
                      ? 'border-[#059669] bg-[#10B981] text-white shadow-[0_0_14px_rgba(16,185,129,0.45)]'
                      : telemetry.rightSignal
                        ? 'border-[#10B981]/60 bg-[#ECFDF5] text-[#059669]'
                        : 'border-[#D8B8C3] bg-white text-[#6B4354] hover:bg-[#F7ECF1]'
                  }`}
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
              <span className="text-[11px] font-medium text-[#8C6474]">
                Lights · Q L E
              </span>
            </div>

            {/* 5. Pedals (Hold-to-engage for Touch & Mouse) */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onPointerDown={(e) => {
                  onAudioUnlock();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  onBrakeChange(true);
                }}
                onPointerUp={() => onBrakeChange(false)}
                onPointerCancel={() => onBrakeChange(false)}
                onPointerLeave={() => onBrakeChange(false)}
                className="relative flex h-[54px] min-w-[78px] select-none flex-col items-center justify-center overflow-hidden rounded-xl border border-[#D8B8C3] bg-white px-3 text-xs font-semibold text-[#6B3348] transition-transform active:scale-[0.97] touch-none"
                title="Hold to brake (S / Arrow Down / Space)"
              >
                <span
                  className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#E66789]/25 transition-opacity"
                  style={{ height: `${Math.round(telemetry.brake * 100)}%` }}
                />
                <span className="relative z-10">Brake</span>
                <span className="relative z-10 text-[10px] font-mono text-[#96687A]">Space</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  onAudioUnlock();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  onThrottleChange(true);
                }}
                onPointerUp={() => onThrottleChange(false)}
                onPointerCancel={() => onThrottleChange(false)}
                onPointerLeave={() => onThrottleChange(false)}
                className="relative flex h-[54px] min-w-[88px] select-none flex-col items-center justify-center overflow-hidden rounded-xl border border-[#CC5A7F] bg-[#FDF1F5] px-3 text-xs font-semibold text-[#A12F56] transition-transform active:scale-[0.97] touch-none"
                title="Hold to accelerate (W / Arrow Up)"
              >
                <span
                  className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#CC5A7F]/30"
                  style={{ height: `${Math.round(telemetry.throttle * 100)}%` }}
                />
                <span className="relative z-10">Throttle</span>
                <span className="relative z-10 text-[10px] font-mono text-[#B04A6E]">W / ↑</span>
              </button>

              <button
                type="button"
                onClick={() => setShowKeys((v) => !v)}
                aria-label="Toggle keyboard shortcuts guide"
                aria-expanded={showKeys}
                className="hidden h-11 w-10 items-center justify-center rounded-xl text-[#8C6474] transition-colors hover:bg-[#F5E8EE] hover:text-[#3B1E2A] sm:flex shrink-0"
              >
                <HelpCircle className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>

          {/* Quiet single-line unboxed telemetry summary strip inside dock for tablet/accessibility */}
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-[#E6CFD7]/60 pt-2 text-[11px] font-medium text-[#7D5566] cockpit-tabular">
            <span className="font-mono text-[#3B1E2A]">
              {Math.round(telemetry.speedKmh)} KM/H
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#3B1E2A]">
              {Math.round(telemetry.rpm).toLocaleString()} RPM
            </span>
            <span aria-hidden="true">·</span>
            <span>Temp {Math.round(telemetry.coolantTempC)}°C</span>
            <span aria-hidden="true">·</span>
            <span>Fuel {Math.round(telemetry.fuelPct)}%</span>
            <span aria-hidden="true">·</span>
            <span>
              Battery {Math.round(telemetry.batteryPct)}%
              {telemetry.regenActive ? ' (Regen)' : ''}
            </span>
            <span aria-hidden="true">·</span>
            <span>ODO {telemetry.odoKm.toFixed(1)} km</span>
            <span aria-hidden="true">·</span>
            <span>Trip {telemetry.tripKm.toFixed(1)} km</span>
          </div>
        </div>
      )}
    </div>
  );
}
