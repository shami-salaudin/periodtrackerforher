import { addDays, differenceInCalendarDays, format, isValid, parseISO, subDays } from 'date-fns';
import { CyclePhase, CycleRecord, DailyLog, TempUnit, UserProfile } from '../types/health';

export interface ComputedCycle extends CycleRecord {
  cycleLength?: number; // days to next cycle start
  computedPeriodLength: number;
}

export interface CycleSnapshot {
  todayKey: string;
  currentCycleStart: string | null;
  cycleDay: number;
  phase: CyclePhase;
  phaseDayLabel: string;
  avgCycleLength: number;
  stdDevCycleLength: number;
  avgPeriodLength: number;
  predictedNextPeriod: string | null;
  predictedWindowStart: string | null;
  predictedWindowEnd: string | null;
  daysUntilNextPeriod: number | null;
  fertileStart: string | null;
  fertileEnd: string | null;
  estimatedOvulation: string | null;
  isFertileToday: boolean;
  futureCycles: {
    index: number;
    startDate: string;
    endDate: string;
    fertileStart: string;
    fertileEnd: string;
    ovulationDate: string;
  }[];
  regularityLabel: 'Very regular' | 'Regular' | 'Moderate variation' | 'Irregular' | 'Baseline estimate';
}

export interface PhaseSymptomRow {
  item: string;
  category: 'symptom' | 'mood' | 'craving' | 'digestion';
  counts: Record<CyclePhase, number>;
  pct: Record<CyclePhase, number>;
  total: number;
  peakPhase: CyclePhase;
}

export interface LifestyleInsight {
  id: string;
  title: string;
  metricA: string;
  metricB: string;
  lowLabel: string;
  lowAvg: number;
  lowN: number;
  highLabel: string;
  highAvg: number;
  highN: number;
  unit: string;
  correlation: number; // Pearson r
  interpretation: string;
  direction: 'positive' | 'negative' | 'neutral';
}

export interface DayCurvePoint {
  day: number;
  pain: number | null;
  energy: number | null;
  stress: number | null;
  sleep: number | null;
  n: number;
}

export interface BbtPoint {
  dateKey: string;
  label: string;
  cycleDay: number | null;
  bbtC: number;
  displayTemp: number;
  mucus: string;
  lhTest: string;
  isPeak: boolean;
}

export interface ClinicalReportSummary {
  windowLabel: string;
  fromDate: string;
  toDate: string;
  cycleCount: number;
  loggedDayCount: number;
  avgCycleLength: number;
  minCycleLength: number | null;
  maxCycleLength: number | null;
  stdDevCycleLength: number;
  avgPeriodLength: number;
  avgPain: number;
  peakPain: number;
  heavyBleedingDays: number;
  spottingDays: number;
  avgSleep: number | null;
  avgStress: number;
  topSymptoms: { name: string; count: number; pct: number }[];
  cycles: ComputedCycle[];
  flags: { severity: 'note' | 'attention'; text: string }[];
}

export function formatTemp(c: number, unit: TempUnit): number {
  return unit === 'F' ? Number(((c * 9) / 5 + 32).toFixed(2)) : Number(c.toFixed(2));
}

export function cToF(c: number): number {
  return (c * 9) / 5 + 32;
}

export function fToC(f: number): number {
  return ((f - 32) * 5) / 9;
}

export function formatWater(ml: number, unit: 'L' | 'oz'): string {
  if (unit === 'oz') return `${Math.round(ml / 29.5735)} oz`;
  return `${(ml / 1000).toFixed(ml % 1000 === 0 ? 1 : 2)} L`;
}

export function safeParseDate(str?: string): Date | null {
  if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  const d = parseISO(str);
  return isValid(d) ? d : null;
}

