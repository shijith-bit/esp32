import React, { useMemo, useRef, useState } from 'react';
import { TelemetryPoint } from '../types/telemetry';

interface TelemetryChartProps {
  history: TelemetryPoint[];
}

interface ChannelConfig {
  key: 'solarPowerW' | 'loadPowerW' | 'battVoltage';
  label: string;
  unit: string;
  color: string;
}

const CHANNELS: ChannelConfig[] = [
  { key: 'solarPowerW', label: 'Solar Input', unit: 'W', color: '#38bdf8' },
  { key: 'loadPowerW', label: 'Load Draw', unit: 'W', color: '#eab308' },
  { key: 'battVoltage', label: 'Battery Bus', unit: 'V', color: '#22c55e' },
];

export const TelemetryChart: React.FC<TelemetryChartProps> = ({ history }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [visible, setVisible] = useState<Record<string, boolean>>({
    solarPowerW: true,
    loadPowerW: true,
    battVoltage: true,
  });
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 820;
  const height = 240;
  const pad = { top: 18, right: 52, bottom: 28, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const { maxWatt, minVolt, maxVolt, solarPath, loadPath, voltPath, solarArea } = useMemo(() => {
    if (history.length === 0) {
      return {
        maxWatt: 300,
        minVolt: 11.0,
        maxVolt: 14.5,
        solarPath: '',
        loadPath: '',
        voltPath: '',
        solarArea: '',
      };
    }

    const rawMaxW = Math.max(
      120,
      ...history.map((p) => Math.max(p.solarPowerW, p.loadPowerW))
    );
    const maxW = Math.ceil(rawMaxW / 50) * 50;

    const minV = 10.8;
    const maxV = 14.8;

    const xAt = (i: number) =>
      pad.left + (history.length > 1 ? (i / (history.length - 1)) * plotW : plotW / 2);
    const yWatt = (w: number) => pad.top + plotH - (w / maxW) * plotH;
    const yVolt = (v: number) =>
      pad.top + plotH - ((Math.min(maxV, Math.max(minV, v)) - minV) / (maxV - minV)) * plotH;

    const buildLine = (fn: (p: TelemetryPoint) => number) =>
      history
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${fn(p).toFixed(1)}`)
        .join(' ');

    const sLine = buildLine((p) => yWatt(p.solarPowerW));
    const lLine = buildLine((p) => yWatt(p.loadPowerW));
    const vLine = buildLine((p) => yVolt(p.battVoltage));

    const firstX = xAt(0).toFixed(1);
    const lastX = xAt(history.length - 1).toFixed(1);
    const baseY = (pad.top + plotH).toFixed(1);
    const sArea = `${sLine} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;

    return {
      maxWatt: maxW,
      minVolt: minV,
      maxVolt: maxV,
      solarPath: sLine,
      loadPath: lLine,
      voltPath: vLine,
      solarArea: sArea,
    };
  }, [history, plotH, plotW, pad.left, pad.top]);

  const toggleChannel = (key: string) => {
    setVisible((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current || history.length < 2) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clamped = Math.min(pad.left + plotW, Math.max(pad.left, relX));
    const ratio = (clamped - pad.left) / plotW;
    const idx = Math.round(ratio * (history.length - 1));
    setHoverIdx(idx);
  };

  const activePoint = hoverIdx !== null && history[hoverIdx] ? history[hoverIdx] : null;
  const hoverX =
    hoverIdx !== null && history.length > 1
      ? pad.left + (hoverIdx / (history.length - 1)) * plotW
      : null;

  const wattTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <section className="instrument-panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-sm font-semibold tracking-wide text-slate-200">
            Real-Time Power &amp; Bus Voltage Waveform
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Rolling 60-sample window · Hover waveform for exact sample inspection
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CHANNELS.map((ch) => {
            const active = visible[ch.key];
            return (
              <button
                key={ch.key}
                type="button"
                onClick={() => toggleChannel(ch.key)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0f172a] border-[#334155] text-slate-100'
                    : 'bg-transparent border-[#1e293b] text-slate-500 hover:text-slate-300'
                }`}
              >
                <span
                  className="w-2.5 h-0.5 rounded-full"
                  style={{ backgroundColor: active ? ch.color : '#475569' }}
                />
                <span>{ch.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative w-full">
        {activePoint && (
          <div className="mb-2 flex flex-wrap items-center gap-4 px-3 py-1.5 rounded-md bg-[#0b1120] border border-[#24324a] text-xs font-mono tabular-nums">
            <span className="text-slate-400">T = {activePoint.timeLabel}</span>
            {visible.solarPowerW && (
              <span className="text-[#38bdf8]">
                PV: {activePoint.solarPowerW.toFixed(1)} W
              </span>
            )}
            {visible.loadPowerW && (
              <span className="text-[#eab308]">
                LOAD: {activePoint.loadPowerW.toFixed(1)} W
              </span>
            )}
            {visible.battVoltage && (
              <span className="text-[#22c55e]">
                BATT: {activePoint.battVoltage.toFixed(2)} V
              </span>
            )}
          </div>
        )}

        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none cursor-crosshair overflow-visible"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIdx(null)}
          role="img"
          aria-label="Real-time solar power, load power, and battery voltage chart"
        >
          <defs>
            <linearGradient id="solarAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines + Left Watt Axis + Right Volt Axis */}
          {wattTicks.map((t) => {
            const y = pad.top + plotH - t * plotH;
            const wLabel = Math.round(t * maxWatt);
            const vLabel = (minVolt + t * (maxVolt - minVolt)).toFixed(1);
            return (
              <g key={t}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={pad.left + plotW}
                  y2={y}
                  stroke="#24324a"
                  strokeWidth="1"
                  strokeDasharray={t === 0 ? undefined : '3 3'}
                />
                <text
                  x={pad.left - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-400 font-mono text-[10px] tabular-nums"
                >
                  {wLabel}W
                </text>
                <text
                  x={pad.left + plotW + 8}
                  y={y + 3}
                  textAnchor="start"
                  className="fill-[#22c55e]/80 font-mono text-[10px] tabular-nums"
                >
                  {vLabel}V
                </text>
              </g>
            );
          })}

          {/* X-axis timestamp ticks */}
          {history.length > 1 &&
            [0, Math.floor((history.length - 1) / 2), history.length - 1].map((idx) => {
              const x = pad.left + (idx / (history.length - 1)) * plotW;
              return (
                <text
                  key={idx}
                  x={x}
                  y={height - 6}
                  textAnchor={idx === 0 ? 'start' : idx === history.length - 1 ? 'end' : 'middle'}
                  className="fill-slate-500 font-mono text-[10px] tabular-nums"
                >
                  {history[idx]?.timeLabel}
                </text>
              );
            })}

          {/* Solar Area + Line */}
          {visible.solarPowerW && solarPath && (
            <>
              <path d={solarArea} fill="url(#solarAreaGrad)" />
              <path
                d={solarPath}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </>
          )}

          {/* Load Line */}
          {visible.loadPowerW && loadPath && (
            <path
              d={loadPath}
              fill="none"
              stroke="#eab308"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* Battery Voltage Line (dashed secondary axis) */}
          {visible.battVoltage && voltPath && (
            <path
              d={voltPath}
              fill="none"
              stroke="#22c55e"
              strokeWidth="1.75"
              strokeDasharray="5 3"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* Crosshair Line */}
          {hoverX !== null && activePoint && (
            <g>
              <line
                x1={hoverX}
                y1={pad.top}
                x2={hoverX}
                y2={pad.top + plotH}
                stroke="#64748b"
                strokeWidth="1"
              />
              {visible.solarPowerW && (
                <circle
                  cx={hoverX}
                  cy={pad.top + plotH - (activePoint.solarPowerW / maxWatt) * plotH}
                  r="3.5"
                  fill="#38bdf8"
                  stroke="#0b1120"
                  strokeWidth="1.5"
                />
              )}
              {visible.loadPowerW && (
                <circle
                  cx={hoverX}
                  cy={pad.top + plotH - (activePoint.loadPowerW / maxWatt) * plotH}
                  r="3.5"
                  fill="#eab308"
                  stroke="#0b1120"
                  strokeWidth="1.5"
                />
              )}
              {visible.battVoltage && (
                <circle
                  cx={hoverX}
                  cy={
                    pad.top +
                    plotH -
                    ((Math.min(maxVolt, Math.max(minVolt, activePoint.battVoltage)) - minVolt) /
                      (maxVolt - minVolt)) *
                      plotH
                  }
                  r="3.5"
                  fill="#22c55e"
                  stroke="#0b1120"
                  strokeWidth="1.5"
                />
              )}
            </g>
          )}
        </svg>
      </div>
    </section>
  );
};
