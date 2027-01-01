import { CyclePhase, PHASE_META } from '../types/health';

interface CycleRingProps {
  cycleDay: number;
  avgCycleLength: number;
  avgPeriodLength: number;
  phase: CyclePhase;
  phaseDayLabel: string;
  hasData: boolean;
}

/**
 * Editorial SVG Cycle Ring showing exact 4-phase proportions and today's marker.
 */
export function CycleRing({
  cycleDay,
  avgCycleLength,
  avgPeriodLength,
  phase,
  phaseDayLabel,
  hasData,
}: CycleRingProps) {
  const size = 256;
  const cx = size / 2;
  const cy = size / 2;
  const r = 104;
  const strokeWidth = 14;
  const total = Math.max(21, avgCycleLength || 28);
  const ovDay = Math.max(avgPeriodLength + 2, total - 14);

  const degToXY = (deg: number, radius = r) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return {
      x: cx + radius * Math.cos(rad),
      y: cy + radius * Math.sin(rad),
    };
  };

  const arcPath = (startDay: number, endDay: number) => {
    const startDeg = ((startDay - 1) / total) * 360 + 2;
    const endDeg = (endDay / total) * 360 - 2;
    if (endDeg <= startDeg) return '';
    const s = degToXY(startDeg);
    const e = degToXY(endDeg);
    const largeArc = endDeg - startDeg > 180 ? 1 : 0;
    return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
  };

  const clampedDay = Math.min(total, Math.max(1, cycleDay));
  const markerDeg = ((clampedDay - 0.5) / total) * 360;
  const markerPos = degToXY(markerDeg);
  const meta = PHASE_META[phase];

  return (
    <div className="relative w-full max-w-[264px] mx-auto aspect-square flex items-center justify-center">
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full" role="img" aria-label={`Cycle Day ${cycleDay}, ${meta.label} phase`}>
        {/* Quiet base ring */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="#EFE7DD"
          strokeWidth={strokeWidth}
        />

        {/* 4 Phase Segments */}
        <path
          d={arcPath(1, avgPeriodLength)}
          fill="none"
          stroke={PHASE_META.menstrual.color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          opacity={phase === 'menstrual' ? 1 : 0.42}
        />
        <path
          d={arcPath(avgPeriodLength + 1, Math.max(avgPeriodLength + 1, ovDay - 2))}
          fill="none"
          stroke={PHASE_META.follicular.color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          opacity={phase === 'follicular' ? 1 : 0.42}
        />
        <path
          d={arcPath(Math.max(avgPeriodLength + 2, ovDay - 1), Math.min(total, ovDay + 1))}
          fill="none"
          stroke={PHASE_META.ovulatory.color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          opacity={phase === 'ovulatory' ? 1 : 0.42}
        />
        <path
          d={arcPath(Math.min(total, ovDay + 2), total)}
          fill="none"
          stroke={PHASE_META.luteal.color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          opacity={phase === 'luteal' ? 1 : 0.42}
        />

        {/* Inner delicate rule */}
        <circle
          cx={cx}
          cy={cy}
          r={r - 22}
          fill="none"
          stroke="#E8DFD5"
          strokeWidth={1}
          strokeDasharray="3 4"
        />

        {/* Current Day Pointer */}
        {hasData && (
          <g>
            <circle
              cx={markerPos.x}
              cy={markerPos.y}
              r={10}
              fill="#FFFFFF"
              stroke={meta.color}
              strokeWidth={3.5}
            />
          </g>
        )}
      </svg>

      {/* Center Readout */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-8 pointer-events-none">
        {hasData ? (
          <>
            <span className="text-xs text-[#6B5F56] font-medium mb-1">{meta.label} phase</span>
            <span className="font-display text-5xl leading-none text-[#2B2420] tabular-nums tracking-tight">
              {cycleDay}
            </span>
            <span className="text-xs font-mono-nums text-[#6B5F56] mt-1">
              Day of {avgCycleLength}
            </span>
            <span className="text-xs font-medium mt-2.5 leading-snug" style={{ color: meta.color }}>
              {phaseDayLabel}
            </span>
          </>
        ) : (
          <>
            <span className="text-xs text-[#6B5F56] mb-1">Welcome</span>
            <span className="font-display text-2xl text-[#2B2420] leading-tight">Start your baseline</span>
            <span className="text-xs text-[#6B5F56] mt-2">Add last period date to calibrate</span>
          </>
        )}
      </div>
    </div>
  );
}