function mean(vals: number[]): number {
  if (vals.length === 0) return 0;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function stdDev(vals: number[]): number {
  if (vals.length < 2) return 0;
  const m = mean(vals);
  const variance = vals.reduce((sum, v) => sum + (v - m) ** 2, 0) / (vals.length - 1);
  return Math.sqrt(variance);
}

function pearson(xs: number[], ys: number[]): number {
  if (xs.length < 5 || xs.length !== ys.length) return 0;
  const mx = mean(xs);
  const my = mean(ys);
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < xs.length; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const den = Math.sqrt(denX * denY);
  return den === 0 ? 0 : Number((num / den).toFixed(2));
}

export function computeCycles(cycles: CycleRecord[], fallbackPeriodLength = 5): ComputedCycle[] {
  const sorted = [...cycles].sort((a, b) => a.startDate.localeCompare(b.startDate));
  return sorted.map((c, idx) => {
    const s = safeParseDate(c.startDate);
    const e = safeParseDate(c.endDate);
    const nextS = idx < sorted.length - 1 ? safeParseDate(sorted[idx + 1].startDate) : null;
    const cycleLength = s && nextS ? differenceInCalendarDays(nextS, s) : undefined;
    const computedPeriodLength =
      c.periodLength && c.periodLength >= 1
        ? c.periodLength
        : s && e
        ? Math.max(1, differenceInCalendarDays(e, s) + 1)
        : fallbackPeriodLength;
    return {
      ...c,
      cycleLength: cycleLength && cycleLength >= 15 && cycleLength <= 120 ? cycleLength : undefined,
      computedPeriodLength,
    };
  });
}

export function getPhaseForDay(
  cycleDay: number,
  cycleLength: number,
  periodLength: number,
): CyclePhase {
  if (cycleDay <= periodLength) return 'menstrual';
  const ovDay = Math.max(periodLength + 2, cycleLength - 14);
  if (cycleDay < ovDay - 1) return 'follicular';
  if (cycleDay <= ovDay + 1) return 'ovulatory';
  return 'luteal';
}

export function getPhaseAndDayForDate(
  dateKey: string,
  computedCycles: ComputedCycle[],
  avgCycleLength: number,
  avgPeriodLength: number,
  fallbackLastStart?: string,
): { cycleDay: number; phase: CyclePhase; isPredictedPeriod: boolean; isFertile: boolean; isOvulation: boolean } | null {
  const target = safeParseDate(dateKey);
  if (!target) return null;

  const anchorDates =
    computedCycles.length > 0
      ? computedCycles
      : fallbackLastStart
      ? [{ startDate: fallbackLastStart, computedPeriodLength: avgPeriodLength, cycleLength: avgCycleLength } as ComputedCycle]
      : [];

  if (anchorDates.length === 0) return null;

  // Find latest cycle starting on or before dateKey
  let matched: ComputedCycle | null = null;
  let nextCycle: ComputedCycle | null = null;
  for (let i = 0; i < anchorDates.length; i++) {
    if (anchorDates[i].startDate <= dateKey) {
      matched = anchorDates[i];
      nextCycle = anchorDates[i + 1] ?? null;
    }
  }

  if (matched) {
    const start = safeParseDate(matched.startDate)!;
    const rawDiff = differenceInCalendarDays(target, start) + 1;
    const cLen = nextCycle ? matched.cycleLength ?? avgCycleLength : avgCycleLength;
    const pLen = matched.computedPeriodLength || avgPeriodLength;

    if (nextCycle) {
      const ovDay = Math.max(pLen + 2, cLen - 14);
      const phase = getPhaseForDay(rawDiff, cLen, pLen);
      return {
        cycleDay: rawDiff,
        phase,
        isPredictedPeriod: false,
        isFertile: rawDiff >= ovDay - 4 && rawDiff <= ovDay + 1,
        isOvulation: rawDiff === ovDay,
      };
    }

    // Current or future projected cycle
    const wrappedDay = ((rawDiff - 1) % avgCycleLength) + 1;
    const isFutureCycle = rawDiff > avgCycleLength;
    const ovDay = Math.max(avgPeriodLength + 2, avgCycleLength - 14);
    const phase = getPhaseForDay(wrappedDay, avgCycleLength, isFutureCycle ? avgPeriodLength : pLen);
    return {
      cycleDay: wrappedDay,
      phase,
      isPredictedPeriod: isFutureCycle && wrappedDay <= avgPeriodLength,
      isFertile: wrappedDay >= ovDay - 4 && wrappedDay <= ovDay + 1,
      isOvulation: wrappedDay === ovDay,
    };
  }

  return null;
}

export function buildCycleSnapshot(
  profile: UserProfile | null,
  cycles: CycleRecord[],
  todayKey: string = format(new Date(), 'yyyy-MM-dd'),
): CycleSnapshot {
  const fallbackCycle = profile?.typicalCycleLength || 28;
  const fallbackPeriod = profile?.typicalPeriodLength || 5;
  const computed = computeCycles(cycles, fallbackPeriod);

  const validLengths = computed
    .map((c) => c.cycleLength)
    .filter((v): v is number => typeof v === 'number' && v >= 15 && v <= 90);

  // Weighted moving average giving slightly more weight to recent 3 cycles
  let avgCycleLength = fallbackCycle;
  if (validLengths.length > 0) {
    const recent = validLengths.slice(-6);
    const weights = recent.map((_, i) => i + 1);
    const weightedSum = recent.reduce((acc, v, i) => acc + v * weights[i], 0);
    const weightTotal = weights.reduce((a, b) => a + b, 0);
    avgCycleLength = Math.round(weightedSum / weightTotal);
  }

  const sd = Number(stdDev(validLengths).toFixed(1));
  const validPeriodLengths = computed.map((c) => c.computedPeriodLength).filter((v) => v >= 1 && v <= 20);
  const avgPeriodLength = validPeriodLengths.length > 0 ? Math.round(mean(validPeriodLengths)) : fallbackPeriod;

  const latestStartStr =
    computed.length > 0
      ? computed[computed.length - 1].startDate
      : profile?.lastPeriodStartDate || null;

  const today = safeParseDate(todayKey) ?? new Date();
  const latestStart = safeParseDate(latestStartStr ?? undefined);

  let cycleDay = 1;
  let phase: CyclePhase = 'follicular';
  let predictedNextPeriod: string | null = null;
  let predictedWindowStart: string | null = null;
  let predictedWindowEnd: string | null = null;
  let daysUntilNextPeriod: number | null = null;
  let fertileStart: string | null = null;
  let fertileEnd: string | null = null;
  let estimatedOvulation: string | null = null;
  let isFertileToday = false;
  const futureCycles: CycleSnapshot['futureCycles'] = [];

  if (latestStart) {
    const rawDay = Math.max(1, differenceInCalendarDays(today, latestStart) + 1);
    cycleDay = rawDay;
    const pLen = computed.length > 0 ? computed[computed.length - 1].computedPeriodLength : avgPeriodLength;
    phase = getPhaseForDay(Math.min(rawDay, avgCycleLength), avgCycleLength, pLen);

    const spread = validLengths.length >= 2 ? Math.max(1, Math.min(5, Math.round(sd))) : 2;
    let nextDate = addDays(latestStart, avgCycleLength);
    // If overdue past predicted date, show next projected start from today or overdue count
    daysUntilNextPeriod = differenceInCalendarDays(nextDate, today);
    predictedNextPeriod = format(nextDate, 'yyyy-MM-dd');
    predictedWindowStart = format(subDays(nextDate, spread), 'yyyy-MM-dd');
    predictedWindowEnd = format(addDays(nextDate, spread), 'yyyy-MM-dd');

    const ovOffset = Math.max(avgPeriodLength + 2, avgCycleLength - 14) - 1;
    const ovDate = addDays(latestStart, ovOffset);
    estimatedOvulation = format(ovDate, 'yyyy-MM-dd');
    const fStart = subDays(ovDate, 4);
    const fEnd = addDays(ovDate, 1);
    fertileStart = format(fStart, 'yyyy-MM-dd');
    fertileEnd = format(fEnd, 'yyyy-MM-dd');
    isFertileToday = today >= fStart && today <= fEnd;

    // Next 3 predicted cycles
    for (let i = 1; i <= 3; i++) {
      const sDate = addDays(latestStart, avgCycleLength * i);
      const eDate = addDays(sDate, avgPeriodLength - 1);
      const ov = addDays(sDate, ovOffset);
      futureCycles.push({
        index: i,
        startDate: format(sDate, 'yyyy-MM-dd'),
        endDate: format(eDate, 'yyyy-MM-dd'),
        ovulationDate: format(ov, 'yyyy-MM-dd'),
        fertileStart: format(subDays(ov, 4), 'yyyy-MM-dd'),
        fertileEnd: format(addDays(ov, 1), 'yyyy-MM-dd'),
      });
      nextDate = sDate;
    }
  }

  let regularityLabel: CycleSnapshot['regularityLabel'] = 'Baseline estimate';
  if (validLengths.length >= 2) {
    if (sd <= 1.5) regularityLabel = 'Very regular';
    else if (sd <= 3.5) regularityLabel = 'Regular';
    else if (sd <= 6.5) regularityLabel = 'Moderate variation';
    else regularityLabel = 'Irregular';
  }

  const ovDayNum = Math.max(avgPeriodLength + 2, avgCycleLength - 14);
  let phaseDayLabel = `Day ${cycleDay}`;
  if (phase === 'menstrual') phaseDayLabel = `Day ${cycleDay} of period`;
  else if (phase === 'follicular') phaseDayLabel = `${Math.max(1, ovDayNum - cycleDay)}d before ovulation`;
  else if (phase === 'ovulatory') phaseDayLabel = 'Peak fertile window';
  else if (daysUntilNextPeriod !== null) {
    phaseDayLabel = daysUntilNextPeriod > 0 ? `${daysUntilNextPeriod}d until period` : daysUntilNextPeriod === 0 ? 'Period expected today' : `${Math.abs(daysUntilNextPeriod)}d past estimate`;
  }

  return {
    todayKey,
    currentCycleStart: latestStartStr,
    cycleDay,
    phase,
    phaseDayLabel,
    avgCycleLength,
    stdDevCycleLength: sd,
    avgPeriodLength,
    predictedNextPeriod,
    predictedWindowStart,
    predictedWindowEnd,
    daysUntilNextPeriod,
    fertileStart,
    fertileEnd,
    estimatedOvulation,
    isFertileToday,
    futureCycles,
    regularityLabel,
  };
}

export function buildSymptomPhaseMatrix(
  logs: DailyLog[],
  computedCycles: ComputedCycle[],
  avgCycleLength: number,
  avgPeriodLength: number,
  fallbackLastStart?: string,
): { rows: PhaseSymptomRow[]; phaseDayTotals: Record<CyclePhase, number> } {
  const phaseDayTotals: Record<CyclePhase, number> = {
    menstrual: 0,
    follicular: 0,
    ovulatory: 0,
    luteal: 0,
  };

  const buckets = new Map<string, { category: PhaseSymptomRow['category']; counts: Record<CyclePhase, number> }>();

  const bump = (item: string, category: PhaseSymptomRow['category'], phase: CyclePhase) => {
    const key = `${category}::${item}`;
    if (!buckets.has(key)) {
      buckets.set(key, {
        category,
        counts: { menstrual: 0, follicular: 0, ovulatory: 0, luteal: 0 },
      });
    }
    buckets.get(key)!.counts[phase] += 1;
  };

  for (const log of logs) {
    const info = getPhaseAndDayForDate(log.dateKey, computedCycles, avgCycleLength, avgPeriodLength, fallbackLastStart);
    if (!info) continue;
    phaseDayTotals[info.phase] += 1;
    (log.symptoms || []).forEach((s) => bump(s, 'symptom', info.phase));
    (log.moods || []).forEach((m) => bump(m, 'mood', info.phase));
    (log.cravings || []).forEach((c) => bump(c, 'craving', info.phase));
    (log.digestion || []).filter((d) => d !== 'Comfortable').forEach((d) => bump(d, 'digestion', info.phase));
  }

  const phases: CyclePhase[] = ['menstrual', 'follicular', 'ovulatory', 'luteal'];
  const rows: PhaseSymptomRow[] = [];

  for (const [key, val] of buckets.entries()) {
    const [, item] = key.split('::');
    const total = phases.reduce((s, p) => s + val.counts[p], 0);
    if (total === 0) continue;
    const pct: Record<CyclePhase, number> = {
      menstrual: phaseDayTotals.menstrual ? Math.round((val.counts.menstrual / phaseDayTotals.menstrual) * 100) : 0,
      follicular: phaseDayTotals.follicular ? Math.round((val.counts.follicular / phaseDayTotals.follicular) * 100) : 0,
      ovulatory: phaseDayTotals.ovulatory ? Math.round((val.counts.ovulatory / phaseDayTotals.ovulatory) * 100) : 0,
      luteal: phaseDayTotals.luteal ? Math.round((val.counts.luteal / phaseDayTotals.luteal) * 100) : 0,
    };
    let peakPhase: CyclePhase = 'menstrual';
    for (const p of phases) {
      if (pct[p] > pct[peakPhase]) peakPhase = p;
    }
    rows.push({ item, category: val.category, counts: val.counts, pct, total, peakPhase });
  }

  rows.sort((a, b) => b.total - a.total);
  return { rows, phaseDayTotals };
}

export function buildLifestyleInsights(logs: DailyLog[], waterGoalMl = 2200): LifestyleInsight[] {
  const insights: LifestyleInsight[] = [];

  // 1. Sleep duration vs Pain
  const sleepPain = logs.filter((l) => typeof l.sleepHours === 'number' && l.sleepHours > 0);
  if (sleepPain.length >= 6) {
    const low = sleepPain.filter((l) => l.sleepHours! < 7);
    const high = sleepPain.filter((l) => l.sleepHours! >= 7);
    if (low.length >= 2 && high.length >= 2) {
      const lowAvg = Number(mean(low.map((l) => l.painLevel)).toFixed(1));
      const highAvg = Number(mean(high.map((l) => l.painLevel)).toFixed(1));
      const r = pearson(
        sleepPain.map((l) => l.sleepHours!),
        sleepPain.map((l) => l.painLevel),
      );
      const diff = Number((lowAvg - highAvg).toFixed(1));
      insights.push({
        id: 'sleep-pain',
        title: 'Sleep duration vs. pain score',
        metricA: 'Sleep (hrs)',
        metricB: 'Pain (0–10)',
        lowLabel: 'Under 7h sleep',
        lowAvg,
        lowN: low.length,
        highLabel: '7h+ sleep',
        highAvg,
        highN: high.length,
        unit: '/10',
        correlation: r,
        direction: diff > 0.3 ? 'positive' : diff < -0.3 ? 'negative' : 'neutral',
        interpretation:
          diff > 0.3
            ? `Pain averages ${diff} pts higher on days after shorter sleep (< 7 hrs).`
            : diff < -0.3
            ? `Shorter sleep nights show slightly lower pain scores in your logged sample.`
            : `Pain stays fairly steady regardless of whether you sleep under or over 7 hours.`,
      });
    }
  }

  // 2. Stress vs Energy
  if (logs.length >= 6) {
    const low = logs.filter((l) => l.stress <= 2);
    const high = logs.filter((l) => l.stress >= 4);
    if (low.length >= 2 && high.length >= 2) {
      const lowAvg = Number(mean(low.map((l) => l.energy)).toFixed(1));
      const highAvg = Number(mean(high.map((l) => l.energy)).toFixed(1));
      const r = pearson(
        logs.map((l) => l.stress),
        logs.map((l) => l.energy),
      );
      const diff = Number((lowAvg - highAvg).toFixed(1));
      insights.push({
        id: 'stress-energy',
        title: 'Stress load vs. daily energy',
        metricA: 'Stress (1–5)',
        metricB: 'Energy (1–5)',
        lowLabel: 'Calm (stress 1–2)',
        lowAvg,
        lowN: low.length,
        highLabel: 'High stress (4–5)',
        highAvg,
        highN: high.length,
        unit: '/5',
        correlation: r,
        direction: diff > 0.25 ? 'positive' : 'neutral',
        interpretation:
          diff > 0.25
            ? `Energy averages ${diff} pts higher on calm days compared with high-stress days.`
            : `Energy holds relatively steady across stress levels in your current logs.`,
      });
    }
  }

  // 3. Hydration vs Bloating rate (%)
  const waterLogs = logs.filter((l) => typeof l.waterMl === 'number' && l.waterMl > 0);
  if (waterLogs.length >= 6) {
    const threshold = Math.max(1500, Math.round(waterGoalMl * 0.85));
    const low = waterLogs.filter((l) => l.waterMl! < threshold);
    const high = waterLogs.filter((l) => l.waterMl! >= threshold);
    if (low.length >= 2 && high.length >= 2) {
      const bloatRate = (arr: DailyLog[]) =>
        Math.round((arr.filter((l) => (l.symptoms || []).includes('Bloating') || (l.digestion || []).includes('Gas / bloating')).length / arr.length) * 100);
      const lowAvg = bloatRate(low);
      const highAvg = bloatRate(high);
      const diff = lowAvg - highAvg;
      insights.push({
        id: 'water-bloat',
        title: 'Hydration vs. bloating frequency',
        metricA: 'Water intake',
        metricB: 'Bloating rate',
        lowLabel: `Under ${(threshold / 1000).toFixed(1)} L`,
        lowAvg,
        lowN: low.length,
        highLabel: `${(threshold / 1000).toFixed(1)} L+`,
        highAvg,
        highN: high.length,
        unit: '%',
        correlation: pearson(
          waterLogs.map((l) => l.waterMl!),
          waterLogs.map((l) => ((l.symptoms || []).includes('Bloating') ? 1 : 0)),
        ),
        direction: diff >= 8 ? 'positive' : diff <= -8 ? 'negative' : 'neutral',
        interpretation:
          diff >= 8
            ? `Bloating occurs ${diff}% less often on days you hit at least ${(threshold / 1000).toFixed(1)} L of water.`
            : `Bloating rate shows only a modest link with hydration across your logged days.`,
      });
    }
  }

  // 4. Movement vs Energy
  const moveLogs = logs.filter((l) => typeof l.exerciseMinutes === 'number');
  if (moveLogs.length >= 6) {
    const rest = moveLogs.filter((l) => (l.exerciseMinutes || 0) === 0);
    const active = moveLogs.filter((l) => (l.exerciseMinutes || 0) >= 20);
    if (rest.length >= 2 && active.length >= 2) {
      const restAvg = Number(mean(rest.map((l) => l.energy)).toFixed(1));
      const activeAvg = Number(mean(active.map((l) => l.energy)).toFixed(1));
      const diff = Number((activeAvg - restAvg).toFixed(1));
      insights.push({
        id: 'move-energy',
        title: 'Movement (20+ min) vs. energy',
        metricA: 'Exercise min',
        metricB: 'Energy (1–5)',
        lowLabel: 'Rest days',
        lowAvg: restAvg,
        lowN: rest.length,
        highLabel: 'Active (20m+)',
        highAvg: activeAvg,
        highN: active.length,
        unit: '/5',
        correlation: pearson(
          moveLogs.map((l) => l.exerciseMinutes || 0),
          moveLogs.map((l) => l.energy),
        ),
        direction: diff > 0.25 ? 'positive' : 'neutral',
        interpretation:
          diff > 0.25
            ? `Active days align with +${diff} pts higher energy (remember energy also influences workout choices).`
            : `Rest days and active days show balanced average energy levels.`,
      });
    }
  }

  return insights;
}

export function buildCycleDayCurves(
  logs: DailyLog[],
  computedCycles: ComputedCycle[],
  avgCycleLength: number,
  avgPeriodLength: number,
  fallbackLastStart?: string,
): DayCurvePoint[] {
  const maxDay = Math.min(35, Math.max(28, avgCycleLength));
  const map = new Map<number, { pain: number[]; energy: number[]; stress: number[]; sleep: number[] }>();
  for (let d = 1; d <= maxDay; d++) {
    map.set(d, { pain: [], energy: [], stress: [], sleep: [] });
  }

  for (const log of logs) {
    const info = getPhaseAndDayForDate(log.dateKey, computedCycles, avgCycleLength, avgPeriodLength, fallbackLastStart);
    if (!info || info.cycleDay < 1 || info.cycleDay > maxDay) continue;
    const b = map.get(info.cycleDay)!;
    b.pain.push(log.painLevel);
    b.energy.push(log.energy);
    b.stress.push(log.stress);
    if (typeof log.sleepHours === 'number' && log.sleepHours > 0) b.sleep.push(log.sleepHours);
  }

  return Array.from(map.entries()).map(([day, vals]) => ({
    day,
    pain: vals.pain.length ? Number(mean(vals.pain).toFixed(1)) : null,
    energy: vals.energy.length ? Number(mean(vals.energy).toFixed(1)) : null,
    stress: vals.stress.length ? Number(mean(vals.stress).toFixed(1)) : null,
    sleep: vals.sleep.length ? Number(mean(vals.sleep).toFixed(1)) : null,
    n: vals.pain.length,
  }));
}

export function buildBbtSeries(
  logs: DailyLog[],
  unit: TempUnit,
  computedCycles: ComputedCycle[],
  avgCycleLength: number,
  avgPeriodLength: number,
  fallbackLastStart?: string,
): BbtPoint[] {
  return [...logs]
    .filter((l) => typeof l.bbtC === 'number' && l.bbtC >= 34 && l.bbtC <= 41)
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
    .slice(-60)
    .map((l) => {
      const info = getPhaseAndDayForDate(l.dateKey, computedCycles, avgCycleLength, avgPeriodLength, fallbackLastStart);
      const d = safeParseDate(l.dateKey);
      return {
        dateKey: l.dateKey,
        label: d ? format(d, 'MMM d') : l.dateKey,
        cycleDay: info?.cycleDay ?? null,
        bbtC: l.bbtC!,
        displayTemp: formatTemp(l.bbtC!, unit),
        mucus: l.cervicalMucus && l.cervicalMucus !== 'none' ? l.cervicalMucus : '—',
        lhTest: l.lhTest && l.lhTest !== 'none' ? l.lhTest : '—',
        isPeak: l.lhTest === 'peak',
      };
    });
}

export interface RemedyStat {
  name: string;
  count: number;
  avgEffectiveness: number;
  avgPeakPain: number;
}

export interface TriggerStat {
  name: string;
  count: number;
  avgCycleLength: number | null;
  avgPeakPain: number;
}

export function buildRemedyStats(cycles: CycleRecord[]): RemedyStat[] {
  const map = new Map<string, { ratings: number[]; pains: number[]; count: number }>();
  for (const c of cycles) {
    for (const r of c.remedies || []) {
      if (!map.has(r)) map.set(r, { ratings: [], pains: [], count: 0 });
      const entry = map.get(r)!;
      entry.count += 1;
      entry.pains.push(c.peakPain || 0);
      if (typeof c.remedyEffectiveness === 'number') entry.ratings.push(c.remedyEffectiveness);
    }
  }
  return Array.from(map.entries())
    .map(([name, val]) => ({
      name,
      count: val.count,
      avgEffectiveness: val.ratings.length ? Number(mean(val.ratings).toFixed(1)) : 0,
      avgPeakPain: Number(mean(val.pains).toFixed(1)),
    }))
    .sort((a, b) => b.avgEffectiveness - a.avgEffectiveness || b.count - a.count);
}

export function buildTriggerStats(computedCycles: ComputedCycle[]): TriggerStat[] {
  const map = new Map<string, { lengths: number[]; pains: number[]; count: number }>();
  for (const c of computedCycles) {
    for (const t of c.triggers || []) {
      if (!map.has(t)) map.set(t, { lengths: [], pains: [], count: 0 });
      const entry = map.get(t)!;
      entry.count += 1;
      entry.pains.push(c.peakPain || 0);
      if (typeof c.cycleLength === 'number') entry.lengths.push(c.cycleLength);
    }
  }
  return Array.from(map.entries())
    .map(([name, val]) => ({
      name,
      count: val.count,
      avgCycleLength: val.lengths.length ? Number(mean(val.lengths).toFixed(1)) : null,
      avgPeakPain: Number(mean(val.pains).toFixed(1)),
    }))
    .sort((a, b) => b.count - a.count || b.avgPeakPain - a.avgPeakPain);
}

export function buildClinicalReport(
  months: 3 | 6 | 12,
  cycles: CycleRecord[],
  logs: DailyLog[],
  profile: UserProfile | null,
  todayStr: string = format(new Date(), 'yyyy-MM-dd'),
): ClinicalReportSummary {
  const today = safeParseDate(todayStr) ?? new Date();
  const from = subDays(today, months * 30);
  const fromDate = format(from, 'yyyy-MM-dd');

  const computed = computeCycles(cycles, profile?.typicalPeriodLength || 5).filter(
    (c) => c.startDate >= fromDate && c.startDate <= todayStr,
  );
  const windowLogs = logs.filter((l) => l.dateKey >= fromDate && l.dateKey <= todayStr);

  const cycleLengths = computed
    .map((c) => c.cycleLength)
    .filter((v): v is number => typeof v === 'number' && v >= 15 && v <= 90);
  const periodLengths = computed.map((c) => c.computedPeriodLength);

  const avgCycleLength = cycleLengths.length
    ? Math.round(mean(cycleLengths))
    : profile?.typicalCycleLength || 28;
  const sd = Number(stdDev(cycleLengths).toFixed(1));
  const avgPeriodLength = periodLengths.length
    ? Number(mean(periodLengths).toFixed(1))
    : profile?.typicalPeriodLength || 5;

  const painValues = windowLogs.map((l) => l.painLevel);
  const avgPain = painValues.length ? Number(mean(painValues).toFixed(1)) : 0;
  const peakPain = Math.max(
    0,
    ...painValues,
    ...computed.map((c) => c.peakPain || 0),
  );
  const heavyBleedingDays = windowLogs.filter((l) => l.flow === 'heavy').length;
  const spottingDays = windowLogs.filter((l) => l.flow === 'spotting').length;
  const sleepValues = windowLogs.map((l) => l.sleepHours).filter((v): v is number => typeof v === 'number' && v > 0);
  const avgSleep = sleepValues.length ? Number(mean(sleepValues).toFixed(1)) : null;
  const avgStress = windowLogs.length ? Number(mean(windowLogs.map((l) => l.stress)).toFixed(1)) : 0;

  const symCounts = new Map<string, number>();
  for (const log of windowLogs) {
    (log.symptoms || []).forEach((s) => symCounts.set(s, (symCounts.get(s) || 0) + 1));
  }
  const topSymptoms = Array.from(symCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, count]) => ({
      name,
      count,
      pct: windowLogs.length ? Math.round((count / windowLogs.length) * 100) : 0,
    }));

  const flags: ClinicalReportSummary['flags'] = [];
  const longCycles = cycleLengths.filter((l) => l > 35).length;
  const shortCycles = cycleLengths.filter((l) => l < 21).length;
  if (longCycles > 0) {
    flags.push({ severity: 'attention', text: `${longCycles} cycle${longCycles > 1 ? 's' : ''} exceeded 35 days (outside typical 21–35 day reference range).` });
  }
  if (shortCycles > 0) {
    flags.push({ severity: 'attention', text: `${shortCycles} cycle${shortCycles > 1 ? 's' : ''} were shorter than 21 days.` });
  }
  if (sd > 7) {
    flags.push({ severity: 'attention', text: `Cycle-to-cycle variation of ±${sd} days indicates notable irregularity (> 7 days).` });
  }
  const longBleeds = periodLengths.filter((p) => p > 7).length;
  if (longBleeds > 0) {
    flags.push({ severity: 'attention', text: `${longBleeds} period${longBleeds > 1 ? 's' : ''} lasted longer than 7 days.` });
  }
  if (peakPain >= 7) {
    flags.push({ severity: 'attention', text: `Peak logged pain reached ${peakPain}/10 — worth discussing targeted relief or secondary causes.` });
  }
  if (heavyBleedingDays >= 3) {
    flags.push({ severity: 'note', text: `${heavyBleedingDays} heavy-flow days recorded; consider tracking pad/cup change frequency and ferritin if fatigued.` });
  }
  if (flags.length === 0 && computed.length >= 2) {
    flags.push({ severity: 'note', text: 'Cycle lengths and bleeding durations remained within typical clinical reference ranges (21–35 days, 2–7 days bleed).' });
  }

  return {
    windowLabel: `Last ${months} Months`,
    fromDate,
    toDate: todayStr,
    cycleCount: computed.length,
    loggedDayCount: windowLogs.length,
    avgCycleLength,
    minCycleLength: cycleLengths.length ? Math.min(...cycleLengths) : null,
    maxCycleLength: cycleLengths.length ? Math.max(...cycleLengths) : null,
    stdDevCycleLength: sd,
    avgPeriodLength,
    avgPain,
    peakPain,
    heavyBleedingDays,
    spottingDays,
    avgSleep,
    avgStress,
    topSymptoms,
    cycles: computed,
    flags,
  };
}

