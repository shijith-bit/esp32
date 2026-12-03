export type SystemSeverity = 'ok' | 'warn' | 'err';

export type BatteryChargeStage =
  | 'NORMAL'
  | 'CHARGING'
  | 'FLOAT'
  | 'DISCHARGING'
  | 'LOW'
  | 'CRITICAL';

export type DataSourceMode = 'firebase' | 'simulated';

export type LoadPreset = 'idle' | 'nominal' | 'heavy' | 'overload';

export type AnalyticsPeriod = 'Day' | 'Month' | 'Year' | 'Total';

export interface FirebaseSensorPayload {
  solar_kw: number;
  solar_voltage: number;
  solar_percentage: number;
  ac_input_voltage: number;
  ac_status: string;
  battery_voltage: number;
  battery_percentage: number;
  battery_status: string;
  battery_deficit: number;
  circuit_fault: boolean;
}

export interface PowerTelemetry {
  timestamp: number;
  // PV Solar
  solarKw: number;
  solarVoltage: number;
  solarPercentage: number;
  solarDailyKwh: number;

  // AC Mains / Grid
  acInputVoltage: number;
  acStatus: string;
  gridActive: boolean;

  // 24V Battery Bank
  battVoltage: number;
  battPct: number;
  battDeficit: number;
  battStatus: string;
  battCurrentA: number;
  battActive: boolean;

  // Output / Load
  loadKw: number;
  loadCurrentA: number;
  loadActive: boolean;
  loadDailyKwh: number;

  // System Fault & Health
  circuitFault: boolean;
  faultCode: string;
  faultSeverity: SystemSeverity;
  netKw: number;
  uptimeSec: number;

  // Raw payload snapshot for parameter inspection
  rawPayload: FirebaseSensorPayload;
}

export interface TelemetryPoint {
  timestamp: number;
  timeLabel: string;
  solarKw: number;
  battVoltage: number;
  acInputVoltage: number;
  loadKw: number;
}

export interface ProtectionThresholds {
  lowVoltageWarnV: number;
  lowVoltageCutoffV: number;
  pvActiveThresholdV: number;
  nominalAcVoltageV: number;
  batteryCapacityAh: number;
}

export interface RelayState {
  pvBreaker: boolean;
  acGridInput: boolean;
  inverterOutput: boolean;
  batteryContactor: boolean;
}

export interface FaultEvent {
  id: string;
  timestamp: number;
  timeLabel: string;
  severity: SystemSeverity;
  code: string;
  message: string;
}
