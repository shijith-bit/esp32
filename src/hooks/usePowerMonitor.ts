import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BatteryChargeStage,
  DataSourceMode,
  FaultEvent,
  LoadPreset,
  PowerTelemetry,
  ProtectionThresholds,
  RelayState,
  SystemSeverity,
  TelemetryPoint,
} from '../types/telemetry';

const DEFAULT_THRESHOLDS: ProtectionThresholds = {
  lowVoltageWarnV: 12.1,
  lowVoltageCutoffV: 11.5,
  overCurrentLimitA: 25.0,
  overTempWarnC: 45.0,
  batteryCapacityAh: 100,
};

const DEFAULT_RELAYS: RelayState = {
  solarInput: true,
  dcAuxLoad: true,
  inverterAc: true,
  coolingFan: false,
};

function formatTimeLabel(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function evaluateFault(
  battV: number,
  loadA: number,
  tempC: number,
  thresholds: ProtectionThresholds
): { code: string; severity: SystemSeverity } {
  if (battV <= thresholds.lowVoltageCutoffV) {
    return { code: 'LOW VOLTAGE CUTOFF', severity: 'err' };
  }
  if (loadA >= thresholds.overCurrentLimitA) {
    return { code: 'OVERCURRENT FAULT', severity: 'err' };
  }
  if (tempC >= thresholds.overTempWarnC + 8) {
    return { code: 'THERMAL SHUTDOWN', severity: 'err' };
  }
  if (battV <= thresholds.lowVoltageWarnV) {
    return { code: 'LOW BATTERY WARN', severity: 'warn' };
  }
  if (loadA >= thresholds.overCurrentLimitA * 0.85) {
    return { code: 'HIGH LOAD WARN', severity: 'warn' };
  }
  if (tempC >= thresholds.overTempWarnC) {
    return { code: 'ELEVATED TEMP', severity: 'warn' };
  }
  return { code: 'SYSTEM OK', severity: 'ok' };
}

function voltageFromSoc(socPct: number, netCurrentA: number): number {
  // 12V LiFePO4 / AGM hybrid curve with slight internal resistance sag/rise
  const baseV = 11.4 + (socPct / 100) * 1.95;
  const irDelta = netCurrentA * 0.018;
  return Number(clamp(baseV + irDelta, 10.5, 14.6).toFixed(2));
}

function createInitialHistory(baseSolarW: number, baseLoadW: number): TelemetryPoint[] {
  const now = Date.now();
  const points: TelemetryPoint[] = [];
  for (let i = 29; i >= 0; i--) {
    const t = now - i * 1000;
    const wave = Math.sin((30 - i) * 0.22) * 8;
    const sW = Math.max(0, Number((baseSolarW + wave).toFixed(1)));
    const lW = Math.max(0, Number((baseLoadW + Math.cos((30 - i) * 0.18) * 5).toFixed(1)));
    const v = Number((13.05 + (sW - lW) * 0.0012).toFixed(2));
    points.push({
      timestamp: t,
      timeLabel: formatTimeLabel(t),
      battVoltage: v,
      solarPowerW: sW,
      loadPowerW: lW,
    });
  }
  return points;
}

export function usePowerMonitor() {
  const [mode, setMode] = useState<DataSourceMode>('simulated');
  const [esp32Url, setEsp32Url] = useState<string>('http://192.168.1.50/api/status');
  const [pollIntervalMs, setPollIntervalMs] = useState<number>(1000);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  const [irradiancePct, setIrradiancePct] = useState<number>(78);
  const [loadPreset, setLoadPreset] = useState<LoadPreset>('nominal');
  const [thresholds, setThresholds] = useState<ProtectionThresholds>(DEFAULT_THRESHOLDS);
  const [relays, setRelays] = useState<RelayState>(DEFAULT_RELAYS);

  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'polling' | 'error'>('connected');
  const [connectionError, setConnectionError] = useState<string | null>(null);

  const socRef = useRef<number>(84.2);
  const solarWhRef = useRef<number>(642.5);
  const loadWhRef = useRef<number>(418.2);
  const uptimeRef = useRef<number>(14820);
  const lastFaultCodeRef = useRef<string>('SYSTEM OK');

  const [telemetry, setTelemetry] = useState<PowerTelemetry>(() => {
    const battPct = socRef.current;
    const solarPowerW = 195.0;
    const loadPowerW = 112.4;
    const battVoltage = 13.18;
    const battCurrent = Number(((solarPowerW - loadPowerW) / battVoltage).toFixed(2));
    return {
      timestamp: Date.now(),
      battVoltage,
      battCurrent,
      battPct,
      battDeficit: Number((100 - battPct).toFixed(1)),
      battTempC: 28.4,
      battStage: 'Bulk',
      solarVoltage: 18.4,
      solarCurrent: Number((solarPowerW / 18.4).toFixed(2)),
      solarPowerW,
      solarDailyWh: solarWhRef.current,
      mpptEfficiencyPct: 96.4,
      loadVoltage: 13.15,
      loadCurrent: Number((loadPowerW / 13.15).toFixed(2)),
      loadPowerW,
      loadDailyWh: loadWhRef.current,
      netPowerW: Number((solarPowerW - loadPowerW).toFixed(1)),
      wifiRssiDbm: -56,
      uptimeSec: uptimeRef.current,
      faultCode: 'SYSTEM OK',
      faultSeverity: 'ok',
    };
  });

  const [history, setHistory] = useState<TelemetryPoint[]>(() =>
    createInitialHistory(195, 112)
  );

  const [events, setEvents] = useState<FaultEvent[]>([
    {
      id: 'init-1',
      timestamp: Date.now() - 42000,
      timeLabel: formatTimeLabel(Date.now() - 42000),
      severity: 'ok',
      code: 'SYSTEM OK',
      message: 'Telemetry link initialized; MPPT tracking active.',
    },
  ]);

  const appendFaultEvent = useCallback(
    (severity: SystemSeverity, code: string, message: string) => {
      const now = Date.now();
      setEvents((prev) => [
        {
          id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: now,
          timeLabel: formatTimeLabel(now),
          severity,
          code,
          message,
        },
        ...prev.slice(0, 24),
      ]);
    },
    []
  );

  const toggleRelay = useCallback(
    (key: keyof RelayState) => {
      setRelays((prev) => {
        const nextVal = !prev[key];
        const labels: Record<keyof RelayState, string> = {
          solarInput: 'PV Array Input Contactor',
          dcAuxLoad: 'DC Aux Bus Relay',
          inverterAc: 'Inverter AC Output Relay',
          coolingFan: 'Enclosure Cooling Fan',
        };
        appendFaultEvent(
          'ok',
          'RELAY STATE',
          `${labels[key]} switched ${nextVal ? 'ON' : 'OFF'}.`
        );
        return { ...prev, [key]: nextVal };
      });
    },
    [appendFaultEvent]
  );

  const stepSimulation = useCallback(() => {
    const now = Date.now();
    uptimeRef.current += Math.round(pollIntervalMs / 1000);

    // Solar calculation (250W nominal 18V panel array)
    const jitterSolar = (Math.random() - 0.5) * 4.5;
    const rawSolarW = relays.solarInput
      ? clamp((irradiancePct / 100) * 255 + jitterSolar, 0, 275)
      : 0;
    const solarVoltage =
      relays.solarInput && irradiancePct > 3
        ? Number((17.6 + (irradiancePct / 100) * 2.1 + (Math.random() - 0.5) * 0.15).toFixed(2))
        : 0.2;
    const solarPowerW = Number(rawSolarW.toFixed(1));
    const solarCurrent =
      solarVoltage > 5 ? Number((solarPowerW / solarVoltage).toFixed(2)) : 0;

    // Load calculation based on preset + relays
    const presetBaseW: Record<LoadPreset, number> = {
      idle: 18,
      nominal: 112,
      heavy: 245,
      overload: 355,
    };
    let targetLoadW = 0;
    if (relays.dcAuxLoad) targetLoadW += presetBaseW[loadPreset] * 0.35;
    if (relays.inverterAc) targetLoadW += presetBaseW[loadPreset] * 0.65;
    if (relays.coolingFan) targetLoadW += 8.5;

    const jitterLoad = targetLoadW > 0 ? (Math.random() - 0.5) * 5.0 : 0;
    const loadPowerW = Number(Math.max(0, targetLoadW + jitterLoad).toFixed(1));

    // Integrate SOC (accelerated slightly for observable charge/deficit response)
    const approxV = voltageFromSoc(socRef.current, 0);
    const estNetA = (solarPowerW * 0.96 - loadPowerW) / approxV;
    const dtHours = (pollIntervalMs / 1000) / 3600;
    // Scale 18x in simulation so users can watch charge/deficit move live
    const deltaSoc = ((estNetA * dtHours * 18) / thresholds.batteryCapacityAh) * 100;
    socRef.current = clamp(socRef.current + deltaSoc, 4, 100);

    const battPct = Number(socRef.current.toFixed(1));
    const battDeficit = Number((100 - battPct).toFixed(1));
    const battVoltage = voltageFromSoc(battPct, estNetA);
    const battCurrent = Number(((solarPowerW * 0.96 - loadPowerW) / battVoltage).toFixed(2));
    const loadVoltage = Number(Math.max(0, battVoltage - Math.abs(loadPowerW) * 0.0004).toFixed(2));
    const loadCurrent = loadVoltage > 1 ? Number((loadPowerW / loadVoltage).toFixed(2)) : 0;

    // Thermal model
    const ambientC = 24.5;
    const thermalLoad = (Math.abs(battCurrent) * 0.32) + (loadPowerW * 0.032) - (relays.coolingFan ? 5.2 : 0);
    const battTempC = Number(clamp(ambientC + thermalLoad + (Math.random() - 0.5) * 0.25, 18, 62).toFixed(1));

    // Integrate Wh counters
    solarWhRef.current = Number((solarWhRef.current + solarPowerW * dtHours).toFixed(2));
    loadWhRef.current = Number((loadWhRef.current + loadPowerW * dtHours).toFixed(2));

    const fault = evaluateFault(battVoltage, loadCurrent, battTempC, thresholds);

    let battStage: BatteryChargeStage = 'Discharging';
    if (fault.severity === 'err' && fault.code === 'LOW VOLTAGE CUTOFF') {
      battStage = 'Fault Cutoff';
    } else if (battVoltage <= thresholds.lowVoltageWarnV) {
      battStage = 'Low Voltage';
    } else if (battCurrent > 0.4) {
      if (battPct >= 98) battStage = 'Float';
      else if (battPct >= 88) battStage = 'Absorption';
      else battStage = 'Bulk';
    }

    if (fault.code !== lastFaultCodeRef.current) {
      lastFaultCodeRef.current = fault.code;
      appendFaultEvent(
        fault.severity,
        fault.code,
        fault.severity === 'ok'
          ? 'All electrical and thermal channels returned within nominal limits.'
          : `Triggered at ${battVoltage.toFixed(2)}V / ${loadCurrent.toFixed(1)}A / ${battTempC.toFixed(1)}°C.`
      );
    }

    const nextTelemetry: PowerTelemetry = {
      timestamp: now,
      battVoltage,
      battCurrent,
      battPct,
      battDeficit,
      battTempC,
      battStage,
      solarVoltage,
      solarCurrent,
      solarPowerW,
      solarDailyWh: solarWhRef.current,
      mpptEfficiencyPct: solarPowerW > 5 ? Number((95.2 + Math.random() * 2.1).toFixed(1)) : 0,
      loadVoltage,
      loadCurrent,
      loadPowerW,
      loadDailyWh: loadWhRef.current,
      netPowerW: Number((solarPowerW - loadPowerW).toFixed(1)),
      wifiRssiDbm: Math.round(-56 + (Math.random() - 0.5) * 4),
      uptimeSec: uptimeRef.current,
      faultCode: fault.code,
      faultSeverity: fault.severity,
    };

    setTelemetry(nextTelemetry);
    setConnectionStatus('connected');
    setConnectionError(null);
    setHistory((prev) => [
      ...prev.slice(-59),
      {
        timestamp: now,
        timeLabel: formatTimeLabel(now),
        battVoltage,
        solarPowerW,
        loadPowerW,
      },
    ]);
  }, [appendFaultEvent, irradiancePct, loadPreset, pollIntervalMs, relays, thresholds]);

  const pollEsp32Endpoint = useCallback(async () => {
    setConnectionStatus('polling');
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(esp32Url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      window.clearTimeout(timer);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      const data = await res.json();
      const now = Date.now();

      const battVoltage = Number(data.battVoltage ?? data.batt_v ?? 0);
      const battPct = Number(data.battPct ?? data.batt_pct ?? 0);
      const battDeficit = Number(data.battDeficit ?? (100 - battPct).toFixed(1));
      const solarPowerW = Number(data.solarPowerW ?? data.solar_w ?? 0);
      const solarVoltage = Number(data.solarVoltage ?? data.solar_v ?? 0);
      const solarCurrent = Number(
        data.solarCurrent ?? (solarVoltage > 0 ? solarPowerW / solarVoltage : 0)
      );
      const loadPowerW = Number(data.loadPowerW ?? data.load_w ?? 0);
      const loadVoltage = Number(data.loadVoltage ?? battVoltage);
      const loadCurrent = Number(
        data.loadCurrent ?? (loadVoltage > 0 ? loadPowerW / loadVoltage : 0)
      );
      const battTempC = Number(data.battTempC ?? data.temp_c ?? 25);
      const battCurrent = Number(
        data.battCurrent ??
          (battVoltage > 0 ? (solarPowerW - loadPowerW) / battVoltage : 0)
      );

      const fault = evaluateFault(battVoltage, loadCurrent, battTempC, thresholds);

      const nextTelemetry: PowerTelemetry = {
        timestamp: now,
        battVoltage,
        battCurrent: Number(battCurrent.toFixed(2)),
        battPct,
        battDeficit,
        battTempC,
        battStage: data.battStage ?? (battCurrent >= 0 ? 'Bulk' : 'Discharging'),
        solarVoltage,
        solarCurrent: Number(solarCurrent.toFixed(2)),
        solarPowerW,
        solarDailyWh: Number(data.solarDailyWh ?? 0),
        mpptEfficiencyPct: Number(data.mpptEfficiencyPct ?? 96.0),
        loadVoltage,
        loadCurrent: Number(loadCurrent.toFixed(2)),
        loadPowerW,
        loadDailyWh: Number(data.loadDailyWh ?? 0),
        netPowerW: Number((solarPowerW - loadPowerW).toFixed(1)),
        wifiRssiDbm: Number(data.wifiRssiDbm ?? -60),
        uptimeSec: Number(data.uptimeSec ?? 0),
        faultCode: data.faultCode ?? fault.code,
        faultSeverity: data.faultSeverity ?? fault.severity,
      };

      setTelemetry(nextTelemetry);
      setConnectionStatus('connected');
      setConnectionError(null);
      setHistory((prev) => [
        ...prev.slice(-59),
        {
          timestamp: now,
          timeLabel: formatTimeLabel(now),
          battVoltage,
          solarPowerW,
          loadPowerW,
        },
      ]);
    } catch (err) {
      window.clearTimeout(timer);
      setConnectionStatus('error');
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to reach ESP32 endpoint';
      setConnectionError(
        `${msg} — Ensure the ESP32 is on the same LAN and sends Access-Control-Allow-Origin: *.`
      );
    }
  }, [esp32Url, thresholds]);

  useEffect(() => {
    if (isPaused) return;
    const id = window.setInterval(() => {
      if (mode === 'simulated') {
        stepSimulation();
      } else {
        pollEsp32Endpoint();
      }
    }, pollIntervalMs);
    return () => window.clearInterval(id);
  }, [isPaused, mode, pollEsp32Endpoint, pollIntervalMs, stepSimulation]);

  const clearEvents = useCallback(() => {
    setEvents([]);
  }, []);

  const resetEnergyCounters = useCallback(() => {
    solarWhRef.current = 0;
    loadWhRef.current = 0;
    appendFaultEvent('ok', 'COUNTERS RESET', 'Daily solar and load Wh accumulators cleared.');
  }, [appendFaultEvent]);

  return {
    mode,
    setMode,
    esp32Url,
    setEsp32Url,
    pollIntervalMs,
    setPollIntervalMs,
    isPaused,
    setIsPaused,
    irradiancePct,
    setIrradiancePct,
    loadPreset,
    setLoadPreset,
    thresholds,
    setThresholds,
    relays,
    toggleRelay,
    telemetry,
    history,
    events,
    clearEvents,
    resetEnergyCounters,
    connectionStatus,
    connectionError,
    pollNow: mode === 'simulated' ? stepSimulation : pollEsp32Endpoint,
  };
}
