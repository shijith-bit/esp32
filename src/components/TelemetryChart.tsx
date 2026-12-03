import React, { useMemo, useRef, useState } from 'react';
import { TelemetryPoint } from '../types/telemetry';

interface TelemetryChartProps {
  history: TelemetryPoint[];
}

interface ChannelConfig {
  key: 'solarKw' | 'loadKw' | 'battVoltage';
  label: string;
  color: string;
}

const CHANNELS: ChannelConfig[] = [
  { key: 'solarKw', label: 'PV Output (kW)', color: '#f59e0b' },
  { key: 'loadKw', label: 'Load Draw (kW)', color: '#3b82f6' },
  { key: 'battVoltage', label: 'Battery Bus (V)', color: '#a855f7' },
];

export const TelemetryChart: React.FC<TelemetryChartProps> = ({ history }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [visible, setVisible] = useState<Record<string, boolean>>({
    solarKw: true,
    loadKw: true,
    battVoltage: true,
  });
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 820;
  const height = 230;
  const pad = { top: 18, right: 52, bottom: 28, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const { maxKw, minVolt, maxVolt, solarPath, loadPath, voltPath, solarArea } = useMemo(() => {
    if (history.length === 0) {
      return {
        maxKw: 2.5,
        minVolt: 20.0,
        maxVolt: 30.0,
        solarPath: '',
        loadPath: '',
        voltPath: '',
        solarArea: '',
      };
    }

    const rawMaxKw = Math.max(
      1.0,
      ...history.map((p) => Math.max(p.solarKw, p.loadKw))
    );
    const maxK = Math.ceil(rawMaxKw * 2) / 2;

    const minV = 19.0;
    const maxV = 30.0;

    const xAt = (i: number) =>
      pad.left + (history.length > 1 ? (i / (history.length - 1)) * plotW : plotW / 2);
    const yKw = (kw: number) => pad.top + plotH - (kw / maxK) * plotH;
    const yVolt = (v: number) =>
      pad.top + plotH - ((Math.min(maxV, Math.max(minV, v)) - minV) / (maxV - minV)) * plotH;

    const buildLine = (fn: (p: TelemetryPoint) => number) =>
      history
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${fn(p).toFixed(1)}`)
        .join(' ');

    const sLine = buildLine((p) => yKw(p.solarKw));
    const lLine = buildLine((p) => yKw(p.loadKw));
    const vLine = buildLine((p) => yVolt(p.battVoltage));

    const firstX = xAt(0).toFixed(1);
    const lastX = xAt(history.length - 1).toFixed(1);
    const baseY = (pad.top + plotH).toFixed(1);
    const sArea = `${sLine} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;

    return {
      maxKw: maxK,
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

  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <section className="instrument-panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            24V Hybrid Power &amp; Bus Voltage Waveform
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
                    ? 'bg-[#11161f] border-[#334155] text-slate-100'
                    : 'bg-transparent border-[#1e2633] text-slate-500 hover:text-slate-300'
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
          <div className="mb-2 flex flex-wrap items-center gap-4 px-3 py-1.5 rounded-md bg-[#0b0e14] border border-[#252e3d] text-xs font-mono tabular-nums">
            <span className="text-slate-400">T = {activePoint.timeLabel}</span>
            {visible.solarKw && (
              <span className="text-[#f59e0b]">
                PV: {activePoint.solarKw.toFixed(2)} kW
              </span>
            )}
            {visible.loadKw && (
              <span className="text-[#3b82f6]">
                LOAD: {activePoint.loadKw.toFixed(2)} kW
              </span>
            )}
            {visible.battVoltage && (
              <span className="text-[#a855f7]">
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
          aria-label="Real-time solar power, load power, and 24V battery voltage chart"
        >
          <defs>
            <linearGradient id="pvAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {ticks.map((t) => {
            const y = pad.top + plotH - t * plotH;
            const kwLabel = (t * maxKw).toFixed(1);
            const vLabel = (minVolt + t * (maxVolt - minVolt)).toFixed(1);
            return (
              <g key={t}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={pad.left + plotW}
                  y2={y}
                  stroke="#252e3d"
                  strokeWidth="1"
                  strokeDasharray={t === 0 ? undefined : '3 3'}
                />
                <text
                  x={pad.left - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-400 font-mono text-[10px] tabular-nums"
                >
                  {kwLabel}kW
                </text>
                <text
                  x={pad.left + plotW + 8}
                  y={y + 3}
                  textAnchor="start"
                  className="fill-[#a855f7]/80 font-mono text-[10px] tabular-nums"
                >
                  {vLabel}V
                </text>
              </g>
            );
          })}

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

          {visible.solarKw && solarPath && (
            <>
              <path d={solarArea} fill="url(#pvAreaGrad)" />
              <path
                d={solarPath}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </>
          )}

          {visible.loadKw && loadPath && (
            <path
              d={loadPath}
              fill="none"
              stroke="#3b82f6"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {visible.battVoltage && voltPath && (
            <path
              d={voltPath}
              fill="none"
              stroke="#a855f7"
              strokeWidth="1.75"
              strokeDasharray="5 3"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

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
              {visible.solarKw && (
                <circle
                  cx={hoverX}
                  cy={pad.top + plotH - (activePoint.solarKw / maxKw) * plotH}
                  r="3.5"
                  fill="#f59e0b"
                  stroke="#0b0e14"
                  strokeWidth="1.5"
                />
              )}
              {visible.loadKw && (
                <circle
                  cx={hoverX}
                  cy={pad.top + plotH - (activePoint.loadKw / maxKw) * plotH}
                  r="3.5"
                  fill="#3b82f6"
                  stroke="#0b0e14"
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
                  fill="#a855f7"
                  stroke="#0b0e14"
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