export interface BbtAnalysis {
  coverlineC: number | null;
  coverlineDisplay: number | null;
  confirmedOvulationDate: string | null;
  confirmedShiftCycleDay: number | null;
  lutealLengthDays: number | null;
  shortLutealWarning: boolean;
}

/**
 * 3-over-6 thermal shift coverline analysis:
 * Finds 6 consecutive lower follicular readings followed by 3 consecutive readings
 * at least +0.20°C above the max of those 6 readings.
 */
export function computeBbtAnalysis(
  bbtData: BbtPoint[],
  computedCycles: ComputedCycle[],
  unit: TempUnit,
): BbtAnalysis {
  const empty: BbtAnalysis = {
    coverlineC: null,
    coverlineDisplay: null,
    confirmedOvulationDate: null,
    confirmedShiftCycleDay: null,
    lutealLengthDays: null,
    shortLutealWarning: false,
  };

  if (bbtData.length < 9) return empty;

  for (let i = 0; i <= bbtData.length - 9; i++) {
    const base6 = bbtData.slice(i, i + 6);
    const shift3 = bbtData.slice(i + 6, i + 9);
    const dFirst = safeParseDate(base6[0].dateKey);
    const dShift = safeParseDate(shift3[0].dateKey);
    if (!dFirst || !dShift) continue;
    // Require readings to fall within a realistic single cycle span (<= 22 days)
    if (differenceInCalendarDays(dShift, dFirst) > 24) continue;

    const maxBase = Math.max(...base6.map((p) => p.bbtC));
    const coverlineC = Number((maxBase + 0.05).toFixed(2));
    const isShift = shift3.every((p) => p.bbtC >= Number((maxBase + 0.2).toFixed(2)));
    if (isShift) {
      const ovPoint = base6[5];
      let lutealLengthDays: number | null = null;
      const ovDate = safeParseDate(ovPoint.dateKey);
      if (ovDate) {
        const nextCycle = computedCycles.find((c) => c.startDate > ovPoint.dateKey);
        if (nextCycle) {
          const nextStart = safeParseDate(nextCycle.startDate);
          if (nextStart) {
            const len = differenceInCalendarDays(nextStart, ovDate);
            if (len >= 5 && len <= 20) lutealLengthDays = len;
          }
        }
      }
      return {
        coverlineC,
        coverlineDisplay: formatTemp(coverlineC, unit),
        confirmedOvulationDate: ovPoint.dateKey,
        confirmedShiftCycleDay: ovPoint.cycleDay,
        lutealLengthDays,
        shortLutealWarning: lutealLengthDays !== null && lutealLengthDays < 10,
      };
    }
  }

  return empty;
}

