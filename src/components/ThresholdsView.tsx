import React from 'react';
import { ProtectionThresholds } from '../types/telemetry';
import { RotateCcw } from 'lucide-react';

interface ThresholdsViewProps {
  thresholds: ProtectionThresholds;
  onChange: (next: ProtectionThresholds) => void;
}

const DEFAULT_VALUES: ProtectionThresholds = {
  lowVoltageWarnV: 12.1,
  lowVoltageCutoffV: 11.5,
  overCurrentLimitA: 25.0,
  overTempWarnC: 45.0,
  batteryCapacityAh: 100,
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
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-5 border-b border-[#24324a]">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Protection &amp; Battery Calibration Thresholds
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Changes immediately update real-time fault detection and battery state-of-charge modeling.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onChange(DEFAULT_VALUES)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium bg-[#0f172a] border border-[#334155] text-slate-200 hover:border-slate-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
              Low Battery Warning (V)
            </label>
            <input
              id="lowVoltageWarnV"
              type="number"
              step="0.1"
              min="10.5"
              max="13.2"
              value={thresholds.lowVoltageWarnV}
              onChange={(e) => updateField('lowVoltageWarnV', parseFloat(e.target.value))}
              className="w-full px-3 py-2.5 rounded-md bg-[#0b1120] border border-[#24324a] text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-[#38bdf8]"
            />
            <p className="text-xs text-slate-400 mt-1.5">
              Triggers warning badge when bank drops below this voltage.
            </p>
          </div>

          <div>
            <label
              htmlFor="lowVoltageCutoffV"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Low Voltage Disconnect Cutoff (V)
            </label>
            <input
              id="lowVoltageCutoffV"
              type="number"
              step="0.1"
              min="10.0"
              max="12.5"
              value={thresholds.lowVoltageCutoffV}
              onChange={(e) => updateField('lowVoltageCutoffV', parseFloat(e.target.value))}
              className="w-full px-3 py-2.5 rounded-md bg-[#0b1120] border border-[#24324a] text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-[#38bdf8]"
            />
            <p className="text-xs text-slate-400 mt-1.5">
              Triggers critical fault state to protect cell longevity.
            </p>
          </div>

          <div>
            <label
              htmlFor="overCurrentLimitA"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Load Overcurrent Limit (A)
            </label>
            <input
              id="overCurrentLimitA"
              type="number"
              step="0.5"
              min="5"
              max="100"
              value={thresholds.overCurrentLimitA}
              onChange={(e) => updateField('overCurrentLimitA', parseFloat(e.target.value))}
              className="w-full px-3 py-2.5 rounded-md bg-[#0b1120] border border-[#24324a] text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-[#38bdf8]"
            />
            <p className="text-xs text-slate-400 mt-1.5">
              Warning activates at 85% of limit; fault triggers at 100%.
            </p>
          </div>

          <div>
            <label
              htmlFor="overTempWarnC"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Thermal Warning Threshold (°C)
            </label>
            <input
              id="overTempWarnC"
              type="number"
              step="1"
              min="30"
              max="75"
              value={thresholds.overTempWarnC}
              onChange={(e) => updateField('overTempWarnC', parseFloat(e.target.value))}
              className="w-full px-3 py-2.5 rounded-md bg-[#0b1120] border border-[#24324a] text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-[#38bdf8]"
            />
            <p className="text-xs text-slate-400 mt-1.5">
              Monitors NTC / DS18B20 battery enclosure temperature sensor.
            </p>
          </div>

          <div>
            <label
              htmlFor="batteryCapacityAh"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Nominal Bank Capacity (Ah)
            </label>
            <input
              id="batteryCapacityAh"
              type="number"
              step="10"
              min="20"
              max="800"
              value={thresholds.batteryCapacityAh}
              onChange={(e) => updateField('batteryCapacityAh', parseFloat(e.target.value))}
              className="w-full px-3 py-2.5 rounded-md bg-[#0b1120] border border-[#24324a] text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-[#38bdf8]"
            />
            <p className="text-xs text-slate-400 mt-1.5">
              Used for Coulomb-counting runtime and reserve capacity math.
            </p>
          </div>
        </div>
      </section>

      <aside className="instrument-panel p-6 flex flex-col justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-100 mb-3">
            12V Bank Reference Band
          </h3>
          <dl className="space-y-3 text-xs font-mono tabular-nums">
            <div className="flex justify-between py-2 border-b border-[#24324a]">
              <dt className="text-slate-400">Absorption / Bulk</dt>
              <dd className="text-[#22c55e]">14.20 – 14.60 V</dd>
            </div>
            <div className="flex justify-between py-2 border-b border-[#24324a]">
              <dt className="text-slate-400">Float / Resting</dt>
              <dd className="text-[#38bdf8]">13.20 – 13.60 V</dd>
            </div>
            <div className="flex justify-between py-2 border-b border-[#24324a]">
              <dt className="text-slate-400">Warning Trigger</dt>
              <dd className="text-[#eab308]">&le; {thresholds.lowVoltageWarnV.toFixed(2)} V</dd>
            </div>
            <div className="flex justify-between py-2 border-b border-[#24324a]">
              <dt className="text-slate-400">LVD Cutoff</dt>
              <dd className="text-[#ef4444]">&le; {thresholds.lowVoltageCutoffV.toFixed(2)} V</dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-slate-400">Stored Energy (12.8V)</dt>
              <dd className="text-slate-200">
                {(thresholds.batteryCapacityAh * 12.8).toFixed(0)} Wh
              </dd>
            </div>
          </dl>
        </div>

        <p className="text-xs text-slate-400 leading-relaxed mt-6 pt-4 border-t border-[#24324a]">
          Thresholds apply immediately to incoming telemetry packets whether running in simulated physics mode or polling a live ESP32 HTTP endpoint.
        </p>
      </aside>
    </div>
  );
};
