import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  ChevronDown,
  Cpu,
  Home,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Trash2,
  Zap,
} from 'lucide-react';
import { usePowerMonitor } from './hooks/usePowerMonitor';
import { PowerFlowDiagram } from './components/PowerFlowDiagram';
import { TelemetryChart } from './components/TelemetryChart';
import { YieldAnalyticsPanel } from './components/YieldAnalyticsPanel';
import { ThresholdsView } from './components/ThresholdsView';
import { Esp32SchemaView } from './components/Esp32SchemaView';
import { LoadPreset, RelayState, SystemSeverity } from './types/telemetry';

type ActiveTab = 'monitor' | 'thresholds' | 'device';

function severityTextClass(sev: SystemSeverity): string {
  if (sev === 'err') return 'text-[#ef4444]';
  if (sev === 'warn') return 'text-[#f59e0b]';
  return 'text-[#10b981]';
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
  { key: 'pvBreaker', label: 'PV Array Breaker', detail: 'Solar DC Input' },
  { key: 'acGridInput', label: 'AC Mains Relay', detail: 'Grid Bypass Stage' },
  { key: 'inverterOutput', label: 'Inverter Output', detail: 'AC/DC Load Bus' },
  { key: 'batteryContactor', label: '24V Bank Contactor', detail: 'Battery Isolation' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('monitor');
  const [liveClock, setLiveClock] = useState<string>(() =>
    new Date().toLocaleTimeString([], {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setLiveClock(
        new Date().toLocaleTimeString([], {
          hour12: false,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const {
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
    pollNow,
  } = usePowerMonitor();

  const battSeverity: SystemSeverity =
    telemetry.battVoltage > 0 && telemetry.battVoltage <= thresholds.lowVoltageCutoffV
      ? 'err'
      : telemetry.battVoltage > 0 && telemetry.battVoltage <= thresholds.lowVoltageWarnV
        ? 'warn'
        : 'ok';

  return (
    <div className="min-h-screen flex flex-col bg-[#0b0e14] text-[#f8fafc] pb-[72px] md:pb-0">
      {/* Mobile Phone Curved Top Bar (aligned flush to phone top edge) */}
      <header className="md:hidden sticky top-0 z-30 bg-gradient-to-r from-[#1d6fe8] to-[#2b82f6] rounded-b-[22px] pt-safe shadow-[0_6px_20px_rgba(15,23,42,0.45)]">
        <div className="h-[54px] px-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('device')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-white min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>AI SECU TECH</span>
            <ChevronDown className="w-4 h-4 text-white/80" />
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('device')}
              aria-label="Configure device link"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-white hover:bg-white/15 transition-colors cursor-pointer"
            >
              <Plus className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              aria-label={isPaused ? 'Resume sync' : 'Pause sync'}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-white hover:bg-white/15 transition-colors cursor-pointer"
            >
              {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Desktop Strict 3-Zone Top Bar */}
      <header className="hidden md:block border-b border-[#252e3d] bg-[#11161f]">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('monitor');
            }}
            className="text-lg font-bold tracking-tight text-[#f8fafc] whitespace-nowrap shrink-0"
          >
            AI SECU TECH
          </a>

          {/* Zone 2: Concise single-line nav links */}
          <nav className="flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('monitor')}
              className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'monitor'
                  ? 'border-[#3b82f6] text-[#f8fafc]'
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
                  ? 'border-[#3b82f6] text-[#f8fafc]'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Thresholds
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('device')}
              className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'device'
                  ? 'border-[#3b82f6] text-[#f8fafc]'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Device Link
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-[#3b82f6] text-white hover:bg-[#2563eb] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isPaused ? (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Resume Sync</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause Sync</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Secondary Telemetry State Ribbon (includes quick mobile sub-tabs like reference image) */}
      <div className="border-b border-[#252e3d] bg-[#0b0e14]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums">
          <div className="flex flex-wrap items-center gap-3">
            <span className={`font-semibold ${severityTextClass(telemetry.faultSeverity)}`}>
              {severityGlyph(telemetry.faultSeverity)} {telemetry.faultCode}
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-300">24V Hybrid Telemetry</span>
            <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-400 hidden sm:inline">{liveClock}</span>
          </div>

          <div className="flex items-center gap-3 text-slate-400">
            <span>
              Source:{' '}
              <strong className="text-slate-200">
                {mode === 'firebase' ? 'Firebase RTDB' : '24V Simulator'}
              </strong>
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span>Sync {pollIntervalMs / 1000}s</span>
          </div>
        </div>
      </div>

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-4 sm:py-6">
        {activeTab === 'monitor' && (
          <div className="flex flex-col lg:flex-row gap-6 items-start">
            {/* Primary Left/Center Stage: Power Flow + Summary Cards + Waveform */}
            <div className="flex-1 min-w-0 w-full space-y-5">
              {/* Curved SofarStyle Power Flow Schematic */}
              <PowerFlowDiagram telemetry={telemetry} thresholds={thresholds} />

              {/* Middle Summary Cards: Solar Efficiency & Battery Health + AC Mains */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 1. Solar Efficiency Card */}
                <article className="instrument-panel p-5">
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-[#f59e0b]/12 text-[#f59e0b] flex items-center justify-center shrink-0">
                        <Sun className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-medium text-slate-400">
                        Solar Efficiency
                      </span>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-[#f59e0b]">
                      {telemetry.solarVoltage.toFixed(1)} V
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-2 mb-3">
                    <div className="text-2xl font-mono font-bold tabular-nums text-slate-100">
                      {telemetry.solarPercentage}{' '}
                      <span className="text-sm font-normal text-slate-400">%</span>
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-300">
                      {telemetry.solarKw.toFixed(2)} kW
                    </div>
                  </div>

                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${Math.min(100, Math.max(0, telemetry.solarPercentage))}%`,
                        backgroundColor: '#f59e0b',
                      }}
                    />
                  </div>
                </article>

                {/* 2. 24V Battery Bank Health Card */}
                <article className="instrument-panel p-5">
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-[#10b981]/12 text-[#10b981] flex items-center justify-center shrink-0">
                        <Zap className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-medium text-slate-400">
                        Battery Status
                      </span>
                    </div>
                    <span className={`text-xs font-mono ${severityTextClass(battSeverity)}`}>
                      {telemetry.battVoltage.toFixed(2)} V
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-2 mb-3">
                    <div className="text-2xl font-mono font-bold tabular-nums text-slate-100">
                      {telemetry.battStatus}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-300">
                      Deficit: {telemetry.battDeficit.toFixed(1)}%
                    </div>
                  </div>

                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${Math.min(100, Math.max(0, telemetry.battPct))}%`,
                        backgroundColor:
                          battSeverity === 'err'
                            ? '#ef4444'
                            : battSeverity === 'warn'
                              ? '#f59e0b'
                              : '#a855f7',
                      }}
                    />
                  </div>
                </article>

                {/* 3. AC Mains & Bus Reserve Card */}
                <article className="instrument-panel p-5">
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-[#3b82f6]/12 text-[#3b82f6] flex items-center justify-center shrink-0">
                        <BatteryCharging className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-medium text-slate-400">
                        AC Mains Input
                      </span>
                    </div>
                    <span
                      className={`text-xs font-mono ${
                        telemetry.gridActive ? 'text-[#10b981]' : 'text-slate-400'
                      }`}
                    >
                      {telemetry.acStatus}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-2 mb-3">
                    <div className="text-2xl font-mono font-bold tabular-nums text-slate-100">
                      {telemetry.acInputVoltage.toFixed(1)}{' '}
                      <span className="text-sm font-normal text-slate-400">V</span>
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-300">
                      Load {telemetry.loadKw.toFixed(2)} kW
                    </div>
                  </div>

                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${Math.min(100, (telemetry.acInputVoltage / 250) * 100)}%`,
                        backgroundColor: telemetry.gridActive ? '#10b981' : '#475569',
                      }}
                    />
                  </div>
                </article>
              </div>

              {/* Dual-Axis Telemetry Waveform */}
              <TelemetryChart history={history} />
            </div>

            {/* Right Control, Analytics & Event Column */}
            <aside className="w-full lg:w-[390px] shrink-0 space-y-5">
              {/* SofarStyle Analytics & Parameters Card */}
              <YieldAnalyticsPanel
                telemetry={telemetry}
                mode={mode}
                connectionStatus={connectionStatus}
              />

              {/* Source Mode & Hardware Controls */}
              <section className="instrument-panel p-5">
                <div className="flex items-center justify-between gap-2 mb-3.5">
                  <h2 className="text-sm font-semibold text-slate-100">
                    Telemetry Source
                  </h2>
                  <button
                    type="button"
                    onClick={resetEnergyCounters}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset Yield</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0b0e14] border border-[#252e3d] rounded-lg mb-4">
                  <button
                    type="button"
                    onClick={() => setMode('firebase')}
                    className={`py-2 px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      mode === 'firebase'
                        ? 'bg-[#3b82f6] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Live Firebase
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('simulated')}
                    className={`py-2 px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      mode === 'simulated'
                        ? 'bg-[#1e2633] text-slate-100 border border-[#334155]'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    24V Simulator
                  </button>
                </div>

                {mode === 'firebase' ? (
                  <div className="space-y-3 text-xs">
                    <div className="p-3 rounded-md bg-[#0b0e14] border border-[#252e3d] font-mono break-all text-slate-300 leading-relaxed">
                      {endpointUrl}
                    </div>
                    {connectionStatus === 'error' && connectionError && (
                      <div className="p-3 rounded-md bg-[#ef4444]/10 border border-[#ef4444]/30 text-red-300 space-y-2">
                        <p className="leading-relaxed">
                          Sync offline ({connectionError}). You can retry or test the console in 24V Simulator mode.
                        </p>
                        <button
                          type="button"
                          onClick={() => setMode('simulated')}
                          className="text-xs font-semibold text-white underline cursor-pointer"
                        >
                          Switch to 24V Simulator
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={pollNow}
                      className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-md bg-[#1e2633] border border-[#334155] text-slate-100 font-medium hover:border-slate-400 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Sync Firebase Now</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between text-xs mb-2">
                        <label htmlFor="irradianceSlider" className="text-slate-300 font-medium">
                          PV Solar Irradiance
                        </label>
                        <span className="font-mono tabular-nums text-[#f59e0b] font-semibold">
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
                            className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                              loadPreset === preset.id
                                ? 'bg-[#1e2633] border-[#3b82f6] text-slate-100'
                                : 'bg-[#0b0e14] border-[#252e3d] text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setSimGridOn((v) => !v)}
                        className={`py-2 px-3 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                          simGridOn
                            ? 'bg-[#10b981]/15 border-[#10b981]/40 text-[#10b981]'
                            : 'bg-[#0b0e14] border-[#252e3d] text-slate-400'
                        }`}
                      >
                        Grid: {simGridOn ? 'MAINS ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSimFaultInjected((v) => !v)}
                        className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                          simFaultInjected
                            ? 'bg-[#ef4444]/15 border-[#ef4444]/40 text-[#ef4444]'
                            : 'bg-[#0b0e14] border-[#252e3d] text-slate-300 hover:text-white'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>{simFaultInjected ? 'Clear Fault' : 'Inject Fault'}</span>
                      </button>
                    </div>

                    <div className="pt-2 border-t border-[#252e3d] divide-y divide-[#252e3d]">
                      {RELAY_ITEMS.map((item) => {
                        const isOn = relays[item.key];
                        return (
                          <div
                            key={item.key}
                            className="py-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-slate-200 truncate">
                                {item.label}
                              </div>
                              <div className="text-[11px] text-slate-400">{item.detail}</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleRelay(item.key)}
                              aria-pressed={isOn}
                              className={`px-2.5 py-1 rounded text-xs font-mono font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                isOn
                                  ? 'bg-[#10b981]/15 border-[#10b981]/40 text-[#10b981]'
                                  : 'bg-[#0b0e14] border-[#252e3d] text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {isOn ? 'ON' : 'OFF'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>

              {/* Fault & Sync Event Log */}
              <section className="instrument-panel p-5">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <h2 className="text-sm font-semibold text-slate-100">
                    Protection &amp; Sync Log
                  </h2>
                  <button
                    type="button"
                    onClick={clearEvents}
                    disabled={events.length === 0}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-slate-400 hover:text-slate-200 disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                </div>

                {events.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center font-mono">
                    No recorded events in current session.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-[240px] overflow-y-auto pr-1">
                    {events.slice(0, 8).map((ev) => (
                      <div
                        key={ev.id}
                        className="pb-2.5 border-b border-[#252e3d]/60 last:border-b-0 last:pb-0 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2 font-mono tabular-nums mb-0.5">
                          <span className={`font-semibold ${severityTextClass(ev.severity)}`}>
                            {severityGlyph(ev.severity)} {ev.code}
                          </span>
                          <span className="text-slate-400">{ev.timeLabel}</span>
                        </div>
                        <p className="text-slate-300 leading-relaxed">{ev.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </aside>
          </div>
        )}

        {activeTab === 'thresholds' && (
          <ThresholdsView thresholds={thresholds} onChange={setThresholds} />
        )}

        {activeTab === 'device' && (
          <Esp32SchemaView
            mode={mode}
            setMode={setMode}
            endpointUrl={endpointUrl}
            setEndpointUrl={setEndpointUrl}
            pollIntervalMs={pollIntervalMs}
            setPollIntervalMs={setPollIntervalMs}
            connectionStatus={connectionStatus}
            connectionError={connectionError}
            onPollNow={pollNow}
          />
        )}
      </main>

      {/* Desktop Connection Footer */}
      <footer className="hidden md:block border-t border-[#252e3d] bg-[#11161f] py-3 px-6">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              {isPaused
                ? 'SYNC PAUSED'
                : connectionStatus === 'error'
                  ? 'RTDB OFFLINE'
                  : mode === 'firebase'
                    ? 'FIREBASE RTDB SYNC'
                    : '24V SIMULATOR ACTIVE'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              LAST PACKET:{' '}
              {new Date(telemetry.timestamp).toLocaleTimeString([], {
                hour12: false,
              })}
            </span>
          </div>

          <div>AI SECU TECH · 24V Hybrid Solar Monitor</div>
        </div>
      </footer>

      {/* Mobile Phone Curved Bottom Navigation Bar (aligned flush to phone bottom edge) */}
      <nav
        aria-label="Mobile primary navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-gradient-to-r from-[#1d6fe8] to-[#2b82f6] rounded-t-[24px] pb-safe shadow-[0_-6px_24px_rgba(15,23,42,0.45)]"
      >
        <div className="grid grid-cols-3 h-[62px] items-center">
          <button
            type="button"
            onClick={() => setActiveTab('monitor')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              activeTab === 'monitor' ? 'text-white' : 'text-white/70 hover:text-white'
            }`}
          >
            <Home className={`w-5 h-5 ${activeTab === 'monitor' ? 'stroke-[2.5]' : 'stroke-[1.75]'}`} />
            <span className="text-[11px] font-medium tracking-tight leading-none whitespace-nowrap">
              Monitor
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('device')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              activeTab === 'device' ? 'text-white' : 'text-white/70 hover:text-white'
            }`}
          >
            <Cpu className={`w-5 h-5 ${activeTab === 'device' ? 'stroke-[2.5]' : 'stroke-[1.75]'}`} />
            <span className="text-[11px] font-medium tracking-tight leading-none whitespace-nowrap">
              Devices
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('thresholds')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              activeTab === 'thresholds' ? 'text-white' : 'text-white/70 hover:text-white'
            }`}
          >
            <SlidersHorizontal
              className={`w-5 h-5 ${activeTab === 'thresholds' ? 'stroke-[2.5]' : 'stroke-[1.75]'}`}
            />
            <span className="text-[11px] font-medium tracking-tight leading-none whitespace-nowrap">
              Thresholds
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
