export type GearMode = 'P' | 'R' | 'N' | 'D';

export type HeadlightMode = 'OFF' | 'LOW' | 'HIGH';

export type CameraPreset = 'front' | 'angle' | 'rear';

export interface VehicleTelemetry {
  engineOn: boolean;
  startupSweepActive: boolean;
  speedKmh: number;
  maxSpeedKmh: number;
  rpm: number;
  maxRpm: number;
  gear: GearMode;
  autoGearNumber: number; // 1-7 when in D
  throttle: number; // 0-1
  brake: number; // 0-1
  steeringAngle: number; // -180 to 180 deg
  leftSignal: boolean;
  rightSignal: boolean;
  signalBlinkOn: boolean;
  headlights: HeadlightMode;
  coolantTempC: number; // 35 - 120
  fuelPct: number; // 0 - 100
  batteryPct: number; // 0 - 100
  regenActive: boolean;
  odoKm: number;
  tripKm: number;
  warningText: string | null;
}

export interface ControlInputs {
  throttlePressed: boolean;
  brakePressed: boolean;
  steerLeftPressed: boolean;
  steerRightPressed: boolean;
  manualSteeringTarget: number | null; // degrees when dragging wheel directly
}

export const INITIAL_ODO_KM = 1284.6;
export const STORAGE_KEY_ODO = 'pw_cockpit_odo_km_v1';
export const STORAGE_KEY_TRIP = 'pw_cockpit_trip_km_v1';
