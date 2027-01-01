import { useState } from 'react';
import { format } from 'date-fns';
import { ArrowLeft, ArrowRight, Check, Plus, Trash2, X } from 'lucide-react';
import {
  CONTRACEPTION_OPTIONS,
  MEDICAL_CONDITIONS,
  OVULATION_SIGNS,
  PAIN_LOCATIONS,
  TRACKING_GOALS,
  UserProfile,
} from '../types/health';
import { cToF, fToC } from '../lib/analytics';

interface IntakeWizardProps {
  initialProfile: UserProfile;
  existingCycleStarts: string[];
  onComplete: (profile: UserProfile, extraPastPeriodDates: string[]) => Promise<void>;
  onCancel?: () => void;
  saving?: boolean;
  isModal?: boolean;
}

const STEPS = [
  { num: 1, title: 'Cycle history & flow', short: 'Cycle' },
  { num: 2, title: 'Pain, symptoms & mood', short: 'Pain & Mood' },
  { num: 3, title: 'Sleep, water & stress', short: 'Lifestyle' },
  { num: 4, title: 'Medical & birth control', short: 'Medical' },
  { num: 5, title: 'Ovulation & BBT signs', short: 'Fertility' },
  { num: 6, title: 'Skin, cravings & digestion', short: 'Body' },
];

