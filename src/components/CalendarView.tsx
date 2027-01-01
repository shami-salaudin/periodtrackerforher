import { useMemo, useState } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { CalendarPlus, ChevronLeft, ChevronRight, Download, Plus } from 'lucide-react';
import { computeCycles, CycleSnapshot, getPhaseAndDayForDate } from '../lib/analytics';
import { downloadCyclesCsv, downloadForecastIcs } from '../lib/exports';
import { CycleRecord, DailyLog, UserProfile } from '../types/health';

interface CalendarViewProps {
  profile: UserProfile;
  cycles: CycleRecord[];
  dailyLogs: Record<string, DailyLog>;
  snapshot: CycleSnapshot;
  onOpenDayLog: (dateKey: string) => void;
  onAddCycle: () => void;
  onEditCycle: (cycle: CycleRecord) => void;
}

export function CalendarView({
  profile,
  cycles,
  dailyLogs,
  snapshot,
  onOpenDayLog,
  onAddCycle,
  onEditCycle,
}: CalendarViewProps) {
  const [monthAnchor, setMonthAnchor] = useState<Date>(() => startOfMonth(new Date()));
  const computedCycles = useMemo(
    () => computeCycles(cycles, profile.typicalPeriodLength || 5),
    [cycles, profile.typicalPeriodLength],
  );

  const monthStart = startOfMonth(monthAnchor);
  const monthEnd = endOfMonth(monthAnchor);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });
  const todayKey = snapshot.todayKey;

  const sortedHistory = [...computedCycles].reverse();

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#6B5F56]">Cycle calendar &amp; history</p>
          <h1 className="font-display text-3xl sm:text-4xl text-[#2B2420] mt-1">
            {format(monthAnchor, 'MMMM yyyy')}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center border border-[#E8DFD5] rounded-lg bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setMonthAnchor((d) => subMonths(d, 1))}
              aria-label="Previous month"
              className="w-10 h-10 flex items-center justify-center hover:bg-[#F3ECE3] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMonthAnchor(startOfMonth(new Date()))}
              className="px-3 h-10 text-xs font-medium hover:bg-[#F3ECE3] border-x border-[#E8DFD5] whitespace-nowrap"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setMonthAnchor((d) => addMonths(d, 1))}
              aria-label="Next month"
              className="w-10 h-10 flex items-center justify-center hover:bg-[#F3ECE3] transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {snapshot.futureCycles.length > 0 && (
            <button
              type="button"
              onClick={() => downloadForecastIcs(snapshot, profile.displayName)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#DCD2C7] text-[#2B2420] text-xs font-medium hover:bg-[#F3ECE3] min-h-[40px] whitespace-nowrap"
            >
              <CalendarPlus className="w-3.5 h-3.5 text-[#4E6E5B]" />
              Phone alerts (.ics)
            </button>
          )}

          <button
            type="button"
            onClick={() => downloadCyclesCsv(cycles, profile.typicalPeriodLength)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#DCD2C7] text-[#2B2420] text-xs font-medium hover:bg-[#F3ECE3] min-h-[40px] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>

          <button
            type="button"
            onClick={onAddCycle}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#B85D6E] text-white text-sm font-medium hover:bg-[#964555] transition-colors min-h-[40px] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add cycle
          </button>
        </div>
      </div>

      {/* Interactive Month Grid */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-4 sm:p-6">
        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pb-4 mb-3 border-b border-[#EFE7DD] text-xs text-[#6B5F56]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#E7B6C0] border border-[#B85D6E]" />
            Logged period
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#F9EBEF] border border-dashed border-[#B85D6E]" />
            Predicted period
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#EAF1EC] border border-[#4E6E5B]" />
            Fertile window
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="font-semibold text-[#6E506B]">O</span>
            Est. ovulation / LH+
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="font-semibold text-[#964555]">P</span>
            Pain ≥ 5
          </span>
        </div>

        {/* Weekday labels */}
        <div className="grid grid-cols-7 mb-1">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <div key={day} className="text-center text-xs font-medium text-[#6B5F56] py-2">
              {day}
            </div>
          ))}
        </div>

        {/* Day cells */}
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {days.map((day) => {
            const key = format(day, 'yyyy-MM-dd');
            const inMonth = isSameMonth(day, monthAnchor);
            const log = dailyLogs[key];
            const info = getPhaseAndDayForDate(
              key,
              computedCycles,
              snapshot.avgCycleLength,
              snapshot.avgPeriodLength,
              profile.lastPeriodStartDate,
            );
            const isPeriodLogged = log && log.flow !== 'none';
            const isPredPeriod = !isPeriodLogged && info?.isPredictedPeriod && key >= todayKey;
            const isFertile = Boolean(profile.ovulationTrackingEnabled && info?.isFertile && !isPeriodLogged && !isPredPeriod);
            const isOv = Boolean(profile.ovulationTrackingEnabled && (info?.isOvulation || log?.lhTest === 'peak'));
            const isToday = key === todayKey;

            let cellStyle = 'bg-[#FAF6F1]/40 border-[#EFE7DD] hover:bg-[#F3ECE3]';
            if (isPeriodLogged) {
              if (log.flow === 'heavy') cellStyle = 'bg-[#D78C9A] border-[#964555] text-white hover:opacity-95';
              else if (log.flow === 'medium') cellStyle = 'bg-[#E9BAC4] border-[#B85D6E] text-[#2B2420] hover:opacity-95';
              else cellStyle = 'bg-[#F6E1E6] border-[#D8A5B0] text-[#2B2420] hover:opacity-95';
            } else if (isPredPeriod) {
              cellStyle = 'bg-[#F9EBEF] border-dashed border-[#B85D6E] text-[#964555] hover:bg-[#F4DCE3]';
            } else if (isFertile) {
              cellStyle = 'bg-[#EAF1EC] border-[#B9CEC0] text-[#2F4A3A] hover:bg-[#DCE9DF]';
            }

            return (
              <button
                key={key}
                type="button"
                onClick={() => onOpenDayLog(key)}
                className={`relative min-h-[58px] sm:min-h-[76px] p-1.5 sm:p-2 rounded-xl border text-left flex flex-col justify-between transition-colors ${cellStyle} ${
                  !inMonth ? 'opacity-40' : ''
                } ${isToday ? 'ring-2 ring-[#2B2420] ring-offset-1' : ''}`}
              >
                <div className="flex items-start justify-between gap-1 w-full">
                  <span className="font-mono-nums text-xs sm:text-sm font-medium leading-none">
                    {format(day, 'd')}
                  </span>
                  {info && inMonth && (
                    <span className={`hidden sm:inline font-mono-nums text-[10px] leading-none ${isPeriodLogged && log.flow === 'heavy' ? 'text-white/80' : 'text-[#6B5F56]'}`}>
                      D{info.cycleDay}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-1 text-[10px] font-medium leading-none w-full">
                  <span className="truncate">
                    {isPeriodLogged
                      ? log.flow === 'spotting'
                        ? 'Spot'
                        : log.flow.charAt(0).toUpperCase() + log.flow.slice(1)
                      : isPredPeriod
                      ? 'Est.'
                      : isOv
                      ? 'O'
                      : isFertile
                      ? 'F'
                      : ''}
                  </span>
                  <span className="flex items-center gap-0.5 shrink-0">
                    {log && log.painLevel >= 5 && (
                      <span className={isPeriodLogged && log.flow === 'heavy' ? 'text-white' : 'text-[#964555]'}>
                        P
                      </span>
                    )}
                    {log && !isPeriodLogged && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#4E6E5B]" title="Logged" />
                    )}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Next 3 Cycles Forecast */}
      {snapshot.futureCycles.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {snapshot.futureCycles.map((fc) => (
            <div key={fc.index} className="bg-white border border-[#E8DFD5] rounded-2xl p-5">
              <p className="text-xs text-[#6B5F56] mb-1">Projected cycle +{fc.index}</p>
              <p className="font-display text-xl text-[#2B2420]">
                {format(parseISO(fc.startDate), 'MMM d')} – {format(parseISO(fc.endDate), 'MMM d')}
              </p>
              <p className="text-xs text-[#4E6E5B] mt-2 font-mono-nums">
                Fertile: {format(parseISO(fc.fertileStart), 'MMM d')}–{format(parseISO(fc.fertileEnd), 'd')} · Ov: {format(parseISO(fc.ovulationDate), 'MMM d')}
              </p>
            </div>
          ))}
        </section>
      )}

      {/* Recorded Cycle History Table */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#EFE7DD]">
          <div>
            <h2 className="font-display text-xl text-[#2B2420]">Recorded cycle history</h2>
            <p className="text-xs text-[#6B5F56] mt-0.5">
              {sortedHistory.length} cycle{sortedHistory.length === 1 ? '' : 's'} tracked · click any row to edit details
            </p>
          </div>
          <button
            type="button"
            onClick={onAddCycle}
            className="text-sm font-medium text-[#964555] hover:underline whitespace-nowrap"
          >
            + Add past period
          </button>
        </div>

        {sortedHistory.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm text-[#6B5F56] mb-4">
              No periods recorded yet. Add your recent period start dates to unlock cycle length trends.
            </p>
            <button
              type="button"
              onClick={onAddCycle}
              className="px-4 py-2 rounded-lg bg-[#B85D6E] text-white text-sm font-medium hover:bg-[#964555]"
            >
              Add first cycle
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#EFE7DD] text-xs text-[#6B5F56]">
                  <th className="text-left font-medium py-3 pr-4">Start date</th>
                  <th className="text-right font-medium py-3 px-3">Cycle length</th>
                  <th className="text-right font-medium py-3 px-3">Bleed days</th>
                  <th className="text-left font-medium py-3 px-3">Flow</th>
                  <th className="text-right font-medium py-3 px-3">Peak pain</th>
                  <th className="text-left font-medium py-3 pl-3">Notes</th>
                </tr>
              </thead>
              <tbody>
                {sortedHistory.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => onEditCycle(c)}
                    className="border-b border-[#F3ECE3] last:border-b-0 hover:bg-[#FAF6F1] cursor-pointer transition-colors"
                  >
                    <td className="py-3 pr-4 font-mono-nums font-medium text-[#2B2420] whitespace-nowrap">
                      {format(parseISO(c.startDate), 'MMM d, yyyy')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-nums text-[#2B2420] whitespace-nowrap">
                      {c.cycleLength ? `${c.cycleLength} d` : 'Current'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-nums text-[#2B2420] whitespace-nowrap">
                      {c.computedPeriodLength} d
                    </td>
                    <td className="py-3 px-3 capitalize text-[#6B5F56] whitespace-nowrap">
                      {c.overallFlow}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-nums whitespace-nowrap">
                      <span className={c.peakPain >= 7 ? 'text-[#964555] font-medium' : 'text-[#2B2420]'}>
                        {c.peakPain}/10
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-xs text-[#6B5F56] max-w-[240px] truncate">
                      {c.notes || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
