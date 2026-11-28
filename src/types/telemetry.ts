export type SystemSeverity = 'ok' | 'warn' | 'err';

export type BatteryChargeStage =
  | 'Bulk'
  | 'Absorption'
  | 'Float'
  | 'Discharging'
  | 'Low Voltage'
  | 'Fault Cutoff';

export interface PowerTelemetry {
  timestamp: number;
  battVoltage: number;
  battCurrent: number; // positive = charging, negative = discharging
  battPct: number;
  battDeficit: number;
  battTempC: number;
  battStage: BatteryChargeStage;

  solarVoltage: number;
  solarCurrent: number;
  solarPowerW: number;
  solarDailyWh: number;
  mpptEfficiencyPct: number;

  loadVoltage: number;
  loadCurrent: number;
  loadPowerW: number;
  loadDailyWh: number;

  netPowerW: number;
  wifiRssiDbm: number;
  uptimeSec: number;
  faultCode: string;
  faultSeverity: SystemSeverity;
}

export interface TelemetryPoint {
  timestamp: number;
  timeLabel: string;
  battVoltage: number;
  solarPowerW: number;
  loadPowerW: number;
}

export interface ProtectionThresholds {
  lowVoltageWarnV: number;
  lowVoltageCutoffV: number;
  overCurrentLimitA: number;
  overTempWarnC: number;
  batteryCapacityAh: number;
}

export interface RelayState {
  solarInput: boolean;
  dcAuxLoad: boolean;
  inverterAc: boolean;
  coolingFan: boolean;
}

export interface FaultEvent {
  id: string;
  timestamp: number;
  timeLabel: string;
  severity: SystemSeverity;
  code: string;
  message: string;
}

export type DataSourceMode = 'simulated' | 'esp32';

export type LoadPreset = 'idle' | 'nominal' | 'heavy' | 'overload';