export function IntakeWizard({
  initialProfile,
  existingCycleStarts,
  onComplete,
  onCancel,
  saving = false,
  isModal = false,
}: IntakeWizardProps) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<UserProfile>({
    ...initialProfile,
    typicalPainLocations: initialProfile.typicalPainLocations || [],
    trackingGoals: initialProfile.trackingGoals || [],
    medicalConditions: initialProfile.medicalConditions || [],
    usualOvulationSigns: initialProfile.usualOvulationSigns || [],
    ovulationTrackingEnabled: initialProfile.ovulationTrackingEnabled ?? true,
    dailyWaterGoalMl: initialProfile.dailyWaterGoalMl ?? 2200,
    baselineSleepHours: initialProfile.baselineSleepHours ?? 7.5,
    baselineSleepQuality: initialProfile.baselineSleepQuality ?? 3,
    baselineStressLevel: initialProfile.baselineStressLevel ?? 3,
    baselinePainLevel: initialProfile.baselinePainLevel ?? 4,
    pmsLeadDays: initialProfile.pmsLeadDays ?? 5,
    spottingBetweenPeriods: initialProfile.spottingBetweenPeriods ?? 'never',
    passesClots: initialProfile.passesClots ?? 'small',
    exerciseFrequency: initialProfile.exerciseFrequency ?? '3-4x',
  });

  const [pastDates, setPastDates] = useState<string[]>(() =>
    existingCycleStarts.length > 0 ? [] : [],
  );
  const [newPastDate, setNewPastDate] = useState('');
  const [bbtInput, setBbtInput] = useState(() => {
    if (!initialProfile.baselineBbtC) return '';
    return initialProfile.preferredTempUnit === 'F'
      ? cToF(initialProfile.baselineBbtC).toFixed(2)
      : initialProfile.baselineBbtC.toFixed(2);
  });

  const toggleInArray = (field: 'typicalPainLocations' | 'trackingGoals' | 'medicalConditions' | 'usualOvulationSigns', value: string) => {
    setDraft((prev) => {
      const list = prev[field] || [];
      if (field === 'medicalConditions' && value === 'None diagnosed') {
        return { ...prev, medicalConditions: list.includes(value) ? [] : ['None diagnosed'] };
      }
      const cleaned = field === 'medicalConditions' ? list.filter((i) => i !== 'None diagnosed') : list;
      const next = cleaned.includes(value)
        ? cleaned.filter((i) => i !== value)
        : [...cleaned, value];
      return { ...prev, [field]: next };
    });
  };

  const addPastDate = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(newPastDate)) return;
    if (pastDates.includes(newPastDate) || existingCycleStarts.includes(newPastDate)) return;
    setPastDates((prev) => [...prev, newPastDate].sort());
    setNewPastDate('');
  };

  const handleFinish = async () => {
    let bbtC: number | undefined = draft.baselineBbtC;
    const parsedBbt = parseFloat(bbtInput);
    if (!Number.isNaN(parsedBbt)) {
      bbtC = draft.preferredTempUnit === 'F' ? Number(fToC(parsedBbt).toFixed(2)) : Number(parsedBbt.toFixed(2));
      if (bbtC < 34 || bbtC > 41) bbtC = undefined;
    } else {
      bbtC = undefined;
    }
    const allPast = Array.from(
      new Set([
        ...pastDates,
        ...(draft.lastPeriodStartDate ? [draft.lastPeriodStartDate] : []),
      ]),
    ).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));

    await onComplete(
      {
        ...draft,
        baselineBbtC: bbtC,
        onboardingCompleted: true,
      },
      allPast,
    );
  };

  const progressPct = Math.round(((step + 1) / STEPS.length) * 100);
  const current = STEPS[step];

  return (
    <div
      className={
        isModal
          ? 'fixed inset-0 z-50 bg-[#2B2420]/40 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-6'
          : 'min-h-screen bg-[#FAF6F1] flex flex-col items-center justify-center p-4 sm:p-8'
      }
    >
      <div
        className={`w-full max-w-2xl bg-white border border-[#E8DFD5] flex flex-col animate-sheet-up ${
          isModal ? 'rounded-t-3xl md:rounded-2xl max-h-[92vh]' : 'rounded-2xl'
        }`}
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-[#EFE7DD]">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <p className="text-xs text-[#6B5F56] font-mono-nums">
                Step {current.num} of {STEPS.length} · {current.short}
              </p>
              <h2 className="font-display text-2xl sm:text-[1.7rem] text-[#2B2420] leading-tight mt-0.5">
                {current.title}
              </h2>
            </div>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                aria-label="Close questionnaire"
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#6B5F56] hover:bg-[#F3ECE3] hover:text-[#2B2420] transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Minimal progress rail */}
          <div className="w-full h-1.5 bg-[#F3ECE3] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#B85D6E] transition-all duration-200 rounded-full"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Step jump buttons */}
          <div className="flex items-center gap-1.5 mt-3 overflow-x-auto no-scrollbar">
            {STEPS.map((s, idx) => (
              <button
                key={s.num}
                type="button"
                onClick={() => setStep(idx)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  idx === step
                    ? 'bg-[#F9EBEF] text-[#964555]'
                    : idx < step
                    ? 'text-[#4E6E5B] hover:bg-[#EAF1EC]'
                    : 'text-[#6B5F56] hover:bg-[#F3ECE3]'
                }`}
              >
                {s.num}. {s.short}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Step Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {step === 0 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">First name or nickname</span>
                  <input
                    type="text"
                    maxLength={80}
                    value={draft.displayName}
                    onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
                    placeholder="e.g. Maya"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-[#FAF6F1]/50 text-sm focus:bg-white focus:border-[#B85D6E] focus:outline-none min-h-[44px]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Most recent period start date</span>
                  <input
                    type="date"
                    max={format(new Date(), 'yyyy-MM-dd')}
                    value={draft.lastPeriodStartDate || ''}
                    onChange={(e) => setDraft({ ...draft, lastPeriodStartDate: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-[#FAF6F1]/50 text-sm font-mono-nums focus:bg-white focus:border-[#B85D6E] focus:outline-none min-h-[44px]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Typical cycle length (days)</span>
                  <input
                    type="number"
                    min={15}
                    max={90}
                    value={draft.typicalCycleLength}
                    onChange={(e) => setDraft({ ...draft, typicalCycleLength: Number(e.target.value) || 28 })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-[#FAF6F1]/50 text-sm font-mono-nums focus:bg-white focus:border-[#B85D6E] focus:outline-none min-h-[44px]"
                  />
                  <span className="text-[11px] text-[#6B5F56] mt-1 block">Typical range: 21–35 days</span>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Typical period length (days)</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={draft.typicalPeriodLength}
                    onChange={(e) => setDraft({ ...draft, typicalPeriodLength: Number(e.target.value) || 5 })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-[#FAF6F1]/50 text-sm font-mono-nums focus:bg-white focus:border-[#B85D6E] focus:outline-none min-h-[44px]"
                  />
                  <span className="text-[11px] text-[#6B5F56] mt-1 block">Typical range: 2–7 days</span>
                </label>
              </div>

              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2">How predictable are your cycles?</span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'very-regular', label: 'Very regular (±1–2d)' },
                    { id: 'mostly-regular', label: 'Mostly regular (±3–4d)' },
                    { id: 'somewhat-irregular', label: 'Varies (±5–7d)' },
                    { id: 'very-irregular', label: 'Irregular (7d+)' },
                    { id: 'unsure', label: 'Not sure yet' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft({ ...draft, cycleRegularity: opt.id as UserProfile['cycleRegularity'] })}
                      className={`px-3 py-2.5 rounded-lg border text-xs font-medium text-left transition-colors min-h-[44px] ${
                        draft.cycleRegularity === opt.id
                          ? 'bg-[#F9EBEF] border-[#B85D6E] text-[#964555]'
                          : 'bg-white border-[#E8DFD5] text-[#2B2420] hover:bg-[#FAF6F1]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Typical flow</span>
                  <select
                    value={draft.typicalFlow}
                    onChange={(e) => setDraft({ ...draft, typicalFlow: e.target.value as UserProfile['typicalFlow'] })}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm min-h-[44px]"
                  >
                    <option value="light">Light</option>
                    <option value="moderate">Moderate</option>
                    <option value="heavy">Heavy</option>
                    <option value="varies">Varies by cycle</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Spotting between periods</span>
                  <select
                    value={draft.spottingBetweenPeriods || 'never'}
                    onChange={(e) => setDraft({ ...draft, spottingBetweenPeriods: e.target.value as UserProfile['spottingBetweenPeriods'] })}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm min-h-[44px]"
                  >
                    <option value="never">Never</option>
                    <option value="rarely">Rarely</option>
                    <option value="sometimes">Sometimes</option>
                    <option value="often">Often</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Blood clots</span>
                  <select
                    value={draft.passesClots || 'never'}
                    onChange={(e) => setDraft({ ...draft, passesClots: e.target.value as UserProfile['passesClots'] })}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm min-h-[44px]"
                  >
                    <option value="never">Never</option>
                    <option value="small">Small / occasional</option>
                    <option value="moderate">Moderate</option>
                    <option value="large">Large / frequent</option>
                  </select>
                </label>
              </div>

              <div className="pt-3 border-t border-[#EFE7DD]">
                <span className="text-xs font-medium text-[#2B2420] block mb-1">
                  Add past period start dates (optional)
                </span>
                <p className="text-xs text-[#6B5F56] mb-3">
                  Adding 2–6 past start dates unlocks cycle variation stats and trend charts right away.
                </p>
                <div className="flex gap-2">
                  <input
                    type="date"
                    max={format(new Date(), 'yyyy-MM-dd')}
                    value={newPastDate}
                    onChange={(e) => setNewPastDate(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg border border-[#DCD2C7] bg-white text-sm font-mono-nums min-h-[44px]"
                  />
                  <button
                    type="button"
                    onClick={addPastDate}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F3ECE3] text-[#2B2420] text-sm font-medium hover:bg-[#E8DFD5] transition-colors min-h-[44px] whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    Add
                  </button>
                </div>
                {pastDates.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {pastDates.map((d) => (
                      <span
                        key={d}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FAF6F1] border border-[#E8DFD5] text-xs font-mono-nums text-[#2B2420]"
                      >
                        {d}
                        <button
                          type="button"
                          onClick={() => setPastDates((p) => p.filter((x) => x !== d))}
                          aria-label={`Remove ${d}`}
                          className="text-[#6B5F56] hover:text-[#964555]"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-[#2B2420]">Typical peak period pain (0–10)</span>
                  <span className="font-mono-nums text-sm font-medium text-[#B85D6E]">
                    {draft.baselinePainLevel ?? 4} / 10
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={10}
                  value={draft.baselinePainLevel ?? 4}
                  onChange={(e) => setDraft({ ...draft, baselinePainLevel: Number(e.target.value) })}
                  className="w-full accent-[#B85D6E]"
                />
                <div className="flex justify-between text-[11px] text-[#6B5F56] mt-1">
                  <span>0 · None</span>
                  <span>5 · Moderate</span>
                  <span>10 · Severe</span>
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2">Where do you usually feel discomfort?</span>
                <div className="flex flex-wrap gap-2">
                  {PAIN_LOCATIONS.map((loc) => {
                    const active = (draft.typicalPainLocations || []).includes(loc);
                    return (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => toggleInArray('typicalPainLocations', loc)}
                        className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors min-h-[40px] ${
                          active
                            ? 'bg-[#F9EBEF] border-[#B85D6E] text-[#964555]'
                            : 'bg-white border-[#E8DFD5] text-[#2B2420] hover:bg-[#FAF6F1]'
                        }`}
                      >
                        {loc}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block max-w-xs">
                <span className="text-xs font-medium text-[#2B2420] block mb-1.5">
                  How many days before bleeding do PMS symptoms usually start?
                </span>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={draft.pmsLeadDays ?? 5}
                  onChange={(e) => setDraft({ ...draft, pmsLeadDays: Number(e.target.value) || 0 })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm font-mono-nums min-h-[44px]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#2B2420] block mb-1.5">
                  Describe any recurring mood or energy shifts across your cycle
                </span>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={draft.baselineMoodShifts || ''}
                  onChange={(e) => setDraft({ ...draft, baselineMoodShifts: e.target.value })}
                  placeholder="e.g. High focus right after period; more sensitive and tired 4 days before bleeding."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm focus:border-[#B85D6E] focus:outline-none"
                />
              </label>
            </>
          )}

          {step === 2 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Average sleep per night (hours)</span>
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={24}
                    value={draft.baselineSleepHours ?? 7.5}
                    onChange={(e) => setDraft({ ...draft, baselineSleepHours: Number(e.target.value) || 7 })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm font-mono-nums min-h-[44px]"
                  />
                </label>
                <div>
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Typical sleep quality (1–5)</span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setDraft({ ...draft, baselineSleepQuality: n })}
                        className={`rounded-lg border text-sm font-mono-nums min-h-[44px] transition-colors ${
                          (draft.baselineSleepQuality ?? 3) === n
                            ? 'bg-[#EAF1EC] border-[#4E6E5B] text-[#2F4A3A] font-medium'
                            : 'bg-white border-[#E8DFD5] text-[#6B5F56] hover:bg-[#FAF6F1]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">
                    Daily water goal ({draft.preferredWaterUnit})
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={250}
                      max={8000}
                      step={100}
                      value={draft.dailyWaterGoalMl ?? 2200}
                      onChange={(e) => setDraft({ ...draft, dailyWaterGoalMl: Number(e.target.value) || 2000 })}
                      className="flex-1 px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm font-mono-nums min-h-[44px]"
                    />
                    <span className="inline-flex items-center px-3 text-xs text-[#6B5F56] border border-[#E8DFD5] rounded-lg bg-[#FAF6F1]">
                      ml
                    </span>
                  </div>
                </label>

                <div>
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Average stress level (1–5)</span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setDraft({ ...draft, baselineStressLevel: n })}
                        className={`rounded-lg border text-sm font-mono-nums min-h-[44px] transition-colors ${
                          (draft.baselineStressLevel ?? 3) === n
                            ? 'bg-[#F7EFE5] border-[#A8743E] text-[#7A5127] font-medium'
                            : 'bg-white border-[#E8DFD5] text-[#6B5F56] hover:bg-[#FAF6F1]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2">Typical exercise frequency</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'rarely', label: 'Rarely / gentle walks' },
                    { id: '1-2x', label: '1–2× per week' },
                    { id: '3-4x', label: '3–4× per week' },
                    { id: '5+x', label: '5+× per week' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft({ ...draft, exerciseFrequency: opt.id as UserProfile['exerciseFrequency'] })}
                      className={`px-3 py-2.5 rounded-lg border text-xs font-medium transition-colors min-h-[44px] ${
                        draft.exerciseFrequency === opt.id
                          ? 'bg-[#EAF1EC] border-[#4E6E5B] text-[#2F4A3A]'
                          : 'bg-white border-[#E8DFD5] text-[#2B2420] hover:bg-[#FAF6F1]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Caffeine &amp; alcohol habits</span>
                <input
                  type="text"
                  maxLength={80}
                  value={draft.caffeineHabits || ''}
                  onChange={(e) => setDraft({ ...draft, caffeineHabits: e.target.value })}
                  placeholder="e.g. 1 coffee in the morning, matcha occasionally"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm min-h-[44px]"
                />
              </label>
            </>
          )}

          {step === 3 && (
            <>
              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2">What matters most to track?</span>
                <div className="flex flex-wrap gap-2">
                  {TRACKING_GOALS.map((g) => {
                    const active = (draft.trackingGoals || []).includes(g);
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => toggleInArray('trackingGoals', g)}
                        className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors min-h-[40px] ${
                          active
                            ? 'bg-[#EAF1EC] border-[#4E6E5B] text-[#2F4A3A]'
                            : 'bg-white border-[#E8DFD5] text-[#2B2420] hover:bg-[#FAF6F1]'
                        }`}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Current contraception method</span>
                  <select
                    value={draft.contraceptionMethod || 'None'}
                    onChange={(e) => setDraft({ ...draft, contraceptionMethod: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm min-h-[44px]"
                  >
                    {CONTRACEPTION_OPTIONS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Started around (optional)</span>
                  <input
                    type="date"
                    max={format(new Date(), 'yyyy-MM-dd')}
                    value={draft.contraceptionStartDate || ''}
                    onChange={(e) => setDraft({ ...draft, contraceptionStartDate: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm font-mono-nums min-h-[44px]"
                  />
                </label>
              </div>

              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2">
                  Diagnosed or suspected health conditions (shown on doctor report)
                </span>
                <div className="flex flex-wrap gap-2">
                  {MEDICAL_CONDITIONS.map((cond) => {
                    const active = (draft.medicalConditions || []).includes(cond);
                    return (
                      <button
                        key={cond}
                        type="button"
                        onClick={() => toggleInArray('medicalConditions', cond)}
                        className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors min-h-[40px] ${
                          active
                            ? 'bg-[#F9EBEF] border-[#B85D6E] text-[#964555]'
                            : 'bg-white border-[#E8DFD5] text-[#2B2420] hover:bg-[#FAF6F1]'
                        }`}
                      >
                        {cond}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Allergies</span>
                <input
                  type="text"
                  maxLength={240}
                  value={draft.allergies || ''}
                  onChange={(e) => setDraft({ ...draft, allergies: e.target.value })}
                  placeholder="e.g. Penicillin, latex, or none known"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm min-h-[44px]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#2B2420] block mb-1.5">OB/GYN context &amp; notes</span>
                <textarea
                  rows={2}
                  maxLength={800}
                  value={draft.obgynNotes || ''}
                  onChange={(e) => setDraft({ ...draft, obgynNotes: e.target.value })}
                  placeholder="Last checkup date, recent lab findings (e.g. ferritin, thyroid, vitamin D), or surgeries."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm focus:border-[#B85D6E] focus:outline-none"
                />
              </label>
            </>
          )}

          {step === 4 && (
            <>
              <div className="flex items-start justify-between gap-4 p-4 rounded-xl bg-[#FAF6F1] border border-[#E8DFD5]">
                <div>
                  <p className="text-sm font-medium text-[#2B2420]">Track ovulation, BBT &amp; cervical mucus</p>
                  <p className="text-xs text-[#6B5F56] mt-0.5">
                    Shows fertile window overlays on your calendar and BBT biphasic temperature curves in Analytics.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(draft.ovulationTrackingEnabled)}
                  onClick={() => setDraft({ ...draft, ovulationTrackingEnabled: !draft.ovulationTrackingEnabled })}
                  className={`w-12 h-7 rounded-full transition-colors p-0.5 shrink-0 ${
                    draft.ovulationTrackingEnabled ? 'bg-[#4E6E5B]' : 'bg-[#D6CBC0]'
                  }`}
                >
                  <span
                    className={`block w-6 h-6 rounded-full bg-white transition-transform ${
                      draft.ovulationTrackingEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Preferred temperature unit</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['C', 'F'] as const).map((unit) => (
                      <button
                        key={unit}
                        type="button"
                        onClick={() => {
                          if (unit !== draft.preferredTempUnit && bbtInput) {
                            const val = parseFloat(bbtInput);
                            if (!Number.isNaN(val)) {
                              setBbtInput(unit === 'F' ? cToF(val).toFixed(2) : fToC(val).toFixed(2));
                            }
                          }
                          setDraft({ ...draft, preferredTempUnit: unit });
                        }}
                        className={`rounded-lg border text-sm font-medium min-h-[44px] transition-colors ${
                          draft.preferredTempUnit === unit
                            ? 'bg-[#F2ECF1] border-[#6E506B] text-[#6E506B]'
                            : 'bg-white border-[#E8DFD5] text-[#6B5F56]'
                        }`}
                      >
                        °{unit} ({unit === 'C' ? 'Celsius' : 'Fahrenheit'})
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">
                    Typical waking BBT baseline (°{draft.preferredTempUnit}, optional)
                  </span>
                  <input
                    type="number"
                    step={0.01}
                    value={bbtInput}
                    onChange={(e) => setBbtInput(e.target.value)}
                    placeholder={draft.preferredTempUnit === 'C' ? '36.25' : '97.25'}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm font-mono-nums min-h-[44px]"
                  />
                </label>
              </div>

              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2">
                  Which ovulation signs do you usually notice?
                </span>
                <div className="flex flex-wrap gap-2">
                  {OVULATION_SIGNS.map((sign) => {
                    const active = (draft.usualOvulationSigns || []).includes(sign);
                    return (
                      <button
                        key={sign}
                        type="button"
                        onClick={() => toggleInArray('usualOvulationSigns', sign)}
                        className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors min-h-[40px] ${
                          active
                            ? 'bg-[#F2ECF1] border-[#6E506B] text-[#563B54]'
                            : 'bg-white border-[#E8DFD5] text-[#2B2420] hover:bg-[#FAF6F1]'
                        }`}
                      >
                        {sign}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {step === 5 && (
            <>
              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Water intake display unit</span>
                <div className="grid grid-cols-2 gap-2 max-w-xs">
                  {(['L', 'oz'] as const).map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => setDraft({ ...draft, preferredWaterUnit: unit })}
                      className={`rounded-lg border text-sm font-medium min-h-[44px] transition-colors ${
                        draft.preferredWaterUnit === unit
                          ? 'bg-[#EAF1EC] border-[#4E6E5B] text-[#2F4A3A]'
                          : 'bg-white border-[#E8DFD5] text-[#6B5F56]'
                      }`}
                    >
                      {unit === 'L' ? 'Liters (L)' : 'Ounces (oz)'}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Typical skin changes across your cycle</span>
                <input
                  type="text"
                  maxLength={240}
                  value={draft.baselineSkinPatterns || ''}
                  onChange={(e) => setDraft({ ...draft, baselineSkinPatterns: e.target.value })}
                  placeholder="e.g. Clear mid-cycle, chin breakouts 3 days before period"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm min-h-[44px]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Typical cravings or appetite shifts</span>
                <input
                  type="text"
                  maxLength={240}
                  value={draft.baselineCravings || ''}
                  onChange={(e) => setDraft({ ...draft, baselineCravings: e.target.value })}
                  placeholder="e.g. Chocolate and salty snacks during luteal week"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm min-h-[44px]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Typical digestive patterns</span>
                <input
                  type="text"
                  maxLength={240}
                  value={draft.baselineDigestion || ''}
                  onChange={(e) => setDraft({ ...draft, baselineDigestion: e.target.value })}
                  placeholder="e.g. Mild bloating right before bleeding starts"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm min-h-[44px]"
                />
              </label>

              <div className="p-4 rounded-xl bg-[#FAF6F1] border border-[#E8DFD5] text-xs text-[#6B5F56] leading-relaxed">
                You can update any of these answers later from <strong className="text-[#2B2420]">Profile &amp; History</strong>. Next, you can add your daily medications/supplements and customize reminders.
              </div>
            </>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-6 py-4 border-t border-[#EFE7DD] flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => (step === 0 ? onCancel?.() : setStep(step - 1))}
            disabled={saving || (step === 0 && !onCancel)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium text-[#6B5F56] hover:text-[#2B2420] hover:bg-[#F3ECE3] transition-colors disabled:opacity-40 min-h-[44px]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{step === 0 ? 'Cancel' : 'Back'}</span>
          </button>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-lg bg-[#B85D6E] text-white text-sm font-medium hover:bg-[#964555] transition-colors min-h-[44px]"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-lg bg-[#4E6E5B] text-white text-sm font-medium hover:bg-[#3E5849] transition-colors disabled:opacity-60 min-h-[44px]"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save profile'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
