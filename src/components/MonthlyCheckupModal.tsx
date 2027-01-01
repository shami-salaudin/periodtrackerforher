import { useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import {
  CRAVING_OPTIONS,
  CycleRecord,
  DailyFlow,
  DailyLog,
  DIGESTION_OPTIONS,
  MOOD_OPTIONS,
  PAIN_LOCATIONS,
  PHYSICAL_SYMPTOMS,
  REMEDY_OPTIONS,
  SkinStatus,
  TRIGGER_OPTIONS,
  TypicalFlow,
} from '../types/health';

interface MonthlyCheckupModalProps {
  ownerId: string;
  defaultPeriodLength: number;
  defaultFlow: TypicalFlow;
  defaultPain: number;
  defaultStartDate?: string;
  onSaveCheckup: (payload: {
    cycle: Omit<CycleRecord, 'createdAt' | 'updatedAt'>;
    dayLogs: Omit<DailyLog, 'createdAt' | 'updatedAt'>[];
  }) => Promise<void>;
  onClose: () => void;
  saving?: boolean;
}

const STEPS = [
  { num: 1, label: 'Period & flow' },
  { num: 2, label: 'Pain & relief' },
  { num: 3, label: 'Month mood' },
  { num: 4, label: 'Triggers & note' },
];

const FLOW_CYCLE: DailyFlow[] = ['spotting', 'light', 'medium', 'heavy'];

export function MonthlyCheckupModal({
  ownerId,
  defaultPeriodLength,
  defaultFlow,
  defaultPain,
  defaultStartDate,
  onSaveCheckup,
  onClose,
  saving = false,
}: MonthlyCheckupModalProps) {
  const [step, setStep] = useState(0);
  const [startDate, setStartDate] = useState(defaultStartDate || format(new Date(), 'yyyy-MM-dd'));
  const [bleedDays, setBleedDays] = useState(Math.min(10, Math.max(2, defaultPeriodLength || 5)));

  const makeInitialFlows = (len: number, overall: TypicalFlow): DailyFlow[] => {
    const mid: DailyFlow = overall === 'heavy' ? 'heavy' : overall === 'light' ? 'light' : 'medium';
    return Array.from({ length: len }, (_, i) => {
      if (i === 0) return overall === 'light' ? 'light' : 'medium';
      if (i === 1) return mid;
      if (i === len - 1 && len >= 4) return 'spotting';
      if (i === len - 2 && len >= 5) return 'light';
      return 'medium';
    });
  };

  const [dayFlows, setDayFlows] = useState<DailyFlow[]>(() =>
    makeInitialFlows(Math.min(10, Math.max(2, defaultPeriodLength || 5)), defaultFlow),
  );
  const [peakPain, setPeakPain] = useState(defaultPain ?? 4);
  const [hardestDay, setHardestDay] = useState(2);
  const [clots, setClots] = useState(false);
  const [painLocations, setPainLocations] = useState<string[]>(['Lower abdomen']);
  const [remedies, setRemedies] = useState<string[]>([]);
  const [remedyEffectiveness, setRemedyEffectiveness] = useState<number>(4);

  // Month-in-review
  const [sleepHours, setSleepHours] = useState(7.5);
  const [sleepQuality, setSleepQuality] = useState(3);
  const [stress, setStress] = useState(3);
  const [energy, setEnergy] = useState(3);
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [moods, setMoods] = useState<string[]>([]);
  const [cravings, setCravings] = useState<string[]>([]);
  const [digestion, setDigestion] = useState<string[]>([]);
  const [skin, setSkin] = useState<SkinStatus>('none');

  // Triggers & note
  const [triggers, setTriggers] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState('');
  const isBusy = saving || submitting;

  const updateBleedDays = (nextLen: number) => {
    const clamped = Math.min(12, Math.max(1, nextLen));
    setBleedDays(clamped);
    setDayFlows((prev) => {
      if (clamped <= prev.length) return prev.slice(0, clamped);
      return [...prev, ...Array.from({ length: clamped - prev.length }, () => 'light' as DailyFlow)];
    });
    if (hardestDay > clamped) setHardestDay(1);
  };

  const toggleArr = (list: string[], val: string, setter: (next: string[]) => void) => {
    setter(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
  };

  const deriveOverallFlow = (): TypicalFlow => {
    if (dayFlows.includes('heavy')) return 'heavy';
    const medCount = dayFlows.filter((f) => f === 'medium').length;
    if (medCount >= 2) return 'moderate';
    return 'light';
  };

  const handleComplete = async () => {
    if (isBusy) return;
    if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      setSaveError('Please go back to Step 1 and select a valid period start date.');
      return;
    }

    setSaveError('');
    setSubmitting(true);
    try {
      const startObj = parseISO(startDate);
      const endDate = format(addDays(startObj, bleedDays - 1), 'yyyy-MM-dd');
      const overallFlow = deriveOverallFlow();
      const cycleId = `cyc-${startDate.replace(/-/g, '')}`;

      const cycle: Omit<CycleRecord, 'createdAt' | 'updatedAt'> = {
        id: cycleId,
        ownerId,
        startDate,
        endDate,
        periodLength: bleedDays,
        overallFlow,
        peakPain,
        hardestDay: Math.min(bleedDays, Math.max(1, hardestDay)),
        triggers,
        remedies,
        remedyEffectiveness: remedies.length > 0 ? remedyEffectiveness : undefined,
        notes: notes.trim().slice(0, 600),
      };

      // Populate daily logs for each bleed day so calendar shading, analytics & CSV stay rich
      const dayLogs: Omit<DailyLog, 'createdAt' | 'updatedAt'>[] = dayFlows.map((flow, idx) => {
        const dateKey = format(addDays(startObj, idx), 'yyyy-MM-dd');
        const dayNum = idx + 1;
        const isHardest = dayNum === hardestDay;
        const isHeavyDay = flow === 'heavy';
        const scaledPain = isHardest
          ? peakPain
          : dayNum === 1
          ? Math.max(0, Math.round(peakPain * 0.75))
          : dayNum === bleedDays
          ? Math.max(0, Math.round(peakPain * 0.25))
          : Math.max(0, Math.round(peakPain * 0.5));

        return {
          ownerId,
          dateKey,
          flow,
          clots: clots && isHeavyDay,
          flowColor: flow === 'spotting' ? 'brown' : isHeavyDay ? 'dark-red' : 'bright-red',
          painLevel: scaledPain,
          painLocations: scaledPain >= 2 ? painLocations : [],
          symptoms: isHardest || dayNum === 1 ? symptoms : symptoms.slice(0, 2),
          moods,
          energy: isHardest ? Math.max(1, energy - 1) : energy,
          stress,
          sleepHours,
          sleepQuality,
          cravings: dayNum <= 2 ? cravings : [],
          skin,
          digestion: isHardest || dayNum === 1 ? digestion : [],
          notes: dayNum === 1 ? notes.trim().slice(0, 1000) : '',
        };
      });

      await onSaveCheckup({ cycle, dayLogs });
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      if (/permission|insufficient/i.test(raw)) {
        setSaveError('Could not save due to account permissions. Please refresh the page and make sure you are signed in with a verified email.');
      } else if (/offline|network/i.test(raw)) {
        setSaveError('You appear to be offline. Please reconnect to the internet and tap Complete check-up again.');
      } else {
        setSaveError('Could not save your check-up right now. Please check your connection and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const progress = Math.round(((step + 1) / STEPS.length) * 100);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B2420]/45 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white border border-[#E8DFD5] rounded-t-3xl md:rounded-2xl max-h-[92vh] flex flex-col animate-sheet-up">
        <div className="md:hidden w-10 h-1.5 bg-[#DFD5CA] rounded-full mx-auto mt-2.5" />

        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-[#EFE7DD]">
          <div className="flex items-start justify-between gap-4 mb-3">
            <div>
              <p className="text-xs text-[#6B5F56] font-mono-nums">
                Monthly check-up · Step {step + 1} of {STEPS.length} · ~3 min
              </p>
              <h2 className="font-display text-2xl text-[#2B2420] mt-0.5">
                {STEPS[step].label}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close monthly check-up"
              className="w-10 h-10 rounded-full flex items-center justify-center text-[#6B5F56] hover:bg-[#F3ECE3]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="w-full h-1.5 bg-[#F3ECE3] rounded-full overflow-hidden">
            <div className="h-full bg-[#B85D6E] transition-all duration-200 rounded-full" style={{ width: `${progress}%` }} />
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {step === 0 && (
            <>
              <p className="text-sm text-[#6B5F56] leading-relaxed">
                Take your time, <strong className="text-[#2B2420]">Nivedha</strong> — just once a month is all it takes. Update everything here in one calm sitting, and every calendar day and chart updates for you automatically.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">When did your period start?</span>
                  <input
                    type="date"
                    max={format(new Date(), 'yyyy-MM-dd')}
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] text-sm font-mono-nums min-h-[44px]"
                  />
                </label>

                <div>
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">How many days did it last?</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => updateBleedDays(bleedDays - 1)}
                      className="w-11 h-11 rounded-lg border border-[#DCD2C7] bg-white text-lg font-medium hover:bg-[#FAF6F1]"
                    >
                      −
                    </button>
                    <span className="font-mono-nums text-xl font-semibold text-[#2B2420] w-14 text-center">
                      {bleedDays} d
                    </span>
                    <button
                      type="button"
                      onClick={() => updateBleedDays(bleedDays + 1)}
                      className="w-11 h-11 rounded-lg border border-[#DCD2C7] bg-white text-lg font-medium hover:bg-[#FAF6F1]"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-1">
                  Tap each day to cycle its flow level
                </span>
                <p className="text-[11px] text-[#6B5F56] mb-3">
                  Cycles through: Spotting → Light → Medium → Heavy
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                  {dayFlows.map((flow, idx) => {
                    const dateLabel = format(addDays(parseISO(startDate), idx), 'MMM d');
                    const style =
                      flow === 'heavy'
                        ? 'bg-[#B85D6E] border-[#964555] text-white'
                        : flow === 'medium'
                        ? 'bg-[#E9BAC4] border-[#B85D6E] text-[#2B2420]'
                        : flow === 'light'
                        ? 'bg-[#F6E1E6] border-[#D8A5B0] text-[#2B2420]'
                        : 'bg-[#FAF6F1] border-dashed border-[#CBB8AC] text-[#6B5F56]';

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          const nextFlow = FLOW_CYCLE[(FLOW_CYCLE.indexOf(flow) + 1) % FLOW_CYCLE.length];
                          setDayFlows((prev) => prev.map((f, i) => (i === idx ? nextFlow : f)));
                        }}
                        className={`p-3 rounded-xl border text-left transition-colors min-h-[72px] flex flex-col justify-between ${style}`}
                      >
                        <span className="font-mono-nums text-[11px] opacity-85">
                          Day {idx + 1} · {dateLabel}
                        </span>
                        <span className="text-sm font-semibold capitalize">{flow}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div>
                <div className="flex justify-between mb-2">
                  <span className="text-xs font-medium text-[#2B2420]">Peak pain this period (0–10)</span>
                  <span className="font-mono-nums text-sm font-semibold text-[#B85D6E]">{peakPain} / 10</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={10}
                  value={peakPain}
                  onChange={(e) => setPeakPain(Number(e.target.value))}
                  className="w-full accent-[#B85D6E]"
                />
                <div className="flex justify-between text-[11px] text-[#6B5F56] mt-1">
                  <span>0 · Comfortable</span>
                  <span>5 · Moderate</span>
                  <span>10 · Severe</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1.5">Hardest pain day</span>
                  <select
                    value={hardestDay}
                    onChange={(e) => setHardestDay(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#DCD2C7] bg-white text-sm min-h-[44px]"
                  >
                    {Array.from({ length: bleedDays }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        Day {i + 1} ({format(addDays(parseISO(startDate), i), 'MMM d')})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#FAF6F1] border border-[#E8DFD5] self-end min-h-[44px] cursor-pointer">
                  <span className="text-sm text-[#2B2420]">Heavy clots noted?</span>
                  <input
                    type="checkbox"
                    checked={clots}
                    onChange={(e) => setClots(e.target.checked)}
                    className="w-5 h-5 accent-[#B85D6E]"
                  />
                </label>
              </div>

              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2">Where did you feel discomfort?</span>
                <div className="flex flex-wrap gap-2">
                  {PAIN_LOCATIONS.map((loc) => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => toggleArr(painLocations, loc, setPainLocations)}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium min-h-[38px] ${
                        painLocations.includes(loc)
                          ? 'bg-[#F9EBEF] border-[#B85D6E] text-[#964555]'
                          : 'bg-white border-[#E8DFD5] text-[#2B2420]'
                      }`}
                    >
                      {loc}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#EFE7DD] space-y-4">
                <div>
                  <span className="text-xs font-medium text-[#2B2420] block mb-1">
                    What actually helped relieve pain?
                  </span>
                  <p className="text-[11px] text-[#6B5F56] mb-2.5">
                    Over a few months, Analytics ranks which remedies work best for you.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {REMEDY_OPTIONS.map((rem) => (
                      <button
                        key={rem}
                        type="button"
                        onClick={() => toggleArr(remedies, rem, setRemedies)}
                        className={`px-3 py-2 rounded-lg border text-xs font-medium min-h-[38px] ${
                          remedies.includes(rem)
                            ? 'bg-[#EAF1EC] border-[#4E6E5B] text-[#2F4A3A]'
                            : 'bg-white border-[#E8DFD5] text-[#2B2420]'
                        }`}
                      >
                        {rem}
                      </button>
                    ))}
                  </div>
                </div>

                {remedies.length > 0 && (
                  <div>
                    <span className="text-xs font-medium text-[#2B2420] block mb-2">
                      Overall, how well did those remedies help? (1 = barely, 5 = huge relief)
                    </span>
                    <div className="grid grid-cols-5 gap-2 max-w-sm">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setRemedyEffectiveness(n)}
                          className={`rounded-lg border text-sm font-mono-nums min-h-[44px] ${
                            remedyEffectiveness === n
                              ? 'bg-[#4E6E5B] border-[#4E6E5B] text-white font-semibold'
                              : 'bg-white border-[#E8DFD5] text-[#6B5F56]'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1">Avg sleep (hrs)</span>
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={24}
                    value={sleepHours}
                    onChange={(e) => setSleepHours(Number(e.target.value) || 7)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD2C7] text-sm font-mono-nums min-h-[42px]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1">Sleep quality</span>
                  <select
                    value={sleepQuality}
                    onChange={(e) => setSleepQuality(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#DCD2C7] bg-white text-sm min-h-[42px]"
                  >
                    {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} / 5</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1">Avg stress</span>
                  <select
                    value={stress}
                    onChange={(e) => setStress(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#DCD2C7] bg-white text-sm min-h-[42px]"
                  >
                    {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} / 5</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[#2B2420] block mb-1">Avg energy</span>
                  <select
                    value={energy}
                    onChange={(e) => setEnergy(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#DCD2C7] bg-white text-sm min-h-[42px]"
                  >
                    {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} / 5</option>)}
                  </select>
                </label>
              </div>

              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2">Symptoms this month</span>
                <div className="flex flex-wrap gap-1.5">
                  {PHYSICAL_SYMPTOMS.slice(0, 12).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => toggleArr(symptoms, s, setSymptoms)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium min-h-[36px] ${
                        symptoms.includes(s)
                          ? 'bg-[#F9EBEF] border-[#B85D6E] text-[#964555]'
                          : 'bg-white border-[#E8DFD5] text-[#2B2420]'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2">Mood highlights</span>
                <div className="flex flex-wrap gap-1.5">
                  {MOOD_OPTIONS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => toggleArr(moods, m, setMoods)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium min-h-[36px] ${
                        moods.includes(m)
                          ? 'bg-[#F2ECF1] border-[#6E506B] text-[#563B54]'
                          : 'bg-white border-[#E8DFD5] text-[#2B2420]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="text-xs font-medium text-[#2B2420] block mb-2">Skin</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['clear', 'glowy', 'dry', 'oily', 'breakout', 'none'] as SkinStatus[]).map((sk) => (
                      <button
                        key={sk}
                        type="button"
                        onClick={() => setSkin(sk)}
                        className={`rounded-lg border text-xs capitalize min-h-[36px] ${
                          skin === sk ? 'bg-[#EAF1EC] border-[#4E6E5B] text-[#2F4A3A] font-medium' : 'bg-white border-[#E8DFD5] text-[#6B5F56]'
                        }`}
                      >
                        {sk === 'none' ? 'Skip' : sk}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="text-xs font-medium text-[#2B2420] block mb-2">Cravings</span>
                  <div className="flex flex-wrap gap-1.5">
                    {CRAVING_OPTIONS.slice(0, 6).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => toggleArr(cravings, c, setCravings)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium min-h-[34px] ${
                          cravings.includes(c)
                            ? 'bg-[#F7EFE5] border-[#A8743E] text-[#7A5127]'
                            : 'bg-white border-[#E8DFD5] text-[#2B2420]'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-2">Digestion</span>
                <div className="flex flex-wrap gap-1.5">
                  {DIGESTION_OPTIONS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleArr(digestion, d, setDigestion)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium min-h-[36px] ${
                        digestion.includes(d)
                          ? 'bg-[#EAF1EC] border-[#4E6E5B] text-[#2F4A3A]'
                          : 'bg-white border-[#E8DFD5] text-[#2B2420]'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div>
                <span className="text-xs font-medium text-[#2B2420] block mb-1">
                  Did anything unusual happen since last month?
                </span>
                <p className="text-[11px] text-[#6B5F56] mb-3">
                  Helps explain why a cycle arrived early, ran late, or felt more painful than usual.
                </p>
                <div className="flex flex-wrap gap-2">
                  {TRIGGER_OPTIONS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => toggleArr(triggers, t, setTriggers)}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium min-h-[40px] ${
                        triggers.includes(t)
                          ? 'bg-[#F7EFE5] border-[#A8743E] text-[#7A5127]'
                          : 'bg-white border-[#E8DFD5] text-[#2B2420]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[#2B2420] block mb-1.5">
                  Any notes for your future self or doctor?
                </span>
                <textarea
                  rows={4}
                  maxLength={600}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Flew home mid-month, period came 2 days late; ginger tea really helped day 1 cramps."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DCD2C7] text-sm focus:border-[#B85D6E] focus:outline-none"
                />
              </label>

              <div className="p-4 rounded-xl bg-[#EAF1EC]/70 border border-[#C9D9CF] text-xs text-[#2F4A3A] leading-relaxed">
                Ready to save! This creates your <strong>{bleedDays}-day cycle</strong> starting <strong className="font-mono-nums">{startDate}</strong>, updates all <strong>{bleedDays}</strong> calendar bleed days, and refreshes your next-period forecast and doctor report.
              </div>
              {saveError && (
                <div className="p-3.5 rounded-xl bg-[#F9EBEF] border border-[#E9CFD6] text-xs text-[#964555] leading-relaxed">
                  {saveError}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#EFE7DD] flex items-center justify-between gap-4 pb-safe">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => (step === 0 ? onClose() : setStep(step - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium text-[#6B5F56] hover:bg-[#F3ECE3] disabled:opacity-50 min-h-[44px]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{step === 0 ? 'Cancel' : 'Back'}</span>
          </button>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-lg bg-[#B85D6E] text-white text-sm font-medium hover:bg-[#964555] min-h-[44px]"
            >
              <span>Next</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleComplete()}
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-lg bg-[#4E6E5B] text-white text-sm font-medium hover:bg-[#3E5849] disabled:opacity-60 min-h-[44px]"
            >
              <Check className="w-4 h-4" />
              <span>{isBusy ? 'Saving...' : 'Complete check-up'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
