import {
  ControlInputs,
  GearMode,
  HeadlightMode,
  INITIAL_ODO_KM,
  STORAGE_KEY_ODO,
  STORAGE_KEY_TRIP,
  VehicleTelemetry,
} from '../types/cockpit';

export type SimSoundEvent =
  | 'click'
  | 'start'
  | 'stop'
  | 'gear'
  | 'signalOn'
  | 'signalOff'
  | 'alert'
  | 'reset';

const MAX_SPEED_FORWARD = 260;
const MAX_SPEED_REVERSE = 45;
const MAX_RPM = 8000;
const IDLE_RPM = 850;
const BLINK_HALF_PERIOD = 0.46; // seconds

// 7-speed luxury GT shift speed thresholds (km/h)
const GEAR_MAX_SPEEDS = [0, 44, 78, 114, 152, 192, 228, 260];

function readStoredNumber(key: string, fallback: number): number {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = Number.parseFloat(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeStoredNumber(key: string, value: number): void {
  try {
    window.localStorage.setItem(key, value.toFixed(3));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export class VehicleSimulation {
  public readonly state: VehicleTelemetry;
  public readonly inputs: ControlInputs;

  private sweepTimer = 0;
  private blinkTimer = 0;
  private lastSaveTime = 0;
  private lastAutoGear = 1;
  private onSound?: (event: SimSoundEvent) => void;

  // Displayed needle-smoothed values (also mirrored on state for UI)
  private displaySpeed = 0;
  private displayRpm = 0;

  constructor(onSound?: (event: SimSoundEvent) => void) {
    this.onSound = onSound;

    this.state = {
      engineOn: true,
      startupSweepActive: false,
      speedKmh: 0,
      maxSpeedKmh: MAX_SPEED_FORWARD,
      rpm: IDLE_RPM,
      maxRpm: MAX_RPM,
      gear: 'P',
      autoGearNumber: 1,
      throttle: 0,
      brake: 0,
      steeringAngle: 0,
      leftSignal: false,
      rightSignal: false,
      signalBlinkOn: false,
      headlights: 'LOW',
      coolantTempC: 72,
      fuelPct: 86,
      batteryPct: 94,
      regenActive: false,
      odoKm: readStoredNumber(STORAGE_KEY_ODO, INITIAL_ODO_KM),
      tripKm: readStoredNumber(STORAGE_KEY_TRIP, 0),
      warningText: null,
    };

    this.displaySpeed = 0;
    this.displayRpm = IDLE_RPM;

    this.inputs = {
      throttlePressed: false,
      brakePressed: false,
      steerLeftPressed: false,
      steerRightPressed: false,
      manualSteeringTarget: null,
    };
  }

  public setSoundCallback(cb?: (event: SimSoundEvent) => void): void {
    this.onSound = cb;
  }

  public toggleEngine(): void {
    if (this.state.engineOn) {
      this.state.engineOn = false;
      this.state.startupSweepActive = false;
      this.sweepTimer = 0;
      this.state.leftSignal = false;
      this.state.rightSignal = false;
      this.state.signalBlinkOn = false;
      this.emitSound('stop');
    } else {
      this.state.engineOn = true;
      this.state.startupSweepActive = true;
      this.sweepTimer = 0;
      this.emitSound('start');
    }
  }

  public setGear(next: GearMode): void {
    if (this.state.gear === next) return;
    if (!this.state.engineOn && next !== 'P') {
      this.state.warningText = 'Start engine to shift';
      this.emitSound('alert');
      return;
    }
    // Gentle safety behavior if switching between R and D at speed
    if (
      (next === 'R' && this.state.gear === 'D' && this.state.speedKmh > 18) ||
      (next === 'P' && this.state.speedKmh > 25)
    ) {
      this.state.warningText = next === 'P' ? 'Slow down for Park' : 'Brake before Reverse';
      this.emitSound('alert');
      return;
    }
    this.state.gear = next;
    this.state.warningText = null;
    this.emitSound('gear');
  }

  public toggleLeftSignal(): void {
    if (!this.state.engineOn) {
      this.emitSound('alert');
      return;
    }
    const next = !this.state.leftSignal;
    this.state.leftSignal = next;
    if (next) {
      this.state.rightSignal = false;
      this.blinkTimer = 0;
      this.state.signalBlinkOn = true;
      this.emitSound('signalOn');
    } else {
      this.state.signalBlinkOn = false;
      this.emitSound('click');
    }
  }

  public toggleRightSignal(): void {
    if (!this.state.engineOn) {
      this.emitSound('alert');
      return;
    }
    const next = !this.state.rightSignal;
    this.state.rightSignal = next;
    if (next) {
      this.state.leftSignal = false;
      this.blinkTimer = 0;
      this.state.signalBlinkOn = true;
      this.emitSound('signalOn');
    } else {
      this.state.signalBlinkOn = false;
      this.emitSound('click');
    }
  }

  public cycleHeadlights(): void {
    const order: HeadlightMode[] = ['OFF', 'LOW', 'HIGH'];
    const idx = order.indexOf(this.state.headlights);
    this.state.headlights = order[(idx + 1) % order.length];
    this.emitSound('click');
  }

  public setHeadlights(mode: HeadlightMode): void {
    if (this.state.headlights === mode) return;
    this.state.headlights = mode;
    this.emitSound('click');
  }

  public reset(): void {
    this.state.engineOn = true;
    this.state.startupSweepActive = true;
    this.sweepTimer = 0;
    this.state.speedKmh = 0;
    this.displaySpeed = 0;
    this.state.rpm = 0;
    this.displayRpm = 0;
    this.state.gear = 'P';
    this.state.autoGearNumber = 1;
    this.lastAutoGear = 1;
    this.state.throttle = 0;
    this.state.brake = 0;
    this.state.steeringAngle = 0;
    this.state.leftSignal = false;
    this.state.rightSignal = false;
    this.state.signalBlinkOn = false;
    this.state.headlights = 'LOW';
    this.state.coolantTempC = 68;
    this.state.fuelPct = 100;
    this.state.batteryPct = 100;
    this.state.regenActive = false;
    this.state.tripKm = 0;
    this.state.warningText = null;
    this.inputs.throttlePressed = false;
    this.inputs.brakePressed = false;
    this.inputs.steerLeftPressed = false;
    this.inputs.steerRightPressed = false;
    this.inputs.manualSteeringTarget = null;
    writeStoredNumber(STORAGE_KEY_TRIP, 0);
    this.emitSound('reset');
  }

  public step(rawDt: number, elapsedSec: number): void {
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    const s = this.state;

    // 1. Pedal travel smoothing
    const targetThrottle = this.inputs.throttlePressed && s.engineOn ? 1 : 0;
    const targetBrake = this.inputs.brakePressed ? 1 : 0;
    s.throttle += (targetThrottle - s.throttle) * (1 - Math.exp(-dt * 12));
    s.brake += (targetBrake - s.brake) * (1 - Math.exp(-dt * 14));

    // 2. Steering wheel angle (-180 to +180 deg)
    if (this.inputs.manualSteeringTarget !== null) {
      const clamped = Math.max(-180, Math.min(180, this.inputs.manualSteeringTarget));
      s.steeringAngle += (clamped - s.steeringAngle) * (1 - Math.exp(-dt * 16));
    } else if (this.inputs.steerLeftPressed && !this.inputs.steerRightPressed) {
      s.steeringAngle = Math.max(-180, s.steeringAngle - 165 * dt);
    } else if (this.inputs.steerRightPressed && !this.inputs.steerLeftPressed) {
      s.steeringAngle = Math.min(180, s.steeringAngle + 165 * dt);
    } else {
      // Natural self-centering caster torque
      s.steeringAngle *= Math.exp(-dt * 4.5);
      if (Math.abs(s.steeringAngle) < 0.25) s.steeringAngle = 0;
    }

    // 3. Turn signal relay blinker
    if (s.leftSignal || s.rightSignal) {
      this.blinkTimer += dt;
      if (this.blinkTimer >= BLINK_HALF_PERIOD) {
        this.blinkTimer -= BLINK_HALF_PERIOD;
        s.signalBlinkOn = !s.signalBlinkOn;
        this.emitSound(s.signalBlinkOn ? 'signalOn' : 'signalOff');
      }
    } else {
      this.blinkTimer = 0;
      s.signalBlinkOn = false;
    }

    // 4. Startup luxury needle sweep animation
    if (s.startupSweepActive) {
      this.sweepTimer += dt;
      const dur = 1.45;
      if (this.sweepTimer >= dur) {
        s.startupSweepActive = false;
        this.sweepTimer = 0;
      } else {
        const p = this.sweepTimer / dur;
        // Smooth bell curve up to 1.0 and back to 0.0
        const wave = Math.sin(p * Math.PI);
        s.speedKmh = wave * MAX_SPEED_FORWARD;
        s.rpm = wave * MAX_RPM;
        return;
      }
    }

    // 5. Longitudinal physics (Speed & Gear)
    let speed = this.displaySpeed;
    const hasEnergy = s.fuelPct > 0.05 || s.batteryPct > 0.2;

    if (!s.engineOn) {
      // Engine off: gentle coasting to stop
      speed = Math.max(0, speed - (22 + s.brake * 85) * dt);
      s.regenActive = false;
    } else if (s.gear === 'P') {
      // Park: hold speed at zero
      speed *= Math.exp(-dt * 8);
      if (speed < 0.3) speed = 0;
      s.regenActive = false;
    } else if (s.gear === 'N') {
      // Neutral: aero drag + braking
      const drag = 6.5 + 0.0005 * speed * speed;
      speed = Math.max(0, speed - (drag + s.brake * 82) * dt);
      s.regenActive = speed > 6 && s.brake > 0.15;
    } else if (s.gear === 'D') {
      if (s.throttle > 0.02 && hasEnergy) {
        // Sporty luxury GT acceleration curve tapering softly near 260 km/h
        const headroom = Math.max(0.18, 1 - speed / (MAX_SPEED_FORWARD * 1.12));
        const accel = 44 * s.throttle * headroom;
        speed += accel * dt;
      }
      // Natural rolling + aero resistance
      const drag = 4.2 + 0.00048 * speed * speed;
      speed -= drag * dt;
      // Progressive braking
      if (s.brake > 0.02) {
        speed -= 88 * s.brake * dt;
      }
      speed = Math.max(0, Math.min(MAX_SPEED_FORWARD, speed));
      s.regenActive = speed > 5 && (s.brake > 0.12 || s.throttle < 0.05);
    } else if (s.gear === 'R') {
      if (s.throttle > 0.02 && hasEnergy) {
        const headroom = Math.max(0.2, 1 - speed / (MAX_SPEED_REVERSE * 1.15));
        speed += 22 * s.throttle * headroom * dt;
      }
      const drag = 5.5 + 0.001 * speed * speed;
      speed -= drag * dt;
      if (s.brake > 0.02) {
        speed -= 75 * s.brake * dt;
      }
      speed = Math.max(0, Math.min(MAX_SPEED_REVERSE, speed));
      s.regenActive = speed > 3 && s.brake > 0.15;
    }

    this.displaySpeed = speed;
    s.speedKmh = speed;

    // 6. Coupled RPM & 7-Speed Automatic Transmission logic
    let targetRpm = 0;
    if (!s.engineOn) {
      targetRpm = 0;
      s.autoGearNumber = 1;
    } else if (s.gear === 'P' || s.gear === 'N') {
      // Free-revving smoothly with accelerator pedal
      targetRpm = IDLE_RPM + s.throttle * 6750;
      s.autoGearNumber = 1;
    } else if (s.gear === 'R') {
      targetRpm = IDLE_RPM + (speed / MAX_SPEED_REVERSE) * 4100 + s.throttle * 950;
      s.autoGearNumber = 1;
    } else {
      // Determine current automatic gear 1-7
      let g = 1;
      for (let i = 1; i <= 7; i++) {
        if (speed <= GEAR_MAX_SPEEDS[i]) {
          g = i;
          break;
        }
        g = 7;
      }
      s.autoGearNumber = g;
      this.lastAutoGear = g;

      const low = GEAR_MAX_SPEEDS[g - 1] * 0.72;
      const high = GEAR_MAX_SPEEDS[g];
      const ratio = Math.max(0, Math.min(1, (speed - low) / Math.max(1, high - low)));
      const baseRpm = g === 1 ? IDLE_RPM + ratio * 5250 : 2450 + ratio * 3850;
      // Slight torque-converter flare under heavy throttle
      targetRpm = baseRpm + s.throttle * (g === 7 ? 1200 : 820);
      if (speed < 1.5 && s.throttle < 0.05) {
        targetRpm = IDLE_RPM;
      }
    }

    // Clamp RPM + tiny organic idle micro-shimmer when on
    const shimmer = s.engineOn ? Math.sin(elapsedSec * 9.5) * 22 + Math.cos(elapsedSec * 15) * 10 : 0;
    targetRpm = Math.max(0, Math.min(MAX_RPM, targetRpm + (targetRpm > 400 ? shimmer : 0)));

    // Faster snap down on upshift feel
    const rpmLambda = targetRpm > this.displayRpm ? 7.5 : 10.5;
    this.displayRpm += (targetRpm - this.displayRpm) * (1 - Math.exp(-dt * rpmLambda));
    s.rpm = this.displayRpm;

    // 7. Distance integration (ODO & Trip)
    if (speed > 0.4) {
      // Slightly lively visual scale (3.5x) so Trip/ODO visibly advance during demo driving
      const deltaKm = (speed / 3600) * dt * 3.5;
      s.odoKm += deltaKm;
      s.tripKm += deltaKm;
    }

    // 8. Thermal, Fuel & Battery telemetry
    const targetTemp = !s.engineOn
      ? 42
      : 86 + (s.rpm / MAX_RPM) * 20 + (speed / MAX_SPEED_FORWARD) * 6;
    s.coolantTempC += (targetTemp - s.coolantTempC) * (1 - Math.exp(-dt * 0.25));

    if (s.engineOn) {
      const fuelBurn = (0.015 + s.throttle * 0.48 + (s.rpm / MAX_RPM) * 0.14) * dt;
      s.fuelPct = Math.max(0, s.fuelPct - fuelBurn);

      if (s.regenActive) {
        const regenGain = (0.18 + s.brake * 0.55) * dt;
        s.batteryPct = Math.min(100, s.batteryPct + regenGain);
      } else {
        const drain = (0.02 + s.throttle * 0.36 + (s.headlights === 'HIGH' ? 0.04 : 0.01)) * dt;
        s.batteryPct = Math.max(0, s.batteryPct - drain);
      }
    }

    // 9. Clear transient warnings and set active safety alerts
    if (!hasEnergy) {
      s.warningText = 'Low energy — Press Reset';
    } else if (s.rpm > 6850 && s.engineOn) {
      s.warningText = 'High RPM zone';
    } else if (s.coolantTempC > 107) {
      s.warningText = 'High coolant temp';
    } else if (s.fuelPct < 15) {
      s.warningText = 'Low fuel level';
    } else if (s.batteryPct < 15) {
      s.warningText = 'Low battery charge';
    } else if (s.warningText && !s.warningText.includes('Park') && !s.warningText.includes('Reverse') && !s.warningText.includes('Start')) {
      s.warningText = null;
    } else if (
      s.warningText === 'Start engine to shift' && s.engineOn
    ) {
      s.warningText = null;
    } else if (
      (s.warningText === 'Slow down for Park' || s.warningText === 'Brake before Reverse') &&
      speed < 12
    ) {
      s.warningText = null;
    }

    // Persist ODO & Trip periodically (every 2s)
    if (elapsedSec - this.lastSaveTime > 2) {
      this.lastSaveTime = elapsedSec;
      writeStoredNumber(STORAGE_KEY_ODO, s.odoKm);
      writeStoredNumber(STORAGE_KEY_TRIP, s.tripKm);
    }

    void this.lastAutoGear;
  }

  private emitSound(event: SimSoundEvent): void {
    this.onSound?.(event);
  }
}
