import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Printer, Save } from 'lucide-react';
import { buildBbtSeries, buildClinicalReport, computeBbtAnalysis, computeCycles } from '../lib/analytics';
import { CycleRecord, DailyLog, MedicationItem, UserProfile } from '../types/health';

interface ReportViewProps {
  profile: UserProfile;
  cycles: CycleRecord[];
  dailyLogs: Record<string, DailyLog>;
  medications: MedicationItem[];
  onSaveDoctorQuestions: (questions: string) => Promise<void>;
}

export function ReportView({
  profile,
  cycles,
  dailyLogs,
  medications,
  onSaveDoctorQuestions,
}: ReportViewProps) {
  const [months, setMonths] = useState<3 | 6 | 12>(6);
  const [questions, setQuestions] = useState(profile.doctorQuestions || '');
  const [savingNotes, setSavingNotes] = useState(false);

  const report = useMemo(
    () => buildClinicalReport(months, cycles, Object.values(dailyLogs), profile),
    [months, cycles, dailyLogs, profile],
  );

  const bbtAnalysis = useMemo(() => {
    const computed = computeCycles(cycles, profile.typicalPeriodLength || 5);
    const bbtSeries = buildBbtSeries(
      Object.values(dailyLogs),
      profile.preferredTempUnit,
      computed,
      report.avgCycleLength,
      report.avgPeriodLength,
      profile.lastPeriodStartDate,
    );
    return computeBbtAnalysis(bbtSeries, computed, profile.preferredTempUnit);
  }, [cycles, dailyLogs, profile, report.avgCycleLength, report.avgPeriodLength]);

  const activeMeds = medications.filter((m) => m.active);

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    try {
      await onSaveDoctorQuestions(questions.trim().slice(0, 1500));
    } finally {
      setSavingNotes(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Screen-only toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <p className="text-xs text-[#6B5F56]">OB/GYN visit preparation</p>
          <h1 className="font-display text-3xl sm:text-4xl text-[#2B2420] mt-1">
            Health summary report
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-[#F3ECE3] rounded-lg">
            {([3, 6, 12] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMonths(m)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium min-h-[36px] ${
                  months === m ? 'bg-white text-[#2B2420] shadow-xs' : 'text-[#6B5F56]'
                }`}
              >
                {m} Months
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2B2420] text-white text-sm font-medium hover:bg-[#3F3631] min-h-[42px] whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Printable Clinical-Editorial Sheet */}
      <article className="bg-white border border-[#E8DFD5] rounded-2xl p-6 sm:p-10 space-y-8 print-clean">
        {/* Letterhead */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#2B2420]/15">
          <div>
            <p className="font-display text-3xl text-[#2B2420]">
              Thuli <span className="font-tamil text-xl text-[#B85D6E] font-normal">துளி</span>
            </p>
            <p className="text-xs text-[#6B5F56] mt-1">Menstrual &amp; General Health Summary for Clinical Review</p>
          </div>
          <div className="text-left sm:text-right text-xs text-[#6B5F56] space-y-0.5 font-mono-nums">
            <p className="text-sm font-sans font-semibold text-[#2B2420]">{profile.displayName}</p>
            <p>
              Range: {format(parseISO(report.fromDate), 'MMM d, yyyy')} – {format(parseISO(report.toDate), 'MMM d, yyyy')}
            </p>
            <p>Generated: {format(new Date(), 'MMM d, yyyy')}</p>
          </div>
        </header>

        {/* Key Metrics Row */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-5 print-break-avoid">
          <div>
            <p className="text-xs text-[#6B5F56]">Average cycle length</p>
            <p className="font-mono-nums text-2xl font-semibold text-[#2B2420] mt-0.5">{report.avgCycleLength} days</p>
            <p className="text-[11px] text-[#6B5F56] font-mono-nums">
              {report.minCycleLength && report.maxCycleLength
                ? `Range ${report.minCycleLength}–${report.maxCycleLength}d (±${report.stdDevCycleLength}d)`
                : 'Based on intake baseline'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#6B5F56]">Average period bleed</p>
            <p className="font-mono-nums text-2xl font-semibold text-[#2B2420] mt-0.5">{report.avgPeriodLength} days</p>
            <p className="text-[11px] text-[#6B5F56] font-mono-nums">
              {report.heavyBleedingDays} heavy · {report.spottingDays} spotting days
            </p>
          </div>
          <div>
            <p className="text-xs text-[#6B5F56]">Pain (0–10)</p>
            <p className="font-mono-nums text-2xl font-semibold text-[#2B2420] mt-0.5">
              Avg {report.avgPain}
            </p>
            <p className="text-[11px] text-[#6B5F56] font-mono-nums">Peak {report.peakPain}/10</p>
          </div>
          <div>
            <p className="text-xs text-[#6B5F56]">Lifestyle averages</p>
            <p className="font-mono-nums text-2xl font-semibold text-[#2B2420] mt-0.5">
              {report.avgSleep ? `${report.avgSleep}h` : '—'}
            </p>
            <p className="text-[11px] text-[#6B5F56] font-mono-nums">
              Stress {report.avgStress}/5 · {report.loggedDayCount} logs
            </p>
          </div>
        </section>

        {/* Notable Clinical Observations */}
        {report.flags.length > 0 && (
          <section className="p-5 rounded-xl bg-[#FAF6F1] border border-[#E8DFD5] space-y-2 print-break-avoid">
            <h2 className="font-display text-lg text-[#2B2420]">Notable observations</h2>
            <ul className="space-y-1.5 text-sm text-[#2B2420]">
              {report.flags.map((flag, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span
                    className={`text-xs font-semibold shrink-0 mt-0.5 ${
                      flag.severity === 'attention' ? 'text-[#964555]' : 'text-[#4E6E5B]'
                    }`}
                  >
                    {flag.severity === 'attention' ? 'Flag:' : 'Note:'}
                  </span>
                  <span>{flag.text}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Automated Pattern Highlights */}
        {report.topSymptoms.length > 0 && (
          <section className="p-4 rounded-xl bg-[#F2ECF1]/65 border border-[#D9CBD8] space-y-1 print-break-avoid">
            <p className="text-xs font-semibold text-[#6E506B]">Pattern highlight</p>
            <p className="text-xs text-[#2B2420] leading-relaxed">
              Most recurring symptom over the last {months} months:{' '}
              <strong>{report.topSymptoms[0].name}</strong> ({report.topSymptoms[0].pct}% of logged days).
              {report.topSymptoms[1] ? ` Followed by ${report.topSymptoms[1].name} (${report.topSymptoms[1].pct}%).` : ''}
            </p>
          </section>
        )}

        {/* Medical Baseline & Active Medications */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 border-t border-[#EFE7DD] print-break-avoid">
          <div className="space-y-3 text-sm">
            <h2 className="font-display text-lg text-[#2B2420]">Baseline &amp; medical context</h2>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-4 border-b border-[#F3ECE3] pb-1.5">
                <dt className="text-[#6B5F56]">Contraception</dt>
                <dd className="text-[#2B2420] font-medium text-right">
                  {profile.contraceptionMethod || 'None'}
                  {profile.contraceptionStartDate ? ` (since ${profile.contraceptionStartDate})` : ''}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#F3ECE3] pb-1.5">
                <dt className="text-[#6B5F56]">Reported conditions</dt>
                <dd className="text-[#2B2420] font-medium text-right">
                  {profile.medicalConditions?.length ? profile.medicalConditions.join(', ') : 'None reported'}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#F3ECE3] pb-1.5">
                <dt className="text-[#6B5F56]">Allergies</dt>
                <dd className="text-[#2B2420] font-medium text-right">{profile.allergies || 'None reported'}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#F3ECE3] pb-1.5">
                <dt className="text-[#6B5F56]">Spotting / clots baseline</dt>
                <dd className="text-[#2B2420] font-medium text-right capitalize">
                  {profile.spottingBetweenPeriods || 'never'} spotting · {profile.passesClots || 'never'} clots
                </dd>
              </div>
              {profile.trackingGoals && profile.trackingGoals.length > 0 && (
                <div className="flex justify-between gap-4 border-b border-[#F3ECE3] pb-1.5">
                  <dt className="text-[#6B5F56]">Care focus modes</dt>
                  <dd className="text-[#2B2420] font-medium text-right">
                    {profile.trackingGoals.join(' · ')}
                  </dd>
                </div>
              )}
              {bbtAnalysis.coverlineDisplay !== null && (
                <div className="flex justify-between gap-4 border-b border-[#F3ECE3] pb-1.5">
                  <dt className="text-[#6B5F56]">BBT thermal shift (3-over-6)</dt>
                  <dd className="text-[#2B2420] font-medium font-mono-nums text-right">
                    Coverline {bbtAnalysis.coverlineDisplay}°{profile.preferredTempUnit}
                    {bbtAnalysis.confirmedOvulationDate ? ` · Shift ${bbtAnalysis.confirmedOvulationDate}` : ''}
                    {bbtAnalysis.lutealLengthDays !== null ? ` · Luteal ${bbtAnalysis.lutealLengthDays}d` : ''}
                  </dd>
                </div>
              )}
              {profile.obgynNotes && (
                <div className="pt-1">
                  <dt className="text-[#6B5F56] mb-0.5">Clinical history note</dt>
                  <dd className="text-[#2B2420] leading-relaxed">{profile.obgynNotes}</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="space-y-3 text-sm">
            <h2 className="font-display text-lg text-[#2B2420]">Active medications &amp; supplements</h2>
            {activeMeds.length === 0 ? (
              <p className="text-xs text-[#6B5F56]">No active medications or supplements recorded.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {activeMeds.map((med) => (
                  <li key={med.id} className="border-b border-[#F3ECE3] pb-2 last:border-b-0">
                    <p className="font-medium text-[#2B2420]">
                      {med.name} {med.dosage ? `· ${med.dosage}` : ''}
                    </p>
                    <p className="text-[#6B5F56] capitalize">
                      {med.category} · {med.frequency}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Top Symptoms Table */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-[#EFE7DD] print-break-avoid">
          <div>
            <h2 className="font-display text-lg text-[#2B2420] mb-3">Most frequent symptoms</h2>
            {report.topSymptoms.length === 0 ? (
              <p className="text-xs text-[#6B5F56]">No symptom entries logged in this window.</p>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#EFE7DD] text-[#6B5F56]">
                    <th className="text-left font-medium py-1.5">Symptom</th>
                    <th className="text-right font-medium py-1.5">Days</th>
                    <th className="text-right font-medium py-1.5">% of logs</th>
                  </tr>
                </thead>
                <tbody>
                  {report.topSymptoms.map((s) => (
                    <tr key={s.name} className="border-b border-[#F3ECE3] last:border-b-0">
                      <td className="py-1.5 text-[#2B2420]">{s.name}</td>
                      <td className="py-1.5 text-right font-mono-nums text-[#2B2420]">{s.count}</td>
                      <td className="py-1.5 text-right font-mono-nums text-[#6B5F56]">{s.pct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div>
            <h2 className="font-display text-lg text-[#2B2420] mb-3">Cycle log ({report.cycleCount} cycles)</h2>
            {report.cycles.length === 0 ? (
              <p className="text-xs text-[#6B5F56]">No cycles recorded in this window.</p>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#EFE7DD] text-[#6B5F56]">
                    <th className="text-left font-medium py-1.5">Start</th>
                    <th className="text-right font-medium py-1.5">Length</th>
                    <th className="text-right font-medium py-1.5">Bleed</th>
                    <th className="text-right font-medium py-1.5">Pain</th>
                  </tr>
                </thead>
                <tbody>
                  {report.cycles.slice().reverse().map((c) => (
                    <tr key={c.id} className="border-b border-[#F3ECE3] last:border-b-0">
                      <td className="py-1.5 font-mono-nums text-[#2B2420]">{c.startDate}</td>
                      <td className="py-1.5 text-right font-mono-nums text-[#2B2420]">
                        {c.cycleLength ? `${c.cycleLength}d` : '—'}
                      </td>
                      <td className="py-1.5 text-right font-mono-nums text-[#2B2420]">{c.computedPeriodLength}d</td>
                      <td className="py-1.5 text-right font-mono-nums text-[#6B5F56]">{c.peakPain}/10</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Questions to discuss with doctor */}
        <section className="pt-4 border-t border-[#EFE7DD] print-break-avoid">
          <div className="flex items-center justify-between gap-4 mb-2">
            <h2 className="font-display text-lg text-[#2B2420]">Questions for my doctor</h2>
            <button
              type="button"
              onClick={handleSaveNotes}
              disabled={savingNotes}
              className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCD2C7] text-xs font-medium text-[#2B2420] hover:bg-[#FAF6F1] disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {savingNotes ? 'Saving...' : 'Save notes'}
            </button>
          </div>
          <textarea
            rows={4}
            maxLength={1500}
            value={questions}
            onChange={(e) => setQuestions(e.target.value)}
            placeholder="Write questions about pain management, supplements, lab checks, or cycle shifts to bring to your appointment..."
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] text-sm leading-relaxed focus:border-[#B85D6E] focus:outline-none print:border-none print:p-0 print:resize-none"
          />
        </section>

        <footer className="pt-4 border-t border-[#EFE7DD] text-[11px] text-[#6B5F56] leading-relaxed">
          Informational self-tracking summary generated from user-entered records. Thuli does not provide medical diagnoses or replace professional clinical evaluation.
        </footer>
      </article>
    </div>
  );
}