export interface SmartDiscovery {
  id: string;
  headline: string;
  detail: string;
  tone: 'sage' | 'rose' | 'plum';
}

export function buildSmartDiscoveries(
  cycles: CycleRecord[],
  logs: DailyLog[],
  snapshot: CycleSnapshot,
  waterGoalMl = 2200,
): SmartDiscovery[] {
  const discoveries: SmartDiscovery[] = [];
  const insights = buildLifestyleInsights(logs, waterGoalMl);

  const sleepInsight = insights.find((i) => i.id === 'sleep-pain' && i.direction === 'positive');
  if (sleepInsight) {
    const diff = Number((sleepInsight.lowAvg - sleepInsight.highAvg).toFixed(1));
    discoveries.push({
      id: 'disc-sleep',
      headline: `Sleep protects against cramps (−${diff} pain)`,
      detail: `On days after 7h+ sleep, pain averaged ${sleepInsight.highAvg}/10 vs ${sleepInsight.lowAvg}/10 on shorter nights.`,
      tone: 'sage',
    });
  }

  const waterInsight = insights.find((i) => i.id === 'water-bloat' && i.direction === 'positive');
  if (waterInsight) {
    discoveries.push({
      id: 'disc-water',
      headline: `Hydration cuts bloating by ${waterInsight.lowAvg - waterInsight.highAvg}%`,
      detail: `Days meeting your water target had noticeably fewer bloating logs.`,
      tone: 'sage',
    });
  }

  const remedies = buildRemedyStats(cycles);
  if (remedies.length > 0 && remedies[0].avgEffectiveness >= 3.5) {
    discoveries.push({
      id: 'disc-remedy',
      headline: `Most effective remedy: ${remedies[0].name}`,
      detail: `Rated ${remedies[0].avgEffectiveness}/5 across ${remedies[0].count} recorded cycle${remedies[0].count > 1 ? 's' : ''}.`,
      tone: 'plum',
    });
  }

  if (snapshot.daysUntilNextPeriod !== null && snapshot.daysUntilNextPeriod >= 1 && snapshot.daysUntilNextPeriod <= 5) {
    discoveries.push({
      id: 'disc-pms',
      headline: `Pre-period window (${snapshot.daysUntilNextPeriod}d away)`,
      detail: 'Prioritize warm iron-rich meals, steady hydration, and gentle evenings this week.',
      tone: 'rose',
    });
  }

  return discoveries.slice(0, 3);
}

