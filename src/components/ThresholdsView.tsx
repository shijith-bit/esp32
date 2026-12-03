import React from 'react';
import { ProtectionThresholds } from '../types/telemetry';
import { RotateCcw } from 'lucide-react';

interface ThresholdsViewProps {
  thresholds: ProtectionThresholds;
  onChange: (next: ProtectionThresholds) => void;
}

const DEFAULT_VALUES: ProtectionThresholds = {
  lowVoltageWarnV: 22.8,
  lowVoltageCutoffV: 20.4,
  pvActiveThresholdV: 2.0,
  nominalAcVoltageV: 230,
  batteryCapacityAh: 200,
};

export const ThresholdsView: React.FC<ThresholdsViewProps> = ({
  thresholds,
  onChange,
}) => {
  const updateField = (key: keyof ProtectionThresholds, value: number) => {
    if (Number.isNaN(value)) return;
    onChange({ ...thresholds, [key]: value });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <section className="instrument-panel p-6 lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-5 border-b border-[#252e3d]">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              24V Hybrid Bank &amp; Protection Thresholds
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Calibrates power flow activation limits and low-voltage protection rules for live Firebase packets and the simulator.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onChange(DEFAULT_VALUES)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium bg-[#11161f] border border-[#334155] text-slate-200 hover:border-slate-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label
              htmlFor="lowVoltageWarnV"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              24V Low Battery Warning (V)
            </label>
            <input
              id="lowVoltageWarnV"
              type="number"
              step="0.2"
              min="20.0"
              max="26.0"
              value={thresholds.lowVoltageWarnV}
              onChange={(e) => updateField('lowVoltageWarnV', parseFloat(e.target.value))}
              className="w-full px-3 py-2.5 rounded-md bg-[#0b0e14] border border-[#252e3d] text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-[#3b82f6]"
            />
            <p className="text-xs text-slate-400 mt-1.5">
              Triggers warning alert when the 24V bank falls at or below this voltage.
            </p>
          </div>

          <div>
            <label
              htmlFor="lowVoltageCutoffV"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Battery Flow / LVD Cutoff (V)
            </label>
            <input
              id="lowVoltageCutoffV"
              type="number"
              step="0.2"
              min="18.0"
              max="24.0"
              value={thresholds.lowVoltageCutoffV}
              onChange={(e) => updateField('lowVoltageCutoffV', parseFloat(e.target.value))}
              className="w-full px-3 py-2.5 rounded-md bg-[#0b0e14] border border-[#252e3d] text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-[#3b82f6]"
            />
            <p className="text-xs text-slate-400 mt-1.5">
              Matches active flow threshold (default 20.4 V) and triggers critical LVD fault.
            </p>
          </div>

          <div>
            <label
              htmlFor="pvActiveThresholdV"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              PV Flow Activation Voltage (V)
            </label>
            <input
              id="pvActiveThresholdV"
              type="number"
              step="0.5"
              min="0.5"
              max="20"
              value={thresholds.pvActiveThresholdV}
              onChange={(e) => updateField('pvActiveThresholdV', parseFloat(e.target.value))}
              className="w-full px-3 py-2.5 rounded-md bg-[#0b0e14] border border-[#252e3d] text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-[#3b82f6]"
            />
            <p className="text-xs text-slate-400 mt-1.5">
              Minimum PV voltage (default 2.0 V) required to animate the solar input path.
            </p>
          </div>

          <div>
            <label
              htmlFor="nominalAcVoltageV"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Nominal AC Mains Voltage (V)
            </label>
            <input
              id="nominalAcVoltageV"
              type="number"
              step="5"
              min="110"
              max="240"
              value={thresholds.nominalAcVoltageV}
              onChange={(e) => updateField('nominalAcVoltageV', parseFloat(e.target.value))}
              className="w-full px-3 py-2.5 rounded-md bg-[#0b0e14] border border-[#252e3d] text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-[#3b82f6]"
            />
            <p className="text-xs text-slate-400 mt-1.5">
              Grid reference voltage used by the 24V hybrid inverter simulator.
            </p>
          </div>

          <div>
            <label
              htmlFor="batteryCapacityAh"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Nominal 24V Bank Capacity (Ah)
            </label>
            <input
              id="batteryCapacityAh"
              type="number"
              step="20"
              min="50"
              max="1000"
              value={thresholds.batteryCapacityAh}
              onChange={(e) => updateField('batteryCapacityAh', parseFloat(e.target.value))}
              className="w-full px-3 py-2.5 rounded-md bg-[#0b0e14] border border-[#252e3d] text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-[#3b82f6]"
            />
            <p className="text-xs text-slate-400 mt-1.5">
              Used to compute stored kWh reserve at 25.6 V nominal.
            </p>
          </div>
        </div>
      </section>

      <aside className="instrument-panel p-6 flex flex-col justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-100 mb-3">
            24V Bank Reference Band
          </h3>
          <dl className="space-y-3 text-xs font-mono tabular-nums">
            <div className="flex justify-between py-2 border-b border-[#252e3d]">
              <dt className="text-slate-400">Absorption / Bulk</dt>
              <dd className="text-[#10b981]">28.20 – 28.80 V</dd>
            </div>
            <div className="flex justify-between py-2 border-b border-[#252e3d]">
              <dt className="text-slate-400">Float / Resting</dt>
              <dd className="text-[#3b82f6]">26.80 – 27.40 V</dd>
            </div>
            <div className="flex justify-between py-2 border-b border-[#252e3d]">
              <dt className="text-slate-400">Warning Trigger</dt>
              <dd className="text-[#f59e0b]">&le; {thresholds.lowVoltageWarnV.toFixed(2)} V</dd>
            </div>
            <div className="flex justify-between py-2 border-b border-[#252e3d]">
              <dt className="text-slate-400">LVD Cutoff</dt>
              <dd className="text-[#ef4444]">&le; {thresholds.lowVoltageCutoffV.toFixed(2)} V</dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-slate-400">Stored Energy (25.6V)</dt>
              <dd className="text-slate-200">
                {((thresholds.batteryCapacityAh * 25.6) / 1000).toFixed(2)} kWh
              </dd>
            </div>
          </dl>
        </div>

        <p className="text-xs text-slate-400 leading-relaxed mt-6 pt-4 border-t border-[#252e3d]">
          Protection thresholds evaluate continuously against incoming Firebase RTDB sensor packets and simulated 24V hybrid inverter cycles.
        </p>
      </aside>
    </div>
  );
};
