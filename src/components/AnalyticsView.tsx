import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  buildBbtSeries,
  buildCycleDayCurves,
  buildLifestyleInsights,
  buildRemedyStats,
  buildSmartDiscoveries,
  buildSymptomPhaseMatrix,
  buildTriggerStats,
  computeBbtAnalysis,
  computeCycleFingerprint,
  computeCycles,
  CycleSnapshot,
} from '../lib/analytics';
import { CyclePhase, CycleRecord, DailyLog, PHASE_META, UserProfile } from '../types/health';

interface AnalyticsViewProps {
  profile: UserProfile;
  cycles: CycleRecord[];
  dailyLogs: Record<string, DailyLog>;
  snapshot: CycleSnapshot;
  onLogNow: () => void;
}

type RangeKey = '3' | '6' | 'all';
type MatrixFilter = 'all' | 'symptom' | 'mood' | 'craving' | 'digestion';

export function AnalyticsView({
  profile,
  cycles,
  dailyLogs,
  snapshot,
  onLogNow,
}: AnalyticsViewProps) {
  const [range, setRange] = useState<RangeKey>('6');
  const [matrixFilter, setMatrixFilter] = useState<MatrixFilter>('all');

  const allComputed = useMemo(
    () => computeCycles(cycles, profile.typicalPeriodLength || 5),
    [cycles, profile.typicalPeriodLength],
  );

  const filteredCycles = useMemo(() => {
    if (range === 'all') return allComputed;
    return allComputed.slice(-Number(range));
  }, [allComputed, range]);

  const filteredLogs = useMemo(() => {
    const arr = Object.values(dailyLogs).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    if (range === 'all') return arr;
    const cutoffCount = Number(range) * 32;
    return arr.slice(-cutoffCount);
  }, [dailyLogs, range]);

  const cycleChartData = useMemo(
    () =>
      filteredCycles.map((c) => ({
        name: format(parseISO(c.startDate), 'MMM d'),
        cycleLength: c.cycleLength ?? snapshot.avgCycleLength,
        periodLength: c.computedPeriodLength,
        isCurrent: c.cycleLength === undefined,
      })),
    [filteredCycles, snapshot.avgCycleLength],
  );

  const bbtData = useMemo(
    () =>
      buildBbtSeries(
        filteredLogs,
        profile.preferredTempUnit,
        allComputed,
        snapshot.avgCycleLength,
        snapshot.avgPeriodLength,
        profile.lastPeriodStartDate,
      ),
    [filteredLogs, profile.preferredTempUnit, allComputed, snapshot, profile.lastPeriodStartDate],
  );

  const dayCurves = useMemo(
    () =>
      buildCycleDayCurves(
        filteredLogs,
        allComputed,
        snapshot.avgCycleLength,
        snapshot.avgPeriodLength,
        profile.lastPeriodStartDate,
      ),
    [filteredLogs, allComputed, snapshot, profile.lastPeriodStartDate],
  );

  const { rows: matrixRows, phaseDayTotals } = useMemo(
    () =>
      buildSymptomPhaseMatrix(
        filteredLogs,
        allComputed,
        snapshot.avgCycleLength,
        snapshot.avgPeriodLength,
        profile.lastPeriodStartDate,
      ),
    [filteredLogs, allComputed, snapshot, profile.lastPeriodStartDate],
  );

  const visibleMatrixRows = useMemo(
    () =>
      matrixRows
        .filter((r) => matrixFilter === 'all' || r.category === matrixFilter)
        .slice(0, 14),
    [matrixRows, matrixFilter],
  );

  const lifestyleInsights = useMemo(
    () => buildLifestyleInsights(filteredLogs, profile.dailyWaterGoalMl || 2200),
    [filteredLogs, profile.dailyWaterGoalMl],
  );

  const remedyStats = useMemo(() => buildRemedyStats(filteredCycles), [filteredCycles]);
  const triggerStats = useMemo(() => buildTriggerStats(filteredCycles), [filteredCycles]);

  const bbtAnalysis = useMemo(
    () => computeBbtAnalysis(bbtData, allComputed, profile.preferredTempUnit),
    [bbtData, allComputed, profile.preferredTempUnit],
  );

  const smartDiscoveries = useMemo(
    () =>
      buildSmartDiscoveries(
        filteredCycles,
        filteredLogs,
        snapshot,
        profile.dailyWaterGoalMl || 2200,
      ),
    [filteredCycles, filteredLogs, snapshot, profile.dailyWaterGoalMl],
  );

  const fingerprint = useMemo(
    () => computeCycleFingerprint(cycles, dailyLogs, snapshot),
    [cycles, dailyLogs, snapshot],
  );

  const avgPain = filteredLogs.length
    ? (filteredLogs.reduce((s, l) => s + l.painLevel, 0) / filteredLogs.length).toFixed(1)
    : '—';
  const sleepLogged = filteredLogs.filter((l) => typeof l.sleepHours === 'number' && l.sleepHours > 0);
  const avgSleep = sleepLogged.length
    ? (sleepLogged.reduce((s, l) => s + l.sleepHours!, 0) / sleepLogged.length).toFixed(1)
    : '—';

  const phases: CyclePhase[] = ['menstrual', 'follicular', 'ovulatory', 'luteal'];

  if (filteredLogs.length === 0 && allComputed.length === 0) {
    return (
      <div className="bg-white border border-[#E8DFD5] rounded-2xl p-10 text-center max-w-2xl mx-auto animate-fade-in">
        <h1 className="font-display text-3xl text-[#2B2420] mb-3">Analytics will appear as you log</h1>
        <p className="text-sm text-[#6B5F56] leading-relaxed mb-6">
          Once you record a monthly check-up or a few days of flow, pain, sleep, stress, or past period dates, Thuli computes cycle regularity, symptom heatmaps, BBT curves, remedy rankings, and lifestyle correlations automatically.
        </p>
        <button
          type="button"
          onClick={onLogNow}
          className="px-5 py-2.5 rounded-xl bg-[#B85D6E] text-white text-sm font-medium hover:bg-[#964555]"
        >
          Log first entry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header + Segmented Timeframe Filter */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#6B5F56]">Trends, correlations &amp; phase patterns</p>
          <h1 className="font-display text-3xl sm:text-4xl text-[#2B2420] mt-1">
            Cycle analytics
          </h1>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#F3ECE3] rounded-lg self-start sm:self-auto">
          {[
            { id: '3', label: '3 Cycles' },
            { id: '6', label: '6 Cycles' },
            { id: 'all', label: 'All Time' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id as RangeKey)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors min-h-[36px] ${
                range === opt.id
                  ? 'bg-white text-[#2B2420] shadow-xs'
                  : 'text-[#6B5F56] hover:text-[#2B2420]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 bg-white border border-[#E8DFD5] rounded-2xl p-5 sm:p-6">
        <div>
          <p className="text-xs text-[#6B5F56]">Avg cycle</p>
          <p className="font-mono-nums text-2xl font-medium text-[#2B2420] mt-1">{snapshot.avgCycleLength}d</p>
          <p className="text-[11px] text-[#6B5F56] mt-0.5">Ref: 21–35d</p>
        </div>
        <div>
          <p className="text-xs text-[#6B5F56]">Variation</p>
          <p className="font-mono-nums text-2xl font-medium text-[#2B2420] mt-1">
            ±{snapshot.stdDevCycleLength}d
          </p>
          <p className="text-[11px] text-[#4E6E5B] mt-0.5">{snapshot.regularityLabel}</p>
        </div>
        <div>
          <p className="text-xs text-[#6B5F56]">Avg period</p>
          <p className="font-mono-nums text-2xl font-medium text-[#2B2420] mt-1">{snapshot.avgPeriodLength}d</p>
          <p className="text-[11px] text-[#6B5F56] mt-0.5">Ref: 2–7d</p>
        </div>
        <div>
          <p className="text-xs text-[#6B5F56]">Logged days</p>
          <p className="font-mono-nums text-2xl font-medium text-[#2B2420] mt-1">{filteredLogs.length}</p>
          <p className="text-[11px] text-[#6B5F56] mt-0.5">In view</p>
        </div>
        <div>
          <p className="text-xs text-[#6B5F56]">Avg pain</p>
          <p className="font-mono-nums text-2xl font-medium text-[#B85D6E] mt-1">{avgPain}</p>
          <p className="text-[11px] text-[#6B5F56] mt-0.5">Out of 10</p>
        </div>
        <div>
          <p className="text-xs text-[#6B5F56]">Avg sleep</p>
          <p className="font-mono-nums text-2xl font-medium text-[#4E6E5B] mt-1">
            {avgSleep === '—' ? '—' : `${avgSleep}h`}
          </p>
          <p className="text-[11px] text-[#6B5F56] mt-0.5">n={sleepLogged.length}</p>
        </div>
      </section>

      {/* Personal Pattern Discoveries */}
      {smartDiscoveries.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {smartDiscoveries.map((d) => {
            const box =
              d.tone === 'sage'
                ? 'bg-[#EAF1EC]/70 border-[#C9D9CF] text-[#2F4A3A]'
                : d.tone === 'plum'
                ? 'bg-[#F2ECF1]/70 border-[#D9CBD8] text-[#553C53]'
                : 'bg-[#F9EBEF]/70 border-[#E9CFD6] text-[#964555]';
            return (
              <div key={d.id} className={`rounded-2xl border p-4 space-y-1 ${box}`}>
                <p className="text-xs font-semibold">{d.headline}</p>
                <p className="text-xs text-[#2B2420]/85 leading-relaxed">{d.detail}</p>
              </div>
            );
          })}
        </section>
      )}

      {/* Personal Pre-Period Early-Warning Fingerprint */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl text-[#2B2420]">Personal pre-period fingerprint</h2>
            <p className="text-xs text-[#6B5F56] mt-0.5">
              Instead of relying on generic calendar math, Thuli learns the specific symptoms, mood shifts, cravings, short sleep, or BBT dips that appear 1–4 days before your period.
            </p>
          </div>
          <span className="text-xs font-mono-nums text-[#6E506B] shrink-0">
            {fingerprint.cyclesAnalyzed} {fingerprint.cyclesAnalyzed === 1 ? 'cycle' : 'cycles'} analyzed
          </span>
        </div>

        {fingerprint.activeSignalMessage && (
          <p className="text-xs sm:text-sm text-[#6B2F3B] bg-[#F9EBEF] border border-[#E9CFD6] rounded-xl px-4 py-3 leading-relaxed">
            {fingerprint.activeSignalMessage}
          </p>
        )}

        {fingerprint.cues.length === 0 ? (
          <p className="text-xs text-[#6B5F56] py-4 leading-relaxed">
            Log symptoms, moods, sleep, or waking BBT in the 1–4 days leading up to your period across 1–2 cycles to unlock your unique early-warning cues here.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {fingerprint.cues.map((cue) => (
              <div
                key={cue.key}
                className={`p-3.5 rounded-xl border ${
                  cue.matchedNow
                    ? 'bg-[#F9EBEF]/75 border-[#B85D6E]/55'
                    : 'bg-[#FAF6F1]/75 border-[#EFE7DD]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#2B2420]">{cue.label}</p>
                  {cue.matchedNow && (
                    <span className="text-[10px] font-semibold text-[#964555]">Active now</span>
                  )}
                </div>
                <p className="text-[11px] font-mono-nums text-[#6B5F56] mt-1">
                  Seen in {cue.cycleHits}/{cue.cyclesAnalyzed} cycles · ~{cue.medianLeadDays}d before Day 1
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Row 1: Cycle Length Trend + BBT Curve */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E8DFD5] rounded-2xl p-6">
          <div className="mb-4">
            <h2 className="font-display text-xl text-[#2B2420]">Cycle &amp; period length trend</h2>
            <p className="text-xs text-[#6B5F56] mt-0.5">
              Shaded band shows typical 21–35 day clinical cycle reference range.
            </p>
          </div>
          {cycleChartData.length === 0 ? (
            <p className="text-xs text-[#6B5F56] py-16 text-center">Add past cycle dates to display this chart.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cycleChartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE7DD" vertical={false} />
                  <ReferenceArea y1={21} y2={35} fill="#EAF1EC" fillOpacity={0.55} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6B5F56' }} axisLine={{ stroke: '#E8DFD5' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#6B5F56' }} axisLine={false} tickLine={false} domain={[0, 'dataMax + 6']} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E8DFD5',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="cycleLength" name="Cycle length (d)" fill="#4E6E5B" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="periodLength" name="Period bleed (d)" fill="#B85D6E" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E8DFD5] rounded-2xl p-6">
          <div className="mb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-xl text-[#2B2420]">
                BBT temperature curve (°{profile.preferredTempUnit})
              </h2>
              <p className="text-xs text-[#6B5F56] mt-0.5">
                3-over-6 thermal shift coverline confirms post-ovulatory progesterone rise.
              </p>
            </div>
            {bbtAnalysis.coverlineDisplay !== null && (
              <div className="text-left sm:text-right font-mono-nums text-[11px] text-[#6E506B] bg-[#F2ECF1] px-2.5 py-1.5 rounded-lg">
                <p>Coverline {bbtAnalysis.coverlineDisplay}°{profile.preferredTempUnit}</p>
                {bbtAnalysis.confirmedOvulationDate && (
                  <p className="text-[#2B2420]">
                    Shift: {format(parseISO(bbtAnalysis.confirmedOvulationDate), 'MMM d')}
                    {bbtAnalysis.confirmedShiftCycleDay ? ` (D${bbtAnalysis.confirmedShiftCycleDay})` : ''}
                    {bbtAnalysis.lutealLengthDays !== null ? ` · Luteal ${bbtAnalysis.lutealLengthDays}d` : ''}
                  </p>
                )}
              </div>
            )}
          </div>
          {bbtData.length < 3 ? (
            <p className="text-xs text-[#6B5F56] py-16 text-center">
              Log morning BBT on at least 3 days in the Fertility tab to see your temperature curve and coverline.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={bbtData} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE7DD" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6B5F56' }} axisLine={{ stroke: '#E8DFD5' }} tickLine={false} minTickGap={18} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#6B5F56' }}
                    axisLine={false}
                    tickLine={false}
                    domain={['dataMin - 0.15', 'dataMax + 0.15']}
                    tickFormatter={(v) => Number(v).toFixed(1)}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E8DFD5',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                    formatter={(val) => [`${val}°${profile.preferredTempUnit}`, 'BBT']}
                  />
                  {bbtAnalysis.coverlineDisplay !== null && (
                    <ReferenceLine
                      y={bbtAnalysis.coverlineDisplay}
                      stroke="#B85D6E"
                      strokeDasharray="5 4"
                      label={{
                        value: `Coverline ${bbtAnalysis.coverlineDisplay}°`,
                        position: 'insideTopRight',
                        fill: '#964555',
                        fontSize: 10,
                      }}
                    />
                  )}
                  <Line
                    type="monotone"
                    dataKey="displayTemp"
                    name={`BBT (°${profile.preferredTempUnit})`}
                    stroke="#6E506B"
                    strokeWidth={2}
                    dot={(props) => {
                      const { cx, cy, payload, index } = props;
                      if (typeof cx !== 'number' || typeof cy !== 'number') return <g key={index} />;
                      if (payload?.isPeak) {
                        return (
                          <g key={index}>
                            <circle cx={cx} cy={cy} r={5.5} fill="#B85D6E" stroke="#FFFFFF" strokeWidth={1.5} />
                          </g>
                        );
                      }
                      return <circle key={index} cx={cx} cy={cy} r={2.5} fill="#6E506B" />;
                    }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          {bbtAnalysis.shortLutealWarning && (
            <p className="text-xs text-[#964555] bg-[#F9EBEF] border border-[#E9CFD6] rounded-lg px-3 py-2 mt-3">
              Observed luteal phase ({bbtAnalysis.lutealLengthDays} days) was shorter than 10 days — worth mentioning on your doctor report if recurring.
            </p>
          )}
        </div>
      </section>

      {/* Pain, Energy & Stress by Cycle Day */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6">
        <div className="mb-4">
          <h2 className="font-display text-xl text-[#2B2420]">Average pain, energy &amp; stress across cycle day</h2>
          <p className="text-xs text-[#6B5F56] mt-0.5">
            Maps your typical Day 1 through Day {dayCurves.length} rhythm to spotlight recurring cramps or PMS dips.
          </p>
        </div>
        {filteredLogs.length < 4 ? (
          <p className="text-xs text-[#6B5F56] py-14 text-center">
            Log at least 4 days to populate your cycle-day curve.
          </p>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dayCurves} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE7DD" vertical={false} />
                <XAxis dataKey="day" tickFormatter={(d) => `D${d}`} tick={{ fontSize: 11, fill: '#6B5F56' }} axisLine={{ stroke: '#E8DFD5' }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#6B5F56' }} axisLine={false} tickLine={false} domain={[0, 10]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E8DFD5',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                  labelFormatter={(d) => `Cycle Day ${d}`}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line type="monotone" dataKey="pain" name="Pain (0–10)" stroke="#B85D6E" strokeWidth={2.2} connectNulls dot={false} />
                <Line type="monotone" dataKey="energy" name="Energy (1–5)" stroke="#4E6E5B" strokeWidth={2.2} connectNulls dot={false} />
                <Line type="monotone" dataKey="stress" name="Stress (1–5)" stroke="#A8743E" strokeWidth={1.8} strokeDasharray="4 4" connectNulls dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Symptom-to-Phase Correlation Heatmap Matrix */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EFE7DD]">
          <div>
            <h2 className="font-display text-xl text-[#2B2420]">Symptom-to-phase correlation matrix</h2>
            <p className="text-xs text-[#6B5F56] mt-0.5">
              Percentage of logged days in each phase where the pattern appeared.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-[#F3ECE3] rounded-lg overflow-x-auto no-scrollbar self-start">
            {[
              { id: 'all', label: 'All' },
              { id: 'symptom', label: 'Symptoms' },
              { id: 'mood', label: 'Mood' },
              { id: 'craving', label: 'Cravings' },
              { id: 'digestion', label: 'Digestion' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setMatrixFilter(f.id as MatrixFilter)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                  matrixFilter === f.id ? 'bg-white text-[#2B2420] shadow-xs' : 'text-[#6B5F56]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {visibleMatrixRows.length === 0 ? (
          <p className="text-xs text-[#6B5F56] py-10 text-center">
            No matching entries logged yet for this category.
          </p>
        ) : (
          <div className="overflow-x-auto mt-3">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-[#6B5F56] border-b border-[#EFE7DD]">
                  <th className="text-left font-medium py-2.5 pr-4">Logged item</th>
                  {phases.map((p) => (
                    <th key={p} className="text-center font-medium py-2.5 px-2 whitespace-nowrap">
                      {PHASE_META[p].label}
                      <span className="block text-[10px] font-mono-nums font-normal">n={phaseDayTotals[p]}</span>
                    </th>
                  ))}
                  <th className="text-right font-medium py-2.5 pl-3">Peak</th>
                </tr>
              </thead>
              <tbody>
                {visibleMatrixRows.map((row) => (
                  <tr key={`${row.category}-${row.item}`} className="border-b border-[#F3ECE3] last:border-b-0">
                    <td className="py-2.5 pr-4 text-[#2B2420] whitespace-nowrap">
                      {row.item}
                      <span className="text-[11px] text-[#6B5F56] ml-2 capitalize">{row.category}</span>
                    </td>
                    {phases.map((p) => {
                      const pct = row.pct[p];
                      const alpha = pct === 0 ? 0 : Math.min(0.92, 0.14 + (pct / 100) * 0.78);
                      const base =
                        p === 'menstrual'
                          ? `rgba(184, 93, 110, ${alpha})`
                          : p === 'follicular'
                          ? `rgba(78, 110, 91, ${alpha})`
                          : p === 'ovulatory'
                          ? `rgba(110, 80, 107, ${alpha})`
                          : `rgba(168, 116, 62, ${alpha})`;
                      return (
                        <td key={p} className="py-2 px-1.5 text-center">
                          <span
                            className={`inline-flex items-center justify-center w-full min-w-[54px] py-1.5 rounded-md font-mono-nums text-xs ${
                              pct >= 55 ? 'text-white font-medium' : 'text-[#2B2420]'
                            }`}
                            style={{ backgroundColor: pct === 0 ? '#FAF6F1' : base }}
                          >
                            {pct}%
                          </span>
                        </td>
                      );
                    })}
                    <td className="py-2.5 pl-3 text-right text-xs font-medium whitespace-nowrap" style={{ color: PHASE_META[row.peakPhase].color }}>
                      {PHASE_META[row.peakPhase].shortLabel}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Lifestyle Impact Correlations */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-2xl text-[#2B2420]">Lifestyle impact correlations</h2>
          <p className="text-xs text-[#6B5F56] mt-0.5">
            Transparent group comparisons computed directly from your logged days (correlation does not imply causation).
          </p>
        </div>

        {lifestyleInsights.length === 0 ? (
          <div className="bg-white border border-[#E8DFD5] rounded-2xl p-6 text-sm text-[#6B5F56]">
            Log sleep, stress, water intake, and movement across at least 6 varied days to unlock statistical lifestyle comparisons.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {lifestyleInsights.map((ins) => {
              const maxBar = Math.max(ins.lowAvg, ins.highAvg, 1);
              return (
                <div key={ins.id} className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-display text-lg text-[#2B2420] leading-snug">{ins.title}</h3>
                    <span className="font-mono-nums text-xs text-[#6B5F56] shrink-0">
                      r = {ins.correlation > 0 ? `+${ins.correlation}` : ins.correlation}
                    </span>
                  </div>

                  <p className="text-sm text-[#6B5F56] leading-relaxed">{ins.interpretation}</p>

                  <div className="space-y-3 pt-2">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[#2B2420] font-medium">
                          {ins.lowLabel} <span className="text-[#6B5F56] font-mono-nums">(n={ins.lowN})</span>
                        </span>
                        <span className="font-mono-nums font-medium text-[#2B2420]">
                          {ins.lowAvg}
                          {ins.unit}
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-[#F3ECE3] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#B85D6E]"
                          style={{ width: `${Math.max(6, (ins.lowAvg / maxBar) * 100)}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[#2B2420] font-medium">
                          {ins.highLabel} <span className="text-[#6B5F56] font-mono-nums">(n={ins.highN})</span>
                        </span>
                        <span className="font-mono-nums font-medium text-[#2B2420]">
                          {ins.highAvg}
                          {ins.unit}
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-[#F3ECE3] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#4E6E5B]"
                          style={{ width: `${Math.max(6, (ins.highAvg / maxBar) * 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* What Actually Helped + Cycle Shift Triggers */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-xl text-[#2B2420]">What actually helped your pain</h2>
            <p className="text-xs text-[#6B5F56] mt-0.5">
              Ranked by your average 1–5 relief rating from monthly check-ups.
            </p>
          </div>
          {remedyStats.length === 0 ? (
            <p className="text-xs text-[#6B5F56] py-8 text-center">
              Log pain relief remedies in your next Monthly Check-Up to see what works best for you.
            </p>
          ) : (
            <div className="space-y-3">
              {remedyStats.slice(0, 6).map((rem) => (
                <div key={rem.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#2B2420]">
                      {rem.name} <span className="text-[#6B5F56] font-mono-nums font-normal">(n={rem.count})</span>
                    </span>
                    <span className="font-mono-nums font-medium text-[#4E6E5B]">
                      {rem.avgEffectiveness > 0 ? `${rem.avgEffectiveness}/5` : 'Used'}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#F3ECE3] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#4E6E5B]"
                      style={{ width: `${Math.max(10, (rem.avgEffectiveness / 5) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-xl text-[#2B2420]">Cycle shift triggers</h2>
            <p className="text-xs text-[#6B5F56] mt-0.5">
              Context factors tagged during cycles that ran early, late, or extra painful.
            </p>
          </div>
          {triggerStats.length === 0 ? (
            <p className="text-xs text-[#6B5F56] py-8 text-center">
              Tag travel, illness, poor sleep, or stress weeks during Monthly Check-Ups to spot explanations here.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#EFE7DD] text-[#6B5F56]">
                    <th className="text-left font-medium py-2 pr-3">Trigger</th>
                    <th className="text-right font-medium py-2 px-2">Cycles</th>
                    <th className="text-right font-medium py-2 px-2">Avg length</th>
                    <th className="text-right font-medium py-2 pl-2">Avg pain</th>
                  </tr>
                </thead>
                <tbody>
                  {triggerStats.map((t) => (
                    <tr key={t.name} className="border-b border-[#F3ECE3] last:border-b-0">
                      <td className="py-2 pr-3 text-[#2B2420] font-medium">{t.name}</td>
                      <td className="py-2 px-2 text-right font-mono-nums text-[#6B5F56]">{t.count}</td>
                      <td className="py-2 px-2 text-right font-mono-nums text-[#2B2420]">
                        {t.avgCycleLength ? `${t.avgCycleLength}d` : '—'}
                      </td>
                      <td className="py-2 pl-2 text-right font-mono-nums text-[#B85D6E]">{t.avgPeakPain}/10</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