export interface ForecastDay {
  dateKey: string;
  dayShort: string;
  dateShort: string;
  cycleDay: number;
  phase: CyclePhase;
  outlook: string;
  energyScore: 1 | 2 | 3 | 4 | 5;
}

export function buildSevenDayForecast(
  snapshot: CycleSnapshot,
  computedCycles: ComputedCycle[],
  fallbackLastStart?: string,
): ForecastDay[] {
  const start = safeParseDate(snapshot.todayKey) ?? new Date();
  const days: ForecastDay[] = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(start, i);
    const key = format(d, 'yyyy-MM-dd');
    const info = getPhaseAndDayForDate(
      key,
      computedCycles,
      snapshot.avgCycleLength,
      snapshot.avgPeriodLength,
      fallbackLastStart,
    );
    const phase = info?.phase ?? snapshot.phase;
    const cycleDay = info?.cycleDay ?? snapshot.cycleDay + i;

    let outlook = 'Steady rhythm';
    let energyScore: 1 | 2 | 3 | 4 | 5 = 3;
    if (phase === 'menstrual') {
      outlook = cycleDay <= 2 ? 'Gentle rest' : 'Warm recovery';
      energyScore = cycleDay <= 2 ? 2 : 3;
    } else if (phase === 'follicular') {
      outlook = 'Rising clarity';
      energyScore = 4;
    } else if (phase === 'ovulatory') {
      outlook = 'Peak glow';
      energyScore = 5;
    } else {
      outlook = cycleDay >= snapshot.avgCycleLength - 3 ? 'Extra care & calm' : 'Winding down';
      energyScore = cycleDay >= snapshot.avgCycleLength - 3 ? 2 : 3;
    }

    days.push({
      dateKey: key,
      dayShort: i === 0 ? 'Today' : format(d, 'EEE'),
      dateShort: format(d, 'MMM d'),
      cycleDay,
      phase,
      outlook,
      energyScore,
    });
  }
  return days;
}

