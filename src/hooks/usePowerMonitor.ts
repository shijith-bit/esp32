import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DataSourceMode,
  FaultEvent,
  FirebaseSensorPayload,
  LoadPreset,
  PowerTelemetry,
  ProtectionThresholds,
  RelayState,
  SystemSeverity,
  TelemetryPoint,
} from '../types/telemetry';

export const DEFAULT_FIREBASE_URL =
  'https://esp32-monitor-825e6-default-rtdb.asia-southeast1.firebasedatabase.app/sensors.json';

const DEFAULT_THRESHOLDS: ProtectionThresholds = {
  lowVoltageWarnV: 22.8,
  lowVoltageCutoffV: 20.4,
  pvActiveThresholdV: 2.0,
  nominalAcVoltageV: 230,
  batteryCapacityAh: 200,
};

const DEFAULT_RELAYS: RelayState = {
  pvBreaker: true,
  acGridInput: true,
  inverterOutput: true,
  batteryContactor: true,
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

function evaluateSystemState(
  battV: number,
  circuitFault: boolean,
  battStatus: string,
  thresholds: ProtectionThresholds
): { code: string; severity: SystemSeverity } {
  if (circuitFault) {
    return { code: 'Circuit Fault', severity: 'err' };
  }
  if (battV > 0 && battV <= thresholds.lowVoltageCutoffV) {
    return { code: 'Low Voltage Cutoff', severity: 'err' };
  }
  if (
    (battV > 0 && battV <= thresholds.lowVoltageWarnV) ||
    battStatus.toUpperCase().includes('LOW') ||
    battStatus.toUpperCase().includes('WARN')
  ) {
    return { code: 'Low Battery Warning', severity: 'warn' };
  }
  return { code: 'Normal', severity: 'ok' };
}

function createInitialHistory(): TelemetryPoint[] {
  const now = Date.now();
  const points: TelemetryPoint[] = [];
  for (let i = 19; i >= 0; i--) {
    const t = now - i * 2000;
    points.push({
      timestamp: t,
      timeLabel: formatTimeLabel(t),
      solarKw: 0,
      battVoltage: 0,
      acInputVoltage: 0,
      loadKw: 0,
    });
  }
  return points;
}

function createEmptyTelemetry(): PowerTelemetry {
  return {
    timestamp: Date.now(),
    solarKw: 0,
    solarVoltage: 0,
    solarPercentage: 0,
    solarDailyKwh: 0,
    acInputVoltage: 0,
    acStatus: 'MAINS OFF',
    gridActive: false,
    battVoltage: 0,
    battPct: 0,
    battDeficit: 0,
    battStatus: 'NORMAL',
    battCurrentA: 0,
    battActive: false,
    loadKw: 0,
    loadCurrentA: 0,
    loadActive: false,
    loadDailyKwh: 0,
    circuitFault: false,
    faultCode: 'Connecting',
    faultSeverity: 'warn',
    netKw: 0,
    uptimeSec: 0,
    rawPayload: {
      solar_kw: 0,
      solar_voltage: 0,
      solar_percentage: 0,
      ac_input_voltage: 0,
      ac_status: 'MAINS OFF',
      battery_voltage: 0,
      battery_percentage: 0,
      battery_status: 'NORMAL',
      battery_deficit: 0,
      circuit_fault: false,
    },
  };
}

export function usePowerMonitor() {
  const [mode, setMode] = useState<DataSourceMode>('firebase');
  const [endpointUrl, setEndpointUrl] = useState<string>(DEFAULT_FIREBASE_URL);
  const [pollIntervalMs, setPollIntervalMs] = useState<number>(2000);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  // Simulator parameters (used when mode === 'simulated')
  const [irradiancePct, setIrradiancePct] = useState<number>(74);
  const [loadPreset, setLoadPreset] = useState<LoadPreset>('nominal');
  const [simGridOn, setSimGridOn] = useState<boolean>(true);
  const [simFaultInjected, setSimFaultInjected] = useState<boolean>(false);

  const [thresholds, setThresholds] = useState<ProtectionThresholds>(DEFAULT_THRESHOLDS);
  const [relays, setRelays] = useState<RelayState>(DEFAULT_RELAYS);

  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'polling' | 'error'>(
    'polling'
  );
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [hasLivePacket, setHasLivePacket] = useState<boolean>(false);

  const socRef = useRef<number>(82.0);
  const solarKwhRef = useRef<number>(2.48);
  const loadKwhRef = useRef<number>(1.86);
  const uptimeRef = useRef<number>(0);
  const lastFaultStateRef = useRef<string>('INIT');

  const [telemetry, setTelemetry] = useState<PowerTelemetry>(() => createEmptyTelemetry());
  const [history, setHistory] = useState<TelemetryPoint[]>(() => createInitialHistory());
  const [events, setEvents] = useState<FaultEvent[]>([]);

  const appendEvent = useCallback(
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
        ...prev.slice(0, 29),
      ]);
    },
    []
  );

  const toggleRelay = useCallback(
    (key: keyof RelayState) => {
      setRelays((prev) => {
        const next = !prev[key];
        const labels: Record<keyof RelayState, string> = {
          pvBreaker: 'PV Array DC Breaker',
          acGridInput: 'AC Mains Input Relay',
          inverterOutput: 'Inverter Load Output',
          batteryContactor: '24V Battery Contactor',
        };
        appendEvent(
          'ok',
          'Relay Control',
          `${labels[key]} switched ${next ? 'ON' : 'OFF'}.`
        );
        return { ...prev, [key]: next };
      });
    },
    [appendEvent]
  );

  const pollFirebaseEndpoint = useCallback(async () => {
    setConnectionStatus('polling');
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4500);

    try {
      const res = await fetch(endpointUrl, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      window.clearTimeout(timer);

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }

      const data = await res.json();
      if (!data || typeof data !== 'object') {
        throw new Error('Empty payload returned from Firebase RTDB /sensors.json');
      }

      const now = Date.now();
      const dtHours = pollIntervalMs / 1000 / 3600;
      uptimeRef.current += Math.round(pollIntervalMs / 1000);

      const solarKw = Number(data.solar_kw ?? 0);
      const solarVoltage = Number(data.solar_voltage ?? 0);
      const solarPercentage = Number(data.solar_percentage ?? 0);

      const acInputVoltage = Number(data.ac_input_voltage ?? 0);
      const acStatus = String(data.ac_status ?? 'MAINS OFF');

      const battVoltage = Number(data.battery_voltage ?? 0);
      const battPct = Number(data.battery_percentage ?? 0);
      const battStatus = String(data.battery_status ?? 'NORMAL');
      const battDeficit = Number(
        data.battery_deficit ?? Math.max(0, 100 - battPct).toFixed(1)
      );

      const circuitFault = Boolean(data.circuit_fault);

      const gridActive = acStatus.toUpperCase() !== 'MAINS OFF' && acInputVoltage > 20;
      const pvActive = solarVoltage >= thresholds.pvActiveThresholdV;
      const battActive = battVoltage > thresholds.lowVoltageCutoffV;

      // Derive load kW if supplied, otherwise estimate active hybrid load from bus state
      const rawLoadKw =
        data.load_kw !== undefined
          ? Number(data.load_kw)
          : !circuitFault && (pvActive || gridActive || battActive)
            ? Number(Math.max(0.18, solarKw * 0.62 + (gridActive ? 0.35 : 0)).toFixed(2))
            : 0;
      const loadActive = !circuitFault && rawLoadKw > 0.01;

      solarKwhRef.current = Number((solarKwhRef.current + solarKw * dtHours).toFixed(4));
      loadKwhRef.current = Number((loadKwhRef.current + rawLoadKw * dtHours).toFixed(4));

      const netKw = Number((solarKw - rawLoadKw).toFixed(2));
      const battCurrentA =
        battVoltage > 5 ? Number(((netKw * 1000) / battVoltage).toFixed(1)) : 0;
      const loadCurrentA =
        acInputVoltage > 50
          ? Number(((rawLoadKw * 1000) / acInputVoltage).toFixed(1))
          : battVoltage > 5
            ? Number(((rawLoadKw * 1000) / battVoltage).toFixed(1))
            : 0;

      const evalState = evaluateSystemState(battVoltage, circuitFault, battStatus, thresholds);

      if (evalState.code !== lastFaultStateRef.current) {
        if (lastFaultStateRef.current !== 'INIT') {
          appendEvent(
            evalState.severity,
            evalState.code,
            `PV ${solarKw.toFixed(2)} kW · AC ${acInputVoltage.toFixed(1)} V (${acStatus}) · Batt ${battVoltage.toFixed(2)} V (${battPct}%)`
          );
        } else {
          appendEvent(
            evalState.severity,
            'Firebase Sync',
            `Connected to live RTDB stream (${evalState.code}).`
          );
        }
        lastFaultStateRef.current = evalState.code;
      }

      const rawPayload: FirebaseSensorPayload = {
        solar_kw: solarKw,
        solar_voltage: solarVoltage,
        solar_percentage: solarPercentage,
        ac_input_voltage: acInputVoltage,
        ac_status: acStatus,
        battery_voltage: battVoltage,
        battery_percentage: battPct,
        battery_status: battStatus,
        battery_deficit: battDeficit,
        circuit_fault: circuitFault,
      };

      const nextTelemetry: PowerTelemetry = {
        timestamp: now,
        solarKw,
        solarVoltage,
        solarPercentage,
        solarDailyKwh: solarKwhRef.current,
        acInputVoltage,
        acStatus,
        gridActive,
        battVoltage,
        battPct,
        battDeficit,
        battStatus,
        battCurrentA,
        battActive,
        loadKw: rawLoadKw,
        loadCurrentA,
        loadActive,
        loadDailyKwh: loadKwhRef.current,
        circuitFault,
        faultCode: evalState.code,
        faultSeverity: evalState.severity,
        netKw,
        uptimeSec: uptimeRef.current,
        rawPayload,
      };

      setTelemetry(nextTelemetry);
      setHasLivePacket(true);
      setConnectionStatus('connected');
      setConnectionError(null);
      setHistory((prev) => [
        ...prev.slice(-59),
        {
          timestamp: now,
          timeLabel: formatTimeLabel(now),
          solarKw,
          battVoltage,
          acInputVoltage,
          loadKw: rawLoadKw,
        },
      ]);
    } catch (err) {
      window.clearTimeout(timer);
      const msg = err instanceof Error ? err.message : 'Firebase RTDB unreachable';
      setConnectionStatus('error');
      setConnectionError(msg);
      if (lastFaultStateRef.current !== 'OFFLINE') {
        lastFaultStateRef.current = 'OFFLINE';
        appendEvent('err', 'Offline', `RTDB sync error: ${msg}`);
      }
      setTelemetry((prev) => ({
        ...prev,
        faultCode: 'Offline',
        faultSeverity: 'err',
      }));
    }
  }, [appendEvent, endpointUrl, pollIntervalMs, thresholds]);

  const stepSimulation = useCallback(() => {
    const now = Date.now();
    const dtHours = pollIntervalMs / 1000 / 3600;
    uptimeRef.current += Math.round(pollIntervalMs / 1000);

    // 24V Hybrid Inverter simulation (up to 2.40 kW PV array)
    const pvMaxKw = 2.4;
    const jitterPv = (Math.random() - 0.5) * 0.04;
    const solarKw = relays.pvBreaker
      ? Number(clamp((irradiancePct / 100) * pvMaxKw + jitterPv, 0, 2.55).toFixed(2))
      : 0;
    const solarVoltage =
      relays.pvBreaker && irradiancePct > 2
        ? Number((32.5 + (irradiancePct / 100) * 11.2 + (Math.random() - 0.5) * 0.3).toFixed(1))
        : 0.4;
    const solarPercentage = relays.pvBreaker
      ? Math.round(clamp((solarKw / pvMaxKw) * 100, 0, 100))
      : 0;

    // AC Grid Mains
    const gridActive = relays.acGridInput && simGridOn;
    const acInputVoltage = gridActive
      ? Number((thresholds.nominalAcVoltageV + (Math.random() - 0.5) * 2.4).toFixed(1))
      : 0;
    const acStatus = gridActive ? 'MAINS ON' : 'MAINS OFF';

    // Load demand
    const presetKw: Record<LoadPreset, number> = {
      idle: 0.14,
      nominal: 0.68,
      heavy: 1.55,
      overload: 2.35,
    };
    const loadKw =
      relays.inverterOutput && !simFaultInjected
        ? Number(Math.max(0, presetKw[loadPreset] + (Math.random() - 0.5) * 0.04).toFixed(2))
        : 0;

    // 24V Battery bank SOC & voltage
    const gridAssistKw = gridActive ? 0.55 : 0;
    const netPowerKw = solarKw + gridAssistKw - loadKw;
    const approx24V = 23.2 + (socRef.current / 100) * 4.4;
    const battCurrentA = relays.batteryContactor
      ? Number(((netPowerKw * 1000) / approx24V).toFixed(1))
      : 0;

    const deltaSoc = ((battCurrentA * dtHours * 24) / thresholds.batteryCapacityAh) * 100;
    socRef.current = clamp(socRef.current + deltaSoc, 5, 100);

    const battPct = Math.round(socRef.current);
    const battDeficit = Number((100 - socRef.current).toFixed(1));
    const battVoltage = relays.batteryContactor
      ? Number(
          clamp(21.2 + (socRef.current / 100) * 6.4 + battCurrentA * 0.015, 19.8, 28.8).toFixed(2)
        )
      : 0;

    const battStatus =
      battVoltage <= thresholds.lowVoltageCutoffV
        ? 'CRITICAL'
        : battVoltage <= thresholds.lowVoltageWarnV
          ? 'LOW'
          : battCurrentA > 1.5
            ? 'CHARGING'
            : 'NORMAL';

    const circuitFault = simFaultInjected || loadPreset === 'overload';
    const evalState = evaluateSystemState(battVoltage, circuitFault, battStatus, thresholds);

    solarKwhRef.current = Number((solarKwhRef.current + solarKw * dtHours).toFixed(4));
    loadKwhRef.current = Number((loadKwhRef.current + loadKw * dtHours).toFixed(4));

    if (evalState.code !== lastFaultStateRef.current) {
      lastFaultStateRef.current = evalState.code;
      appendEvent(
        evalState.severity,
        evalState.code,
        `Simulator state: PV ${solarKw.toFixed(2)} kW · Batt ${battVoltage.toFixed(2)} V · ${acStatus}`
      );
    }

    const loadCurrentA =
      acInputVoltage > 50
        ? Number(((loadKw * 1000) / acInputVoltage).toFixed(1))
        : battVoltage > 5
          ? Number(((loadKw * 1000) / battVoltage).toFixed(1))
          : 0;

    const rawPayload: FirebaseSensorPayload = {
      solar_kw: solarKw,
      solar_voltage: solarVoltage,
      solar_percentage: solarPercentage,
      ac_input_voltage: acInputVoltage,
      ac_status: acStatus,
      battery_voltage: battVoltage,
      battery_percentage: battPct,
      battery_status: battStatus,
      battery_deficit: battDeficit,
      circuit_fault: circuitFault,
    };

    setTelemetry({
      timestamp: now,
      solarKw,
      solarVoltage,
      solarPercentage,
      solarDailyKwh: solarKwhRef.current,
      acInputVoltage,
      acStatus,
      gridActive,
      battVoltage,
      battPct,
      battDeficit,
      battStatus,
      battCurrentA,
      battActive: battVoltage > thresholds.lowVoltageCutoffV,
      loadKw,
      loadCurrentA,
      loadActive: !circuitFault && loadKw > 0.01,
      loadDailyKwh: loadKwhRef.current,
      circuitFault,
      faultCode: evalState.code,
      faultSeverity: evalState.severity,
      netKw: Number((solarKw - loadKw).toFixed(2)),
      uptimeSec: uptimeRef.current,
      rawPayload,
    });

    setHasLivePacket(true);
    setConnectionStatus('connected');
    setConnectionError(null);
    setHistory((prev) => [
      ...prev.slice(-59),
      {
        timestamp: now,
        timeLabel: formatTimeLabel(now),
        solarKw,
        battVoltage,
        acInputVoltage,
        loadKw,
      },
    ]);
  }, [
    appendEvent,
    irradiancePct,
    loadPreset,
    pollIntervalMs,
    relays,
    simFaultInjected,
    simGridOn,
    thresholds,
  ]);

  // Initial immediate poll / step + interval polling
  useEffect(() => {
    if (isPaused) return;
    if (mode === 'firebase') {
      pollFirebaseEndpoint();
    } else {
      stepSimulation();
    }

    const id = window.setInterval(() => {
      if (mode === 'firebase') {
        pollFirebaseEndpoint();
      } else {
        stepSimulation();
      }
    }, pollIntervalMs);

    return () => window.clearInterval(id);
  }, [isPaused, mode, pollFirebaseEndpoint, pollIntervalMs, stepSimulation]);

  const clearEvents = useCallback(() => {
    setEvents([]);
  }, []);

  const resetEnergyCounters = useCallback(() => {
    solarKwhRef.current = 0;
    loadKwhRef.current = 0;
    appendEvent('ok', 'Counters Reset', 'Session kWh accumulators cleared.');
  }, [appendEvent]);

  return {
    mode,
    setMode,
    endpointUrl,
    setEndpointUrl,
    pollIntervalMs,
    setPollIntervalMs,
    isPaused,
    setIsPaused,
    irradiancePct,
    setIrradiancePct,
    loadPreset,
    setLoadPreset,
    simGridOn,
    setSimGridOn,
    simFaultInjected,
    setSimFaultInjected,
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
    hasLivePacket,
    pollNow: mode === 'firebase' ? pollFirebaseEndpoint : stepSimulation,
  };
}
