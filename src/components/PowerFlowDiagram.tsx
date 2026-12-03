import React, { useState } from 'react';
import { BatteryCharging, Cpu, Home, Sun, UtilityPole } from 'lucide-react';
import { PowerTelemetry, ProtectionThresholds } from '../types/telemetry';

export type FlowNodeId = 'pv' | 'grid' | 'hub' | 'battery' | 'load';

interface PowerFlowDiagramProps {
  telemetry: PowerTelemetry;
  thresholds: ProtectionThresholds;
}

export const PowerFlowDiagram: React.FC<PowerFlowDiagramProps> = ({
  telemetry,
  thresholds,
}) => {
  const [selectedNode, setSelectedNode] = useState<FlowNodeId>('hub');

  const pvActive = telemetry.solarVoltage >= thresholds.pvActiveThresholdV;
  const gridActive = telemetry.gridActive;
  const battActive = telemetry.battActive;
  const loadActive = telemetry.loadActive;

  // SVG paths matching 600x340 coordinate grid
  const pvPath = 'M 105 118 L 105 154 Q 105 170 121 170 L 270 170';
  const gridPath = 'M 495 118 L 495 154 Q 495 170 479 170 L 330 170';
  const battPath = 'M 286 198 L 286 240 Q 286 256 270 256 L 136 256';
  const loadPath = 'M 314 198 L 314 240 Q 314 256 330 256 L 464 256';

  const nodeSummary: Record<FlowNodeId, { title: string; detail: string; accent: string }> = {
    pv: {
      title: 'Solar PV Array',
      detail: `${telemetry.solarKw.toFixed(2)} kW output · ${telemetry.solarVoltage.toFixed(1)} V DC · ${telemetry.solarPercentage}% array yield`,
      accent: 'text-[#f59e0b]',
    },
    grid: {
      title: 'AC Mains Input',
      detail: `${telemetry.acInputVoltage.toFixed(1)} V AC · ${telemetry.acStatus}`,
      accent: 'text-[#10b981]',
    },
    hub: {
      title: '24V Hybrid Inverter Core',
      detail: telemetry.circuitFault
        ? 'Protection trip active · Circuit fault detected'
        : `Bus synchronized · Net balance ${telemetry.netKw >= 0 ? '+' : ''}${telemetry.netKw.toFixed(2)} kW`,
      accent: telemetry.circuitFault ? 'text-[#ef4444]' : 'text-[#3b82f6]',
    },
    battery: {
      title: '24V Battery Bank',
      detail: `${telemetry.battVoltage.toFixed(2)} V · ${telemetry.battPct}% SOC · Deficit ${telemetry.battDeficit.toFixed(1)}% · ${telemetry.battStatus}`,
      accent: 'text-[#a855f7]',
    },
    load: {
      title: 'Active Output Load',
      detail: `${telemetry.loadKw.toFixed(2)} kW demand · ${telemetry.loadCurrentA.toFixed(1)} A · ${telemetry.loadActive ? 'Supplying AC/DC bus' : 'Standby / Isolated'}`,
      accent: 'text-[#3b82f6]',
    },
  };

  const activeInfo = nodeSummary[selectedNode];

  return (
    <section className="instrument-panel p-5 flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            Live Hybrid Power Flow Schematic
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            24V inverter bus topology · Select any node to inspect live channel telemetry
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-slate-400">
          <span>
            PV <strong className="text-[#f59e0b]">{telemetry.solarKw.toFixed(2)} kW</strong>
          </span>
          <span aria-hidden="true">/</span>
          <span>
            BATT <strong className="text-[#a855f7]">{telemetry.battVoltage.toFixed(2)} V</strong>
          </span>
        </div>
      </div>

      {/* Curved Power Flow Canvas */}
      <div className="relative w-full max-w-[680px] mx-auto aspect-[600/340] my-2 select-none">
        <svg
          viewBox="0 0 600 340"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          {/* Base inactive tracks */}
          <path d={pvPath} fill="none" stroke="#252e3d" strokeWidth="2.5" strokeLinecap="round" />
          <path d={gridPath} fill="none" stroke="#252e3d" strokeWidth="2.5" strokeLinecap="round" />
          <path d={battPath} fill="none" stroke="#252e3d" strokeWidth="2.5" strokeLinecap="round" />
          <path d={loadPath} fill="none" stroke="#252e3d" strokeWidth="2.5" strokeLinecap="round" />

          {/* Animated active paths */}
          {pvActive && (
            <path
              d={pvPath}
              fill="none"
              stroke="#f59e0b"
              strokeWidth="2.5"
              strokeLinecap="round"
              className="flow-active-path"
            />
          )}
          {gridActive && (
            <path
              d={gridPath}
              fill="none"
              stroke="#10b981"
              strokeWidth="2.5"
              strokeLinecap="round"
              className="flow-active-path"
            />
          )}
          {battActive && (
            <path
              d={battPath}
              fill="none"
              stroke="#a855f7"
              strokeWidth="2.5"
              strokeLinecap="round"
              className="flow-active-path"
            />
          )}
          {loadActive && (
            <path
              d={loadPath}
              fill="none"
              stroke="#3b82f6"
              strokeWidth="2.5"
              strokeLinecap="round"
              className="flow-active-path"
            />
          )}
        </svg>

        {/* Node 1: PV Solar (Top-Left: x=17.5%, y=24.7%) */}
        <button
          type="button"
          onClick={() => setSelectedNode('pv')}
          className="absolute left-[17.5%] top-[24.7%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer group focus:outline-none"
          aria-label="Inspect PV Solar array node"
        >
          <div className="absolute -top-11 whitespace-nowrap text-center">
            <div className="text-xs sm:text-sm font-mono font-bold tabular-nums text-slate-100">
              {telemetry.solarKw.toFixed(2)} kW
            </div>
            <div className="text-[11px] font-mono tabular-nums text-slate-400">
              PV · {telemetry.solarVoltage.toFixed(1)} V
            </div>
          </div>
          <div
            className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center transition-transform duration-150 group-hover:scale-105 ${
              selectedNode === 'pv' ? 'ring-2 ring-[#f59e0b]/60 ring-offset-2 ring-offset-[#161c26]' : ''
            }`}
            style={{
              background: 'radial-gradient(circle, rgba(245,158,11,0.14) 0%, rgba(18,21,26,0.94) 75%)',
              border: '1.5px solid rgba(245, 158, 11, 0.45)',
              boxShadow: pvActive ? '0 0 24px rgba(245, 158, 11, 0.25)' : 'none',
            }}
          >
            <Sun className="w-6 h-6 text-[#f59e0b]" />
          </div>
        </button>

        {/* Node 2: AC Grid Mains (Top-Right: x=82.5%, y=24.7%) */}
        <button
          type="button"
          onClick={() => setSelectedNode('grid')}
          className="absolute left-[82.5%] top-[24.7%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer group focus:outline-none"
          aria-label="Inspect AC Grid Mains node"
        >
          <div className="absolute -top-11 whitespace-nowrap text-center">
            <div className="text-xs sm:text-sm font-mono font-bold tabular-nums text-slate-100">
              {telemetry.acInputVoltage.toFixed(1)} V
            </div>
            <div
              className={`text-[11px] font-mono tabular-nums ${
                gridActive ? 'text-[#10b981]' : 'text-slate-400'
              }`}
            >
              {telemetry.acStatus}
            </div>
          </div>
          <div
            className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center transition-transform duration-150 group-hover:scale-105 ${
              selectedNode === 'grid' ? 'ring-2 ring-[#10b981]/60 ring-offset-2 ring-offset-[#161c26]' : ''
            }`}
            style={{
              background: 'radial-gradient(circle, rgba(16,185,129,0.14) 0%, rgba(18,21,26,0.94) 75%)',
              border: '1.5px solid rgba(16, 185, 129, 0.45)',
              boxShadow: gridActive ? '0 0 24px rgba(16, 185, 129, 0.25)' : 'none',
            }}
          >
            <UtilityPole className="w-6 h-6 text-[#10b981]" />
          </div>
        </button>

        {/* Node 3: Center Inverter Hub (x=50%, y=50%) */}
        <button
          type="button"
          onClick={() => setSelectedNode('hub')}
          className="absolute left-[50%] top-[50%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer group focus:outline-none"
          aria-label="Inspect Hybrid Inverter Hub"
        >
          <div
            className={`w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-[#1b2230] flex items-center justify-center transition-transform duration-150 group-hover:scale-105 ${
              selectedNode === 'hub' ? 'ring-2 ring-[#3b82f6]/60 ring-offset-2 ring-offset-[#161c26]' : ''
            }`}
            style={{
              border: telemetry.circuitFault ? '2px solid #ef4444' : '2px solid #2d3748',
              boxShadow: telemetry.circuitFault
                ? '0 0 24px rgba(239, 68, 68, 0.35)'
                : '0 0 20px rgba(59, 130, 246, 0.22)',
            }}
          >
            <Cpu
              className={`w-5 h-5 ${telemetry.circuitFault ? 'text-[#ef4444]' : 'text-[#3b82f6]'}`}
            />
          </div>
        </button>

        {/* Node 4: 24V Battery Bank (Bottom-Left: x=17.5%, y=75.3%) */}
        <button
          type="button"
          onClick={() => setSelectedNode('battery')}
          className="absolute left-[17.5%] top-[75.3%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer group focus:outline-none"
          aria-label="Inspect 24V Battery Bank node"
        >
          <div
            className={`w-13 h-13 sm:w-15 sm:h-15 rounded-full flex items-center justify-center transition-transform duration-150 group-hover:scale-105 ${
              selectedNode === 'battery' ? 'ring-2 ring-[#a855f7]/60 ring-offset-2 ring-offset-[#161c26]' : ''
            }`}
            style={{
              background: 'radial-gradient(circle, rgba(168,85,247,0.14) 0%, rgba(18,21,26,0.94) 75%)',
              border: '1.5px solid rgba(168, 85, 247, 0.45)',
              boxShadow: battActive ? '0 0 24px rgba(168, 85, 247, 0.25)' : 'none',
            }}
          >
            <BatteryCharging className="w-6 h-6 text-[#a855f7]" />
          </div>
          <div className="absolute -bottom-7 whitespace-nowrap text-center text-xs font-mono tabular-nums text-slate-400">
            <strong className="text-slate-100">{telemetry.battVoltage.toFixed(2)}V</strong> ({telemetry.battPct}%)
          </div>
        </button>

        {/* Node 5: Active Load (Bottom-Right: x=82.5%, y=75.3%) */}
        <button
          type="button"
          onClick={() => setSelectedNode('load')}
          className="absolute left-[82.5%] top-[75.3%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer group focus:outline-none"
          aria-label="Inspect Active Load node"
        >
          <div
            className={`w-13 h-13 sm:w-15 sm:h-15 rounded-full flex items-center justify-center transition-transform duration-150 group-hover:scale-105 ${
              selectedNode === 'load' ? 'ring-2 ring-[#3b82f6]/60 ring-offset-2 ring-offset-[#161c26]' : ''
            }`}
            style={{
              background: 'radial-gradient(circle, rgba(59,130,246,0.14) 0%, rgba(18,21,26,0.94) 75%)',
              border: '1.5px solid rgba(59, 130, 246, 0.45)',
              boxShadow: loadActive ? '0 0 24px rgba(59, 130, 246, 0.25)' : 'none',
            }}
          >
            <Home className="w-6 h-6 text-[#3b82f6]" />
          </div>
          <div className="absolute -bottom-7 whitespace-nowrap text-center text-xs font-mono tabular-nums text-slate-400">
            <strong className="text-slate-100">{telemetry.loadKw.toFixed(2)} kW</strong> ·{' '}
            {telemetry.circuitFault ? 'Fault Cutoff' : telemetry.loadActive ? 'Active Load' : 'Standby'}
          </div>
        </button>
      </div>

      {/* Selected Node Inspection Bar */}
      <div className="mt-4 pt-3 border-t border-[#252e3d] flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className={`font-semibold ${activeInfo.accent}`}>{activeInfo.title}</span>
        <span className="font-mono tabular-nums text-slate-300">{activeInfo.detail}</span>
      </div>
    </section>
  );
};