export interface FingerprintCue {
  key: string;
  label: string;
  category: 'symptom' | 'mood' | 'craving' | 'sleep' | 'pain' | 'bbt';
  cycleHits: number;
  cyclesAnalyzed: number;
  medianLeadDays: number;
  matchedNow: boolean;
}

export interface CycleFingerprintSummary {
  cyclesAnalyzed: number;
  cues: FingerprintCue[];
  matchedCues: FingerprintCue[];
  activeSignalMessage: string | null;
}

function extractDailyCues(log: DailyLog, prevMeanBbt?: number): {
  key: string;
  label: string;
  category: FingerprintCue['category'];
}[] {
  const cues: { key: string; label: string; category: FingerprintCue['category'] }[] = [];
  for (const s of log.symptoms || []) {
    cues.push({ key: `sym:${s}`, label: s, category: 'symptom' });
  }
  for (const m of log.moods || []) {
    if (['Sensitive', 'Anxious', 'Irritable', 'Low mood'].includes(m)) {
      cues.push({ key: `mood:${m}`, label: `${m} mood`, category: 'mood' });
    }
  }
  for (const c of log.cravings || []) {
    cues.push({ key: `crav:${c}`, label: `${c} cravings`, category: 'craving' });
  }
  if (typeof log.sleepHours === 'number' && log.sleepHours > 0 && log.sleepHours < 6.5) {
    cues.push({ key: 'sleep:short', label: 'Short sleep (<6.5h)', category: 'sleep' });
  }
  if (log.painLevel >= 3) {
    cues.push({ key: 'pain:onset', label: 'Early cramp/pain onset', category: 'pain' });
  }
  if (typeof log.bbtC === 'number' && typeof prevMeanBbt === 'number' && prevMeanBbt - log.bbtC >= 0.15) {
    cues.push({ key: 'bbt:dip', label: 'Pre-period BBT dip', category: 'bbt' });
  }
  return cues;
}

