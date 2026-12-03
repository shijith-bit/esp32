import React, { useState } from 'react';
import { Check, Copy, RefreshCw, RotateCcw } from 'lucide-react';
import { DataSourceMode } from '../types/telemetry';
import { DEFAULT_FIREBASE_URL } from '../hooks/usePowerMonitor';

interface Esp32SchemaViewProps {
  mode: DataSourceMode;
  setMode: (mode: DataSourceMode) => void;
  endpointUrl: string;
  setEndpointUrl: (url: string) => void;
  pollIntervalMs: number;
  setPollIntervalMs: (ms: number) => void;
  connectionStatus: 'connected' | 'polling' | 'error';
  connectionError: string | null;
  onPollNow: () => void;
}

const SAMPLE_JSON = `{
  "solar_kw": 1.42,
  "solar_voltage": 39.6,
  "solar_percentage": 71,
  "ac_input_voltage": 231.2,
  "ac_status": "MAINS ON",
  "battery_voltage": 25.48,
  "battery_percentage": 84,
  "battery_status": "NORMAL",
  "battery_deficit": 16.0,
  "circuit_fault": false
}`;

const ARDUINO_SNIPPET = `#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

const char* RTDB_URL = "https://esp32-monitor-825e6-default-rtdb.asia-southeast1.firebasedatabase.app/sensors.json";

void pushTelemetryToFirebase() {
  if (WiFi.status() != WL_CONNECTED) return;

  HTTPClient http;
  http.begin(RTDB_URL);
  http.addHeader("Content-Type", "application/json");

  JsonDocument doc;
  doc["solar_kw"]           = readSolarKw();
  doc["solar_voltage"]      = readSolarVoltage();
  doc["solar_percentage"]   = readSolarEfficiencyPct();
  doc["ac_input_voltage"]   = readAcMainsVoltage();
  doc["ac_status"]          = isMainsPresent() ? "MAINS ON" : "MAINS OFF";
  doc["battery_voltage"]    = read24VBatteryVoltage();
  doc["battery_percentage"] = readBatteryPct();
  doc["battery_status"]     = getBatteryStatus();
  doc["battery_deficit"]    = 100.0 - doc["battery_percentage"].as<float>();
  doc["circuit_fault"]      = detectCircuitFault();

  String payload;
  serializeJson(doc, payload);
  http.PUT(payload);
  http.end();
}`;

export const Esp32SchemaView: React.FC<Esp32SchemaViewProps> = ({
  mode,
  setMode,
  endpointUrl,
  setEndpointUrl,
  pollIntervalMs,
  setPollIntervalMs,
  connectionStatus,
  connectionError,
  onPollNow,
}) => {
  const [copiedTarget, setCopiedTarget] = useState<'json' | 'cpp' | null>(null);

  const handleCopy = async (text: string, target: 'json' | 'cpp') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      window.setTimeout(() => setCopiedTarget(null), 1800);
    } catch {
      // Clipboard API unavailable in restricted frame
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Left: Connection Config & JSON Contract */}
      <div className="space-y-5">
        <section className="instrument-panel p-6">
          <h2 className="text-base font-semibold text-slate-100 mb-1">
            Telemetry Source &amp; Firebase RTDB Link
          </h2>
          <p className="text-xs text-slate-400 mb-5">
            Stream live readings from the AI SECU TECH Firebase Realtime Database or test locally with the 24V Hybrid Simulator.
          </p>

          <div className="grid grid-cols-2 gap-2 p-1 bg-[#0b0e14] border border-[#252e3d] rounded-lg mb-5">
            <button
              type="button"
              onClick={() => setMode('firebase')}
              className={`py-2 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'firebase'
                  ? 'bg-[#3b82f6] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Live Firebase RTDB
            </button>
            <button
              type="button"
              onClick={() => setMode('simulated')}
              className={`py-2 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'simulated'
                  ? 'bg-[#1e2633] text-slate-100 border border-[#334155]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              24V Hybrid Simulator
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="endpointUrl"
                  className="block text-xs font-medium text-slate-300"
                >
                  Firebase RTDB /sensors.json Endpoint
                </label>
                {endpointUrl !== DEFAULT_FIREBASE_URL && (
                  <button
                    type="button"
                    onClick={() => setEndpointUrl(DEFAULT_FIREBASE_URL)}
                    className="inline-flex items-center gap-1 text-xs text-[#3b82f6] hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Restore Default</span>
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  id="endpointUrl"
                  type="url"
                  value={endpointUrl}
                  onChange={(e) => setEndpointUrl(e.target.value)}
                  placeholder={DEFAULT_FIREBASE_URL}
                  className="flex-1 px-3 py-2 rounded-md bg-[#0b0e14] border border-[#252e3d] text-xs font-mono text-slate-100 focus:outline-none focus:border-[#3b82f6]"
                />
                <button
                  type="button"
                  onClick={onPollNow}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#3b82f6] text-white text-xs font-semibold hover:bg-[#2563eb] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Sync Now</span>
                </button>
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-300 mb-1.5">
                Sync Polling Interval
              </span>
              <div className="flex flex-wrap gap-2">
                {[1000, 2000, 5000, 10000].map((ms) => (
                  <button
                    key={ms}
                    type="button"
                    onClick={() => setPollIntervalMs(ms)}
                    className={`px-3 py-1.5 rounded-md text-xs font-mono tabular-nums border transition-colors cursor-pointer whitespace-nowrap ${
                      pollIntervalMs === ms
                        ? 'bg-[#1e2633] border-[#3b82f6] text-[#3b82f6]'
                        : 'bg-[#0b0e14] border-[#252e3d] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {ms / 1000}s
                  </button>
                ))}
              </div>
            </div>

            {mode === 'firebase' && connectionStatus === 'error' && connectionError && (
              <div className="p-3 rounded-md bg-[#ef4444]/10 border border-[#ef4444]/30 text-xs text-red-300 leading-relaxed">
                {connectionError}
              </div>
            )}
          </div>
        </section>

        <section className="instrument-panel p-6">
          <div className="flex items-center justify-between gap-3 mb-3">
            <h3 className="text-sm font-semibold text-slate-100">
              Expected /sensors.json Payload
            </h3>
            <button
              type="button"
              onClick={() => handleCopy(SAMPLE_JSON, 'json')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0b0e14] border border-[#252e3d] text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              {copiedTarget === 'json' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#10b981]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy JSON</span>
                </>
              )}
            </button>
          </div>
          <pre className="p-4 rounded-md bg-[#0b0e14] border border-[#252e3d] text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">
            {SAMPLE_JSON}
          </pre>
        </section>
      </div>

      {/* Right: ESP32 Firmware Reference */}
      <section className="instrument-panel p-6 flex flex-col">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              ESP32 Firebase RTDB Uploader (C++ / Arduino)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Pushes 24V hybrid sensor readings directly to the Firebase Realtime Database node.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(ARDUINO_SNIPPET, 'cpp')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0b0e14] border border-[#252e3d] text-xs text-slate-300 hover:text-white cursor-pointer shrink-0"
          >
            {copiedTarget === 'cpp' ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#10b981]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy C++</span>
              </>
            )}
          </button>
        </div>

        <pre className="flex-1 p-4 rounded-md bg-[#0b0e14] border border-[#252e3d] text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">
          {ARDUINO_SNIPPET}
        </pre>
      </section>
    </div>
  );
};
