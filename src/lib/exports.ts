import { addDays, format, parseISO } from 'date-fns';
import { computeCycles, CycleSnapshot } from './analytics';
import { CycleRecord, DailyLog, MedicationItem, ReminderItem, UserProfile } from '../types/health';

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function csvCell(val: unknown): string {
  if (val === undefined || val === null) return '';
  const str = Array.isArray(val) ? val.join('; ') : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCyclesCsv(cycles: CycleRecord[], defaultPeriodLength = 5): void {
  const computed = computeCycles(cycles, defaultPeriodLength);
  const headers = [
    'Start Date',
    'End Date',
    'Cycle Length (days)',
    'Period Bleed (days)',
    'Overall Flow',
    'Peak Pain (0-10)',
    'Hardest Day',
    'Est. Ovulation',
    'Triggers',
    'Remedies Used',
    'Remedy Effectiveness (1-5)',
    'Notes',
  ];
  const rows = computed.map((c) => [
    c.startDate,
    c.endDate || '',
    c.cycleLength ?? '',
    c.computedPeriodLength,
    c.overallFlow,
    c.peakPain,
    c.hardestDay ?? '',
    c.ovulationDate || '',
    c.triggers || [],
    c.remedies || [],
    c.remedyEffectiveness ?? '',
    c.notes || '',
  ]);
  const csv = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n');
  triggerDownload(`thuli-cycles-${format(new Date(), 'yyyy-MM-dd')}.csv`, csv, 'text/csv;charset=utf-8;');
}

export function downloadDailyLogsCsv(dailyLogs: Record<string, DailyLog>): void {
  const headers = [
    'Date',
    'Flow',
    'Flow Color',
    'Clots',
    'Pain (0-10)',
    'Pain Locations',
    'Symptoms',
    'Moods',
    'Energy (1-5)',
    'Stress (1-5)',
    'Sleep Hours',
    'Sleep Quality (1-5)',
    'Water (ml)',
    'Exercise',
    'Exercise Min',
    'Caffeine Cups',
    'BBT (C)',
    'Cervical Mucus',
    'LH Test',
    'Intimacy',
    'Libido (1-5)',
    'Skin',
    'Cravings',
    'Digestion',
    'Notes',
  ];
  const rows = Object.values(dailyLogs)
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
    .map((l) => [
      l.dateKey,
      l.flow,
      l.flowColor || '',
      l.clots ? 'Yes' : 'No',
      l.painLevel,
      l.painLocations || [],
      l.symptoms || [],
      l.moods || [],
      l.energy,
      l.stress,
      l.sleepHours ?? '',
      l.sleepQuality ?? '',
      l.waterMl ?? '',
      l.exerciseType || '',
      l.exerciseMinutes ?? '',
      l.caffeineCups ?? '',
      l.bbtC ?? '',
      l.cervicalMucus || '',
      l.lhTest || '',
      l.intimacy || '',
      l.libido ?? '',
      l.skin || '',
      l.cravings || [],
      l.digestion || [],
      l.notes || '',
    ]);
  const csv = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n');
  triggerDownload(`thuli-daily-logs-${format(new Date(), 'yyyy-MM-dd')}.csv`, csv, 'text/csv;charset=utf-8;');
}

export function downloadJsonBackup(payload: {
  profile: UserProfile;
  cycles: CycleRecord[];
  dailyLogs: Record<string, DailyLog>;
  medications: MedicationItem[];
  reminders: ReminderItem[];
}): void {
  triggerDownload(
    `thuli-backup-${format(new Date(), 'yyyy-MM-dd')}.json`,
    JSON.stringify({ exportedAt: new Date().toISOString(), ...payload }, null, 2),
    'application/json',
  );
}

/**
 * Generates an RFC-5545 .ics calendar file containing the next 3 predicted
 * periods with a gentle 2-day advance reminder for Apple/Google Calendar.
 */
export function downloadForecastIcs(snapshot: CycleSnapshot, displayName: string): boolean {
  if (snapshot.futureCycles.length === 0) return false;

  const stamp = format(new Date(), "yyyyMMdd'T'HHmmss'Z'");
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Thuli//Cycle Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:Thuli (${displayName || 'Cycle'})`,
  ];

  snapshot.futureCycles.forEach((fc) => {
    const startCompact = fc.startDate.replace(/-/g, '');
    // DTEND for all-day ICS events is exclusive (+1 day after endDate)
    const endExclusive = format(addDays(parseISO(fc.endDate), 1), 'yyyyMMdd');
    lines.push(
      'BEGIN:VEVENT',
      `UID:thuli-period-${fc.index}-${startCompact}@thuli.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${startCompact}`,
      `DTEND;VALUE=DATE:${endExclusive}`,
      'SUMMARY:Thuli — Period expected',
      `DESCRIPTION:Estimated cycle start window (avg ${snapshot.avgCycleLength}d cycle, ${snapshot.avgPeriodLength}d bleed). Time for your calm monthly check-up in Thuli.`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:Period expected in 2 days — prep comfort kit & tea.',
      'TRIGGER:-P2D',
      'END:VALARM',
      'END:VEVENT',
    );
  });

  lines.push('END:VCALENDAR');
  triggerDownload(
    `thuli-upcoming-periods-${format(new Date(), 'yyyy-MM-dd')}.ics`,
    lines.join('\r\n'),
    'text/calendar;charset=utf-8;',
  );
  return true;
}
