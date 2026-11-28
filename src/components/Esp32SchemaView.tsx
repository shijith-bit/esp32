import React, { useState } from 'react';
import { Check, Copy, RefreshCw } from 'lucide-react';
import { DataSourceMode } from '../types/telemetry';

interface Esp32SchemaViewProps {
  mode: DataSourceMode;
  setMode: (mode: DataSourceMode) => void;
  esp32Url: string;
  setEsp32Url: (url: string) => void;
  pollIntervalMs: number;
  setPollIntervalMs: (ms: number) => void;
  connectionStatus: 'connected' | 'polling' | 'error';
  connectionError: string | null;
  onPollNow: () => void;
}

const SAMPLE_JSON = `{
  "battVoltage": 13.18,
  "battCurrent": 6.26,
  "battPct": 84.2,
  "battDeficit": 15.8,
  "battTempC": 28.4,
  "solarVoltage": 18.40,
  "solarCurrent": 10.60,
  "solarPowerW": 195.0,
  "solarDailyWh": 642.5,
  "loadVoltage": 13.15,
  "loadCurrent": 8.55,
  "loadPowerW": 112.4,
  "loadDailyWh": 418.2,
  "wifiRssiDbm": -56,
  "uptimeSec": 14820
}`;

const ARDUINO_SNIPPET = `#include <WiFi.h>
#include <ESPAsyncWebServer.h>
#include <ArduinoJson.h>

AsyncWebServer server(80);

void setupEndpoints() {
  DefaultHeaders::Instance().addHeader("Access-Control-Allow-Origin", "*");

  server.on("/api/status", HTTP_GET, [](AsyncWebServerRequest *request) {
    JsonDocument doc;
    doc["battVoltage"] = readBatteryVoltage();
    doc["battPct"]     = calculateSoc(doc["battVoltage"]);
    doc["battDeficit"] = 100.0 - doc["battPct"].as<float>();
    doc["battTempC"]   = readTempC();
    doc["solarVoltage"] = readSolarVoltage();
    doc["solarPowerW"]  = readSolarWatts();
    doc["loadVoltage"]  = readLoadVoltage();
    doc["loadPowerW"]   = readLoadWatts();
    doc["wifiRssiDbm"]  = WiFi.RSSI();
    doc["uptimeSec"]    = millis() / 1000;

    String payload;
    serializeJson(doc, payload);
    request->send(200, "application/json", payload);
  });

  server.begin();
}`;

export const Esp32SchemaView: React.FC<Esp32SchemaViewProps> = ({
  mode,
  setMode,
  esp32Url,
  setEsp32Url,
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
            Telemetry Source Configuration
          </h2>
          <p className="text-xs text-slate-400 mb-5">
            Switch between the built-in 12V physics simulator or poll a real ESP32 over HTTP JSON.
          </p>

          <div className="grid grid-cols-2 gap-2 p-1 bg-[#0b1120] border border-[#24324a] rounded-lg mb-5">
            <button
              type="button"
              onClick={() => setMode('simulated')}
              className={`py-2 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'simulated'
                  ? 'bg-[#1e293b] text-slate-100 border border-[#334155]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Simulated Stream
            </button>
            <button
              type="button"
              onClick={() => setMode('esp32')}
              className={`py-2 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'esp32'
                  ? 'bg-[#1e293b] text-[#38bdf8] border border-[#38bdf8]/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              ESP32 Live Endpoint
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="esp32Url"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                ESP32 Telemetry Endpoint URL
              </label>
              <div className="flex gap-2">
                <input
                  id="esp32Url"
                  type="url"
                  value={esp32Url}
                  onChange={(e) => setEsp32Url(e.target.value)}
                  placeholder="http://192.168.1.50/api/status"
                  className="flex-1 px-3 py-2 rounded-md bg-[#0b1120] border border-[#24324a] text-sm font-mono text-slate-100 focus:outline-none focus:border-[#38bdf8]"
                />
                <button
                  type="button"
                  onClick={onPollNow}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#38bdf8] text-[#0b1120] text-xs font-semibold hover:bg-[#7dd3fc] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Poll Now</span>
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="pollRate"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Polling Interval
              </label>
              <div className="flex gap-2">
                {[1000, 2000, 5000].map((ms) => (
                  <button
                    key={ms}
                    type="button"
                    onClick={() => setPollIntervalMs(ms)}
                    className={`px-3 py-1.5 rounded-md text-xs font-mono tabular-nums border transition-colors cursor-pointer whitespace-nowrap ${
                      pollIntervalMs === ms
                        ? 'bg-[#1e293b] border-[#38bdf8] text-[#38bdf8]'
                        : 'bg-[#0b1120] border-[#24324a] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {ms / 1000}s
                  </button>
                ))}
              </div>
            </div>

            {mode === 'esp32' && connectionStatus === 'error' && connectionError && (
              <div className="p-3 rounded-md bg-[#ef4444]/10 border border-[#ef4444]/30 text-xs text-red-300 leading-relaxed">
                {connectionError}
              </div>
            )}
          </div>
        </section>

        <section className="instrument-panel p-6">
          <div className="flex items-center justify-between gap-3 mb-3">
            <h3 className="text-sm font-semibold text-slate-100">
              Expected JSON Payload
            </h3>
            <button
              type="button"
              onClick={() => handleCopy(SAMPLE_JSON, 'json')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0b1120] border border-[#24324a] text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              {copiedTarget === 'json' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#22c55e]" />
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
          <pre className="p-4 rounded-md bg-[#0b1120] border border-[#24324a] text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">
            {SAMPLE_JSON}
          </pre>
        </section>
      </div>

      {/* Right: ESP32 Firmware Reference */}
      <section className="instrument-panel p-6 flex flex-col">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              ESP32 Firmware Endpoint Handler (C++ / Arduino)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Includes CORS header so browser telemetry dashboards can poll directly over LAN.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(ARDUINO_SNIPPET, 'cpp')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0b1120] border border-[#24324a] text-xs text-slate-300 hover:text-white cursor-pointer shrink-0"
          >
            {copiedTarget === 'cpp' ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#22c55e]" />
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

        <pre className="flex-1 p-4 rounded-md bg-[#0b1120] border border-[#24324a] text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">
          {ARDUINO_SNIPPET}
        </pre>
      </section>
    </div>
  );
};
