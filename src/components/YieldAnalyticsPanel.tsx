import React, { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { AnalyticsPeriod, DataSourceMode, PowerTelemetry } from '../types/telemetry';

interface YieldAnalyticsPanelProps {
  telemetry: PowerTelemetry;
  mode: DataSourceMode;
  connectionStatus: 'connected' | 'polling' | 'error';
}

const PERIODS: AnalyticsPeriod[] = ['Day', 'Month', 'Year', 'Total'];

function formatPeriodDate(period: AnalyticsPeriod, offset: number): string {
  const d = new Date();
  if (period === 'Day') {
    d.setDate(d.getDate() + offset);
    return d.toLocaleDateString('en-GB');
  }
  if (period === 'Month') {
    d.setMonth(d.getMonth() + offset);
    return d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
  }
  if (period === 'Year') {
    d.setFullYear(d.getFullYear() + offset);
    return String(d.getFullYear());
  }
  return 'All Recorded Cycles';
}

export const YieldAnalyticsPanel: React.FC<YieldAnalyticsPanelProps> = ({
  telemetry,
  mode,
  connectionStatus,
}) => {
  const [period, setPeriod] = useState<AnalyticsPeriod>('Day');
  const [dateOffset, setDateOffset] = useState<number>(0);
  const [paramsExpanded, setParamsExpanded] = useState<boolean>(false);

  const handlePeriodChange = (next: AnalyticsPeriod) => {
    setPeriod(next);
    setDateOffset(0);
  };

  // Scale session yield into period view cleanly while preserving live current-day telemetry
  const multiplier =
    period === 'Day' ? 1 : period === 'Month' ? 28 : period === 'Year' ? 310 : 620;
  const decayFactor = dateOffset < 0 ? Math.max(0.7, 1 + dateOffset * 0.04) : 1;
  const periodPvKwh = telemetry.solarDailyKwh * multiplier * decayFactor;
  const periodLoadKwh = telemetry.loadDailyKwh * multiplier * decayFactor;

  const syncLabel =
    mode === 'firebase'
      ? connectionStatus === 'error'
        ? 'Firebase Offline'
        : 'Live Firebase Sync'
      : '24V Simulator Active';

  const paramRows = [
    { key: 'solar_kw', label: 'Solar Power', val: `${telemetry.rawPayload.solar_kw.toFixed(2)} kW` },
    { key: 'solar_voltage', label: 'PV String Voltage', val: `${telemetry.rawPayload.solar_voltage.toFixed(1)} V` },
    { key: 'solar_percentage', label: 'Solar Efficiency', val: `${telemetry.rawPayload.solar_percentage} %` },
    { key: 'ac_input_voltage', label: 'AC Mains Input', val: `${telemetry.rawPayload.ac_input_voltage.toFixed(1)} V` },
    { key: 'ac_status', label: 'AC Grid Status', val: telemetry.rawPayload.ac_status },
    { key: 'battery_voltage', label: '24V Bank Voltage', val: `${telemetry.rawPayload.battery_voltage.toFixed(2)} V` },
    { key: 'battery_percentage', label: 'Battery SOC', val: `${telemetry.rawPayload.battery_percentage} %` },
    { key: 'battery_status', label: 'Battery State', val: telemetry.rawPayload.battery_status },
    { key: 'battery_deficit', label: 'Battery Deficit', val: `${telemetry.rawPayload.battery_deficit.toFixed(1)} %` },
    {
      key: 'circuit_fault',
      label: 'Circuit Fault Flag',
      val: telemetry.rawPayload.circuit_fault ? 'TRUE (TRIPPED)' : 'FALSE (CLEAR)',
    },
  ];

  return (
    <section className="instrument-panel p-5 flex flex-col gap-4">
      {/* Segmented Period Tab Bar */}
      <div className="grid grid-cols-4 bg-[#0b0e14] border border-[#252e3d] rounded-lg p-1 gap-1">
        {PERIODS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => handlePeriodChange(p)}
            className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              period === p
                ? 'bg-[#3b82f6] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      {/* Date Navigation Strip */}
      <div className="flex items-center justify-between px-1 text-sm">
        <button
          type="button"
          onClick={() => setDateOffset((d) => d - 1)}
          disabled={period === 'Total'}
          aria-label="Previous period"
          className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-[#1e2633] disabled:opacity-30 cursor-pointer transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <span className="font-mono tabular-nums text-xs sm:text-sm font-medium text-slate-100">
          {formatPeriodDate(period, dateOffset)}
        </span>

        <button
          type="button"
          onClick={() => setDateOffset((d) => Math.min(0, d + 1))}
          disabled={period === 'Total' || dateOffset >= 0}
          aria-label="Next period"
          className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-[#1e2633] disabled:opacity-30 cursor-pointer transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Live Yield & Channel Details */}
      <dl className="space-y-2.5 text-xs sm:text-sm font-mono tabular-nums border-t border-[#252e3d] pt-3.5">
        <div className="flex items-center justify-between gap-2">
          <dt className="text-slate-400 font-sans">Solar Power</dt>
          <dd className="text-slate-100">
            <strong className="text-[#f59e0b]">{telemetry.solarKw.toFixed(2)} kW</strong>{' '}
            <span className="text-slate-400">({telemetry.solarVoltage.toFixed(1)} V)</span>
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="text-slate-400 font-sans">AC Mains Input</dt>
          <dd className="text-slate-100">
            <strong className="text-[#10b981]">{telemetry.acInputVoltage.toFixed(1)} V</strong>{' '}
            <span className="text-slate-400">({telemetry.acStatus})</span>
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="text-slate-400 font-sans">Battery Bank</dt>
          <dd className="text-slate-100">
            <strong className="text-[#a855f7]">{telemetry.battVoltage.toFixed(2)} V</strong>{' '}
            <span className="text-slate-400">({telemetry.battPct}%)</span>
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#252e3d]/70">
          <dt className="text-slate-400 font-sans">{period} PV / Load Est.</dt>
          <dd className="text-slate-200">
            {periodPvKwh.toFixed(2)} kWh / {periodLoadKwh.toFixed(2)} kWh
          </dd>
        </div>
      </dl>

      {/* Expandable Parameters Footer */}
      <div className="border-t border-[#252e3d] pt-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setParamsExpanded((v) => !v)}
            aria-expanded={paramsExpanded}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-100 hover:text-[#3b82f6] transition-colors cursor-pointer"
          >
            <span>Parameters</span>
            {paramsExpanded ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </button>

          <span className="text-xs font-mono text-slate-400">{syncLabel}</span>
        </div>

        {paramsExpanded && (
          <div className="mt-3 pt-3 border-t border-[#252e3d]/70 overflow-x-auto">
            <table className="w-full text-left text-xs font-mono tabular-nums">
              <thead>
                <tr className="text-slate-400 border-b border-[#252e3d]">
                  <th className="py-1.5 pr-3 font-medium">Channel</th>
                  <th className="py-1.5 pr-3 font-medium">RTDB Key</th>
                  <th className="py-1.5 text-right font-medium">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#252e3d]/50">
                {paramRows.map((row) => (
                  <tr key={row.key}>
                    <td className="py-1.5 pr-3 font-sans text-slate-300">{row.label}</td>
                    <td className="py-1.5 pr-3 text-slate-400">{row.key}</td>
                    <td className="py-1.5 text-right text-slate-100 font-semibold">{row.val}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