export function computeCycleFingerprint(
  cycles: CycleRecord[],
  dailyLogs: Record<string, DailyLog>,
  snapshot: CycleSnapshot,
): CycleFingerprintSummary {
  const sortedCycles = [...cycles].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const cueStats = new Map<
    string,
    { label: string; category: FingerprintCue['category']; cycles: Set<string>; leadDays: number[] }
  >();
  let cyclesAnalyzed = 0;

  for (const cyc of sortedCycles) {
    const start = safeParseDate(cyc.startDate);
    if (!start) continue;

    // Collect pre-period window logs (1 to 4 days prior to cycle startDate)
    const windowLogs: { lead: number; log: DailyLog }[] = [];
    for (let lead = 1; lead <= 4; lead++) {
      const dk = format(subDays(start, lead), 'yyyy-MM-dd');
      const log = dailyLogs[dk];
      if (log) windowLogs.push({ lead, log });
    }
    if (windowLogs.length === 0) continue;

    cyclesAnalyzed += 1;

    // Prior 5-9 days average BBT for dip detection
    const priorBbt: number[] = [];
    for (let offset = 5; offset <= 10; offset++) {
      const dk = format(subDays(start, offset), 'yyyy-MM-dd');
      const b = dailyLogs[dk]?.bbtC;
      if (typeof b === 'number') priorBbt.push(b);
    }
    const prevMeanBbt = priorBbt.length >= 2 ? mean(priorBbt) : undefined;

    for (const { lead, log } of windowLogs) {
      for (const cue of extractDailyCues(log, prevMeanBbt)) {
        const entry = cueStats.get(cue.key) || {
          label: cue.label,
          category: cue.category,
          cycles: new Set<string>(),
          leadDays: [],
        };
        if (!entry.cycles.has(cyc.id)) {
          entry.cycles.add(cyc.id);
          entry.leadDays.push(lead);
        }
        cueStats.set(cue.key, entry);
      }
    }
  }

  // Check active cues in today + yesterday logs
  const todayDate = safeParseDate(snapshot.todayKey) ?? new Date();
  const yesterdayKey = format(subDays(todayDate, 1), 'yyyy-MM-dd');
  const recentLogs = [dailyLogs[snapshot.todayKey], dailyLogs[yesterdayKey]].filter(Boolean) as DailyLog[];
  const recentBbtBaseline: number[] = [];
  for (let offset = 3; offset <= 8; offset++) {
    const dk = format(subDays(todayDate, offset), 'yyyy-MM-dd');
    const b = dailyLogs[dk]?.bbtC;
    if (typeof b === 'number') recentBbtBaseline.push(b);
  }
  const recentMeanBbt = recentBbtBaseline.length >= 2 ? mean(recentBbtBaseline) : undefined;

  const activeKeys = new Set<string>();
  for (const rl of recentLogs) {
    for (const cue of extractDailyCues(rl, recentMeanBbt)) {
      activeKeys.add(cue.key);
    }
  }

  const minHits = cyclesAnalyzed >= 3 ? 2 : 1;
  const cues: FingerprintCue[] = Array.from(cueStats.entries())
    .map(([key, stat]) => {
      const sortedLeads = [...stat.leadDays].sort((a, b) => a - b);
      const mid = sortedLeads[Math.floor(sortedLeads.length / 2)] || 2;
      return {
        key,
        label: stat.label,
        category: stat.category,
        cycleHits: stat.cycles.size,
        cyclesAnalyzed,
        medianLeadDays: mid,
        matchedNow: activeKeys.has(key),
      };
    })
    .filter((c) => c.cycleHits >= minHits)
    .sort((a, b) => b.cycleHits - a.cycleHits || a.medianLeadDays - b.medianLeadDays)
    .slice(0, 4);

  const matchedCues = cues.filter((c) => c.matchedNow);

  let activeSignalMessage: string | null = null;
  const inPrePeriodRange =
    snapshot.phase !== 'menstrual' &&
    (snapshot.daysUntilNextPeriod === null || snapshot.daysUntilNextPeriod <= 6);

  if (inPrePeriodRange && cyclesAnalyzed >= 1 && (matchedCues.length >= 2 || (matchedCues.length === 1 && snapshot.daysUntilNextPeriod !== null && snapshot.daysUntilNextPeriod <= 4))) {
    const names = matchedCues.map((c) => c.label).slice(0, 3).join(' + ');
    const avgLead = Math.round(mean(matchedCues.map((c) => c.medianLeadDays)));
    activeSignalMessage = `Your body's early-warning cues (${names}) appeared — historically these show up ~${avgLead} ${avgLead === 1 ? 'day' : 'days'} before your period.`;
  }

  return {
    cyclesAnalyzed,
    cues,
    matchedCues,
    activeSignalMessage,
  };
}

