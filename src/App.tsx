import { useState } from 'react';
import { Pause, Play, RotateCcw, Trash2 } from 'lucide-react';
import { usePowerMonitor } from './hooks/usePowerMonitor';
import { TelemetryChart } from './components/TelemetryChart';
import { ThresholdsView } from './components/ThresholdsView';
import { Esp32SchemaView } from './components/Esp32SchemaView';
import { LoadPreset, RelayState, SystemSeverity } from './types/telemetry';

type ActiveTab = 'monitor' | 'thresholds' | 'esp32';

function formatUptime(totalSec: number): string {
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function severityTextClass(sev: SystemSeverity): string {
  if (sev === 'err') return 'text-[#ef4444]';
  if (sev === 'warn') return 'text-[#eab308]';
  return 'text-[#22c55e]';
}

function severityGlyph(sev: SystemSeverity): string {
  if (sev === 'err') return '✖';
  if (sev === 'warn') return '▲';
  return '●';
}

const LOAD_PRESETS: { id: LoadPreset; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'nominal', label: 'Nominal' },
  { id: 'heavy', label: 'Heavy' },
  { id: 'overload', label: 'Overload' },
];

const RELAY_ITEMS: { key: keyof RelayState; label: string; detail: string }[] = [
  { key: 'solarInput', label: 'PV Array Input', detail: 'MPPT DC Contactor' },
  { key: 'dcAuxLoad', label: 'DC Aux Bus', detail: '12V Fused Rail' },
  { key: 'inverterAc', label: 'Inverter Output', detail: '120V AC Stage' },
  { key: 'coolingFan', label: 'Cooling Fan', detail: 'PWM Enclosure Fan' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('monitor');

  const {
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
    pollNow,
  } = usePowerMonitor();

  const battBarColor =
    telemetry.battVoltage <= thresholds.lowVoltageCutoffV
      ? '#ef4444'
      : telemetry.battVoltage <= thresholds.lowVoltageWarnV
        ? '#eab308'
        : '#22c55e';

  const solarCapacityPct = Math.min(100, (telemetry.solarPowerW / 250) * 100);
  const loadMaxW = thresholds.overCurrentLimitA * telemetry.loadVoltage;
  const loadPctOfMax = loadMaxW > 0 ? Math.min(100, (telemetry.loadPowerW / loadMaxW) * 100) : 0;

  const loadSeverity: SystemSeverity =
    telemetry.loadCurrent >= thresholds.overCurrentLimitA
      ? 'err'
      : telemetry.loadCurrent >= thresholds.overCurrentLimitA * 0.85
        ? 'warn'
        : 'ok';

  const battSeverity: SystemSeverity =
    telemetry.battVoltage <= thresholds.lowVoltageCutoffV
      ? 'err'
      : telemetry.battVoltage <= thresholds.lowVoltageWarnV
        ? 'warn'
        : 'ok';

  const solarStatusText = !relays.solarInput
    ? '● Disconnected'
    : telemetry.solarPowerW > 5
      ? '● MPPT Active'
      : '▲ Low Irradiance';

  const solarStatusClass = !relays.solarInput
    ? 'text-slate-400'
    : telemetry.solarPowerW > 5
      ? 'text-[#38bdf8]'
      : 'text-[#eab308]';

  // Estimated runtime or time to full
  const storedWh = (telemetry.battPct / 100) * thresholds.batteryCapacityAh * 12.8;
  const remainingToFullWh = ((100 - telemetry.battPct) / 100) * thresholds.batteryCapacityAh * 12.8;
  const netLabel =
    telemetry.netPowerW > 2
      ? `Full in ${(remainingToFullWh / telemetry.netPowerW).toFixed(1)} h`
      : telemetry.netPowerW < -2
        ? `Reserve ${(storedWh / Math.abs(telemetry.netPowerW)).toFixed(1)} h`
        : 'Balanced';

  return (
    <div className="min-h-screen flex flex-col bg-[#0b1120] text-[#f8fafc]">
      {/* Strict 3-Zone Top Bar */}
      <header className="border-b border-[#24324a] bg-[#0f172a]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('monitor');
            }}
            className="text-lg font-bold tracking-tight text-[#f8fafc] whitespace-nowrap shrink-0"
          >
            ESP32 Power Monitor
          </a>

          {/* Zone 2: Clean single-line text nav links */}
          <nav className="flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('monitor')}
              className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'monitor'
                  ? 'border-[#38bdf8] text-[#f8fafc]'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Monitor
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('thresholds')}
              className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'thresholds'
                  ? 'border-[#38bdf8] text-[#f8fafc]'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Thresholds
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('esp32')}
              className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'esp32'
                  ? 'border-[#38bdf8] text-[#f8fafc]'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              ESP32 Setup
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-[#38bdf8] text-[#0b1120] hover:bg-[#7dd3fc] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isPaused ? (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Resume Stream</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause Stream</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Secondary Telemetry State Ribbon */}
      <div className="border-b border-[#24324a] bg-[#0b1120]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs font-mono tabular-nums">
          <div className="flex flex-wrap items-center gap-4">
            <span
              id="faultBadge"
              className={`font-semibold tracking-wide ${severityTextClass(telemetry.faultSeverity)}`}
            >
              {severityGlyph(telemetry.faultSeverity)} {telemetry.faultCode}
            </span>
            <span className="text-slate-600" aria-hidden="true">
              /
            </span>
            <span className="text-slate-300">
              NET BALANCE:{' '}
              <strong
                className={
                  telemetry.netPowerW >= 0 ? 'text-[#22c55e]' : 'text-[#eab308]'
                }
              >
                {telemetry.netPowerW >= 0 ? '+' : ''}
                {telemetry.netPowerW.toFixed(1)} W
              </strong>
            </span>
            <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
              /
            </span>
            <span className="text-slate-400 hidden sm:inline">
              BANK TEMP: <strong className="text-slate-200">{telemetry.battTempC.toFixed(1)} °C</strong>
            </span>
          </div>

          <div className="flex items-center gap-3 text-slate-400">
            <span>
              SOURCE:{' '}
              <strong className="text-slate-200">
                {mode === 'simulated' ? 'SIMULATED 12V BUS' : 'ESP32 HTTP JSON'}
              </strong>
            </span>
            {mode === 'esp32' && connectionStatus === 'error' && (
              <span className="text-[#ef4444]">✖ LINK ERROR</span>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'monitor' && (
          <div className="flex flex-col lg:flex-row gap-6 items-start">
            {/* Left Control & Parameter Column */}
            <aside className="w-full lg:w-[320px] shrink-0 space-y-5">
              {/* Simulation Controls or Live Endpoint Notice */}
              <section className="instrument-panel p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400">
                    {mode === 'simulated' ? 'Environment & Load Controls' : 'Live Endpoint Status'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('esp32')}
                    className="text-xs text-[#38bdf8] hover:underline cursor-pointer"
                  >
                    Configure
                  </button>
                </div>

                {mode === 'simulated' ? (
                  <div className="space-y-5">
                    <div>
                      <div className="flex items-center justify-between text-xs mb-2">
                        <label htmlFor="irradianceSlider" className="text-slate-300 font-medium">
                          Solar Irradiance
                        </label>
                        <span className="font-mono tabular-nums text-[#38bdf8] font-semibold">
                          {irradiancePct}%
                        </span>
                      </div>
                      <input
                        id="irradianceSlider"
                        type="range"
                        min={0}
                        max={100}
                        value={irradiancePct}
                        onChange={(e) => setIrradiancePct(Number(e.target.value))}
                        className="telemetry-slider"
                      />
                    </div>

                    <div>
                      <span className="block text-xs text-slate-300 font-medium mb-2">
                        Load Demand Profile
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {LOAD_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => setLoadPreset(preset.id)}
                            className={`px-3 py-2 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                              loadPreset === preset.id
                                ? 'bg-[#1e293b] border-[#38bdf8] text-slate-100'
                                : 'bg-[#0b1120] border-[#24324a] text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 text-xs">
                    <div className="p-3 rounded-md bg-[#0b1120] border border-[#24324a] font-mono break-all text-slate-300">
                      {esp32Url}
                    </div>
                    {connectionError && (
                      <p className="text-[#ef4444] leading-relaxed">{connectionError}</p>
                    )}
                    <button
                      type="button"
                      onClick={pollNow}
                      className="w-full py-2 px-3 rounded-md bg-[#1e293b] border border-[#334155] text-slate-200 font-medium hover:border-slate-400 transition-colors cursor-pointer"
                    >
                      Poll Endpoint Now
                    </button>
                  </div>
                )}
              </section>

              {/* Relay Matrix */}
              <section className="instrument-panel p-5">
                <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400 mb-3.5">
                  GPIO Relay Matrix
                </h2>
                <div className="divide-y divide-[#24324a]">
                  {RELAY_ITEMS.map((item) => {
                    const isOn = relays[item.key];
                    return (
                      <div
                        key={item.key}
                        className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-200 truncate">
                            {item.label}
                          </div>
                          <div className="text-xs text-slate-400">{item.detail}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleRelay(item.key)}
                          aria-pressed={isOn}
                          className={`px-3 py-1.5 rounded-md text-xs font-mono font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            isOn
                              ? 'bg-[#22c55e]/15 border-[#22c55e]/40 text-[#22c55e]'
                              : 'bg-[#0b1120] border-[#24324a] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {isOn ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Daily Energy Balance */}
              <section className="instrument-panel p-5">
                <div className="flex items-center justify-between mb-3.5">
                  <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400">
                    Daily Energy Balance
                  </h2>
                  <button
                    type="button"
                    onClick={resetEnergyCounters}
                    title="Reset daily Wh counters"
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                </div>

                <dl className="space-y-2.5 text-xs font-mono tabular-nums">
                  <div className="flex justify-between py-1.5 border-b border-[#24324a]">
                    <dt className="text-slate-400">PV Yield Today</dt>
                    <dd className="text-[#38bdf8] font-semibold">
                      {telemetry.solarDailyWh.toFixed(1)} Wh
                    </dd>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#24324a]">
                    <dt className="text-slate-400">Load Consumed</dt>
                    <dd className="text-[#eab308] font-semibold">
                      {telemetry.loadDailyWh.toFixed(1)} Wh
                    </dd>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#24324a]">
                    <dt className="text-slate-400">Stored Reserve</dt>
                    <dd className="text-slate-200 font-semibold">{storedWh.toFixed(0)} Wh</dd>
                  </div>
                  <div className="flex justify-between pt-1.5">
                    <dt className="text-slate-400">Projection</dt>
                    <dd className="text-slate-100 font-semibold">{netLabel}</dd>
                  </div>
                </dl>
              </section>
            </aside>

            {/* Right Main Telemetry Viewport */}
            <div className="flex-1 min-w-0 space-y-5">
              {/* Primary 3 Telemetry Cards (Completing & Expanding User's ESP32 Monitor Cards) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* 1. Battery Bank (12V) */}
                <article className="instrument-panel p-5">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400">
                      Battery Bank (12V)
                    </h2>
                    <span
                      id="battStatus"
                      className={`text-xs font-mono font-semibold whitespace-nowrap ${severityTextClass(battSeverity)}`}
                    >
                      {severityGlyph(battSeverity)} {telemetry.battStage}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-1.5 mb-3">
                    <span
                      id="battVoltage"
                      className="text-3xl font-mono font-bold tabular-nums text-[#f8fafc]"
                    >
                      {telemetry.battVoltage.toFixed(2)}
                    </span>
                    <span className="text-sm font-mono text-slate-400">V</span>
                  </div>

                  <div className="progress-track mb-3">
                    <div
                      id="battBar"
                      className="progress-fill"
                      style={{
                        width: `${telemetry.battPct}%`,
                        backgroundColor: battBarColor,
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-xs text-slate-400 font-mono tabular-nums pt-1">
                    <div>
                      Charge:{' '}
                      <span id="battPct" className="text-slate-100 font-semibold">
                        {telemetry.battPct.toFixed(1)}%
                      </span>
                    </div>
                    <div>
                      Deficit:{' '}
                      <span id="battDeficit" className="text-slate-100 font-semibold">
                        {telemetry.battDeficit.toFixed(1)}%
                      </span>
                    </div>
                    <div>
                      Current:{' '}
                      <span
                        className={`font-semibold ${
                          telemetry.battCurrent >= 0 ? 'text-[#22c55e]' : 'text-[#eab308]'
                        }`}
                      >
                        {telemetry.battCurrent >= 0 ? '+' : ''}
                        {telemetry.battCurrent.toFixed(2)} A
                      </span>
                    </div>
                    <div>
                      Temp:{' '}
                      <span className="text-slate-100 font-semibold">
                        {telemetry.battTempC.toFixed(1)} °C
                      </span>
                    </div>
                  </div>
                </article>

                {/* 2. Solar Array (PV Input) */}
                <article className="instrument-panel p-5">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400">
                      Solar Array (PV Input)
                    </h2>
                    <span className={`text-xs font-mono font-semibold whitespace-nowrap ${solarStatusClass}`}>
                      {solarStatusText}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-1.5 mb-3">
                    <span className="text-3xl font-mono font-bold tabular-nums text-[#f8fafc]">
                      {telemetry.solarPowerW.toFixed(1)}
                    </span>
                    <span className="text-sm font-mono text-slate-400">W</span>
                  </div>

                  <div className="progress-track mb-3">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${solarCapacityPct}%`,
                        backgroundColor: '#38bdf8',
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-xs text-slate-400 font-mono tabular-nums pt-1">
                    <div>
                      Panel V:{' '}
                      <span className="text-slate-100 font-semibold">
                        {telemetry.solarVoltage.toFixed(2)} V
                      </span>
                    </div>
                    <div>
                      Current:{' '}
                      <span className="text-slate-100 font-semibold">
                        {telemetry.solarCurrent.toFixed(2)} A
                      </span>
                    </div>
                    <div>
                      Yield:{' '}
                      <span className="text-slate-100 font-semibold">
                        {telemetry.solarDailyWh.toFixed(0)} Wh
                      </span>
                    </div>
                    <div>
                      MPPT Eff:{' '}
                      <span className="text-slate-100 font-semibold">
                        {telemetry.mpptEfficiencyPct.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </article>

                {/* 3. System Load & Inverter */}
                <article className="instrument-panel p-5">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400">
                      Load &amp; Inverter Output
                    </h2>
                    <span
                      className={`text-xs font-mono font-semibold whitespace-nowrap ${severityTextClass(loadSeverity)}`}
                    >
                      {severityGlyph(loadSeverity)}{' '}
                      {loadSeverity === 'err'
                        ? 'Overcurrent'
                        : loadSeverity === 'warn'
                          ? 'High Draw'
                          : telemetry.loadPowerW > 0
                            ? 'Active'
                            : 'Standby'}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-1.5 mb-3">
                    <span className="text-3xl font-mono font-bold tabular-nums text-[#f8fafc]">
                      {telemetry.loadPowerW.toFixed(1)}
                    </span>
                    <span className="text-sm font-mono text-slate-400">W</span>
                  </div>

                  <div className="progress-track mb-3">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${loadPctOfMax}%`,
                        backgroundColor:
                          loadSeverity === 'err'
                            ? '#ef4444'
                            : loadSeverity === 'warn'
                              ? '#eab308'
                              : '#eab308',
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-xs text-slate-400 font-mono tabular-nums pt-1">
                    <div>
                      Bus V:{' '}
                      <span className="text-slate-100 font-semibold">
                        {telemetry.loadVoltage.toFixed(2)} V
                      </span>
                    </div>
                    <div>
                      Current:{' '}
                      <span className="text-slate-100 font-semibold">
                        {telemetry.loadCurrent.toFixed(2)} A
                      </span>
                    </div>
                    <div>
                      Daily:{' '}
                      <span className="text-slate-100 font-semibold">
                        {telemetry.loadDailyWh.toFixed(0)} Wh
                      </span>
                    </div>
                    <div>
                      Limit:{' '}
                      <span className="text-slate-100 font-semibold">
                        {thresholds.overCurrentLimitA.toFixed(1)} A
                      </span>
                    </div>
                  </div>
                </article>
              </div>

              {/* Time-Series Chart */}
              <TelemetryChart history={history} />

              {/* Event & Fault Log */}
              <section className="instrument-panel p-5">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <h2 className="text-sm font-semibold text-slate-200">
                    Protection &amp; Relay Event Log
                  </h2>
                  <button
                    type="button"
                    onClick={clearEvents}
                    disabled={events.length === 0}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs text-slate-400 hover:text-slate-200 disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear Log</span>
                  </button>
                </div>

                {events.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center font-mono">
                    No recorded events in current session.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                      <thead>
                        <tr className="border-b border-[#24324a] text-slate-400">
                          <th className="py-2 pr-4 font-medium">Timestamp</th>
                          <th className="py-2 pr-4 font-medium">State</th>
                          <th className="py-2 font-medium">Detail</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#24324a]/60">
                        {events.slice(0, 8).map((ev) => (
                          <tr key={ev.id}>
                            <td className="py-2 pr-4 text-slate-400 whitespace-nowrap">
                              {ev.timeLabel}
                            </td>
                            <td
                              className={`py-2 pr-4 font-semibold whitespace-nowrap ${severityTextClass(ev.severity)}`}
                            >
                              {severityGlyph(ev.severity)} {ev.code}
                            </td>
                            <td className="py-2 text-slate-300 font-sans">
                              {ev.message}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {activeTab === 'thresholds' && (
          <ThresholdsView thresholds={thresholds} onChange={setThresholds} />
        )}

        {activeTab === 'esp32' && (
          <Esp32SchemaView
            mode={mode}
            setMode={setMode}
            esp32Url={esp32Url}
            setEsp32Url={setEsp32Url}
            pollIntervalMs={pollIntervalMs}
            setPollIntervalMs={setPollIntervalMs}
            connectionStatus={connectionStatus}
            connectionError={connectionError}
            onPollNow={pollNow}
          />
        )}
      </main>

      {/* Connection Bar Footer */}
      <footer className="border-t border-[#24324a] bg-[#0f172a] py-3 px-4 sm:px-6">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              {isPaused
                ? 'STREAM PAUSED'
                : connectionStatus === 'error'
                  ? 'DISCONNECTED'
                  : `POLLING ${pollIntervalMs / 1000}s`}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              LAST PACKET:{' '}
              {new Date(telemetry.timestamp).toLocaleTimeString([], {
                hour12: false,
              })}
            </span>
            <span aria-hidden="true">·</span>
            <span>WIFI RSSI: {telemetry.wifiRssiDbm} dBm</span>
          </div>

          <div>UPTIME: {formatUptime(telemetry.uptimeSec)}</div>
        </div>
      </footer>
    </div>
  );
}
