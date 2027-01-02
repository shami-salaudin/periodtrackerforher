import { FormEvent, useMemo, useState } from 'react';
import { addDays, format, parseISO, subDays } from 'date-fns';
import { User } from 'firebase/auth';
import {
  Activity,
  ArrowRight,
  BookOpen,
  CalendarHeart,
  CalendarPlus,
  Check,
  ChevronDown,
  Droplets,
  Flame,
  Gift,
  Heart,
  MailOpen,
  MessageCircleHeart,
  Minus,
  Moon,
  Phone,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Thermometer,
  Video,
} from 'lucide-react';
import {
  buildSevenDayForecast,
  buildSmartDiscoveries,
  computeCycleFingerprint,
  computeCycles,
  CycleSnapshot,
  formatTemp,
  formatWater,
} from '../lib/analytics';
import { APP_OWNER_NAME, APP_PARTNER_NAME } from '../lib/appConfig';
import { getContextualTips, PHASE_CARE_GUIDES } from '../lib/careContent';
import {
  AFTER_STORM_HELP_OPTIONS,
  AfterStormDebrief,
  buildWhatWorksPlaybook,
  DATE_NIGHT_IDEAS,
  describeCapsuleTrigger,
  encodeAfterStormBody,
  encodeAfterStormTitle,
  getMatchedRemediesForLog,
  getMedicationStreak,
  getOnThisDayMemories,
  isCapsuleUnlocked,
  LOVE_MENU_ORDERS,
  ParsedCapsule,
  parseMemoryCategory,
  STARTER_LOVE_JAR_NOTES,
} from '../lib/coupleFeatures';
import { downloadForecastIcs } from '../lib/exports';
import { AppLang, STRINGS } from '../lib/i18n';
import {
  addMemory,
  CARE_SIGNAL_OPTIONS,
  CareSignal,
  CountdownItem,
  MemoryItem,
} from '../lib/memoryService';
import { PHASE_WELLNESS_PLANS } from '../lib/wellnessGuide';
import {
  CycleRecord,
  DailyFlow,
  DailyLog,
  MedicationItem,
  PHASE_META,
  ReminderItem,
  UserProfile,
} from '../types/health';
import { ComfortCard } from './ComfortCard';
import { CycleRing } from './CycleRing';
import { HoldHeartbeatButton } from './HoldHeartbeatButton';
import { PartnerCareView } from './PartnerCareView';
import { SupportProtocolCard } from './SupportProtocolCard';

const QUICK_FLOW_OPTIONS: { value: DailyFlow; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'spotting', label: 'Spotting' },
  { value: 'light', label: 'Light' },
  { value: 'medium', label: 'Medium' },
  { value: 'heavy', label: 'Heavy' },
];

const QUICK_MOOD_OPTIONS = [
  'Calm',
  'Happy',
  'Focused',
  'Energized',
  'Sensitive',
  'Anxious',
  'Irritable',
  'Low mood',
];

interface TodayViewProps {
  spaceId: string;
  user: User;
  profile: UserProfile;
  cycles: CycleRecord[];
  snapshot: CycleSnapshot;
  lang: AppLang;
  isOwner: boolean;
  uid: string;
  careSignals: CareSignal[];
  memories: MemoryItem[];
  countdowns: CountdownItem[];
  dailyLogs: Record<string, DailyLog>;
  medications: MedicationItem[];
  reminders: ReminderItem[];
  selectedDateKey: string;
  onSelectDate: (dateKey: string) => void;
  onOpenMonthlyCheckup: () => void;
  onOpenLog: (dateKey: string) => void;
  onOpenReliefMode: () => void;
  onSendCareSignal: (key: string, label: string) => Promise<void>;
  onAckCareSignal: (signalId: string) => Promise<void>;
  onSendPulse: () => Promise<void>;
  onSendHeartbeat: () => Promise<void>;
  onSendQuickNote: (text: string) => Promise<void>;
  onStartCall: (type: 'video' | 'audio') => void;
  onQuickUpdateDay: (
    dateKey: string,
    patch: Partial<Omit<DailyLog, 'createdAt' | 'updatedAt'>>,
    options?: { markCycleStart?: boolean; toastMessage?: string },
  ) => Promise<void>;
  onToggleMedTaken: (dateKey: string, medId: string) => Promise<void>;
  onSaveComfort: (
    fields: Pick<UserProfile, 'partnerName' | 'comfortDrink' | 'comfortSnack' | 'comfortItem' | 'comfortNote'>,
  ) => Promise<void>;
  onOpenIntake: () => void;
  onNavigateTab: (tab: 'calendar' | 'analytics' | 'report' | 'reminders' | 'guide' | 'chat' | 'memories') => void;
}

export function TodayView({
  spaceId,
  user,
  profile,
  cycles,
  snapshot,
  lang,
  isOwner,
  uid,
  careSignals,
  memories,
  countdowns,
  dailyLogs,
  medications,
  reminders,
  selectedDateKey,
  onSelectDate,
  onOpenMonthlyCheckup,
  onOpenLog,
  onOpenReliefMode,
  onSendCareSignal,
  onAckCareSignal,
  onSendPulse,
  onSendHeartbeat,
  onSendQuickNote,
  onStartCall,
  onQuickUpdateDay,
  onToggleMedTaken,
  onSaveComfort,
  onOpenIntake,
  onNavigateTab,
}: TodayViewProps) {
  const t = STRINGS[lang];
  const [careImgFailed, setCareImgFailed] = useState(false);
  const [showTrackerAsPartner, setShowTrackerAsPartner] = useState(false);
  const [quickNote, setQuickNote] = useState('');
  const [sendingNote, setSendingNote] = useState(false);
  const [confirmPeriodStart, setConfirmPeriodStart] = useState(false);
  const [savingQuickAction, setSavingQuickAction] = useState(false);
  const [jarOffset, setJarOffset] = useState(0);
  const [jarSavedNotice, setJarSavedNotice] = useState(false);
  const [dateIdx, setDateIdx] = useState(0);
  const [debriefOpen, setDebriefOpen] = useState(false);
  const [debriefTags, setDebriefTags] = useState<string[]>([]);
  const [debriefNote, setDebriefNote] = useState('');
  const [debriefSaving, setDebriefSaving] = useState(false);
  const [debriefSavedMsg, setDebriefSavedMsg] = useState('');

  const selectedLog = dailyLogs[selectedDateKey];
  const todayKey = snapshot.todayKey;
  const todayLog = dailyLogs[todayKey];
  const phaseMeta = PHASE_META[snapshot.phase];
  const careGuide = PHASE_CARE_GUIDES[snapshot.phase];
  const wellnessPlan = PHASE_WELLNESS_PLANS[snapshot.phase];
  const pendingIncomingSignals = careSignals.filter((s) => !s.acknowledged && s.ownerId !== uid);

  const partnerName = profile.partnerName || APP_OWNER_NAME;
  const herName = profile.displayName || APP_PARTNER_NAME;

  const upcomingCountdown = countdowns
    .map((c) => {
      const target = parseISO(c.targetDate);
      const now = parseISO(todayKey);
      const diffDays = Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      return { item: c, diffDays };
    })
    .filter((entry) => entry.diffDays >= 0)
    .sort((a, b) => a.diffDays - b.diffDays)[0];

  const todayDate = parseISO(todayKey);
  const scrollerDays = Array.from({ length: 14 }, (_, i) => addDays(subDays(todayDate, 11), i));

  const tips = getContextualTips({
    phase: snapshot.phase,
    painLevel: selectedLog?.painLevel,
    stress: selectedLog?.stress,
    sleepHours: selectedLog?.sleepHours,
    waterMl: selectedLog?.waterMl,
    waterGoalMl: profile.dailyWaterGoalMl || 2200,
    symptoms: selectedLog?.symptoms,
  });

  const activeMeds = medications.filter((m) => m.active);
  const dueReminders = reminders.filter((r) => {
    if (!r.enabled) return false;
    if (r.trigger === 'daily') return true;
    if (r.trigger === 'phase') return r.targetPhase === 'any' || r.targetPhase === snapshot.phase;
    if (r.trigger === 'days-before-period') {
      return (
        snapshot.daysUntilNextPeriod !== null &&
        snapshot.daysUntilNextPeriod >= 0 &&
        snapshot.daysUntilNextPeriod <= (r.offsetDays ?? 3)
      );
    }
    return false;
  });

  const computedCycles = useMemo(
    () => computeCycles(cycles, profile.typicalPeriodLength || 5),
    [cycles, profile.typicalPeriodLength],
  );

  const { unlockedCapsules, loveJarDeck, onThisDay, afterStormDebriefs } = useMemo(() => {
    const caps: ParsedCapsule[] = [];
    const customJar: { headline: string; body: string; author?: string }[] = [];
    const debriefs: AfterStormDebrief[] = [];
    for (const m of memories) {
      const cat = parseMemoryCategory(m);
      if (cat.type === 'capsule') {
        if (isCapsuleUnlocked(cat.capsule.trigger, snapshot, todayLog, careSignals)) {
          caps.push(cat.capsule);
        }
      } else if (cat.type === 'lovejar') {
        customJar.push({
          headline: cat.note.headline,
          body: cat.note.body,
          author: cat.note.memory.authorName,
        });
      } else if (cat.type === 'after-storm') {
        debriefs.push(cat.debrief);
      }
    }
    const combinedDeck: { headline: string; body: string; author?: string }[] = [
      ...customJar,
      ...STARTER_LOVE_JAR_NOTES,
    ];
    return {
      unlockedCapsules: caps,
      loveJarDeck: combinedDeck,
      onThisDay: getOnThisDayMemories(memories, todayKey),
      afterStormDebriefs: debriefs,
    };
  }, [memories, snapshot, todayLog, careSignals, todayKey]);

  const fingerprint = useMemo(
    () => computeCycleFingerprint(cycles, dailyLogs, snapshot),
    [cycles, dailyLogs, snapshot],
  );
  const whatWorksPlaybook = useMemo(
    () => buildWhatWorksPlaybook(afterStormDebriefs),
    [afterStormDebriefs],
  );

  const dayNumberSeed = Number(todayKey.replace(/-/g, '')) || 1;
  const activeJarNote = loveJarDeck[(dayNumberSeed + jarOffset) % loveJarDeck.length];

  const matchedRemedies = useMemo(() => getMatchedRemediesForLog(selectedLog), [selectedLog]);
  const smartDiscoveries = useMemo(
    () =>
      buildSmartDiscoveries(
        cycles,
        Object.values(dailyLogs),
        snapshot,
        profile.dailyWaterGoalMl || 2200,
      ),
    [cycles, dailyLogs, snapshot, profile.dailyWaterGoalMl],
  );
  const sevenDayForecast = useMemo(
    () => buildSevenDayForecast(snapshot, computedCycles, profile.lastPeriodStartDate),
    [snapshot, computedCycles, profile.lastPeriodStartDate],
  );
  const phaseDateIdeas = DATE_NIGHT_IDEAS[snapshot.phase];
  const activeDateIdea = phaseDateIdeas[dateIdx % phaseDateIdeas.length];

  const hasCycleAnchor = Boolean(snapshot.currentCycleStart);

  if (isOwner && !showTrackerAsPartner) {
    return (
      <PartnerCareView
        spaceId={spaceId}
        user={user}
        myName={partnerName}
        partnerName={herName}
        profile={profile}
        cycles={cycles}
        snapshot={snapshot}
        todayLog={todayLog}
        dailyLogs={dailyLogs}
        careSignals={careSignals}
        memories={memories}
        countdowns={countdowns}
        uid={uid}
        onAckCareSignal={onAckCareSignal}
        onSendSupportSignal={onSendCareSignal}
        onSendPulse={onSendPulse}
        onSendHeartbeat={onSendHeartbeat}
        onSendQuickNote={onSendQuickNote}
        onStartCall={onStartCall}
        onOpenMonthlyCheckup={onOpenMonthlyCheckup}
        onSwitchToHerView={() => setShowTrackerAsPartner(true)}
        onNavigateTab={onNavigateTab}
      />
    );
  }

  const waterGoalMl = profile.dailyWaterGoalMl || 2200;
  const currentWaterMl = selectedLog?.waterMl ?? 0;
  const waterPct = Math.min(100, Math.round((currentWaterMl / waterGoalMl) * 100));
  const currentFlow: DailyFlow = selectedLog?.flow || 'none';
  const currentPain = selectedLog?.painLevel ?? 0;
  const currentEnergy = selectedLog?.energy ?? 3;
  const currentMoods = selectedLog?.moods || [];
  const canStartPeriodToday = !todayLog || todayLog.flow === 'none';

  const handleSubmitQuickNote = async (e: FormEvent) => {
    e.preventDefault();
    const text = quickNote.trim();
    if (!text) return;
    setSendingNote(true);
    try {
      await onSendQuickNote(text);
      setQuickNote('');
    } finally {
      setSendingNote(false);
    }
  };

  const handleAdjustWater = async (deltaMl: number) => {
    if (savingQuickAction) return;
    const nextMl = Math.max(0, Math.min(8000, currentWaterMl + deltaMl));
    setSavingQuickAction(true);
    try {
      await onQuickUpdateDay(selectedDateKey, { waterMl: nextMl });
    } finally {
      setSavingQuickAction(false);
    }
  };

  const handleSelectQuickFlow = async (flow: DailyFlow) => {
    if (savingQuickAction) return;
    setSavingQuickAction(true);
    try {
      await onQuickUpdateDay(selectedDateKey, { flow });
    } finally {
      setSavingQuickAction(false);
    }
  };

  const handleAdjustPain = async (delta: number) => {
    if (savingQuickAction) return;
    const nextPain = Math.max(0, Math.min(10, currentPain + delta));
    setSavingQuickAction(true);
    try {
      await onQuickUpdateDay(selectedDateKey, { painLevel: nextPain });
    } finally {
      setSavingQuickAction(false);
    }
  };

  const handleToggleMood = async (mood: string) => {
    if (savingQuickAction) return;
    const nextMoods = currentMoods.includes(mood)
      ? currentMoods.filter((m) => m !== mood)
      : [...currentMoods, mood].slice(0, 15);
    setSavingQuickAction(true);
    try {
      await onQuickUpdateDay(selectedDateKey, { moods: nextMoods });
    } finally {
      setSavingQuickAction(false);
    }
  };

  const handleSetEnergy = async (level: number) => {
    if (savingQuickAction) return;
    setSavingQuickAction(true);
    try {
      await onQuickUpdateDay(selectedDateKey, { energy: level });
    } finally {
      setSavingQuickAction(false);
    }
  };

  const handleConfirmPeriodStartedToday = async () => {
    setSavingQuickAction(true);
    try {
      await onQuickUpdateDay(
        todayKey,
        { flow: 'medium' },
        { markCycleStart: true, toastMessage: 'New cycle started today — take good care ♡' },
      );
      onSelectDate(todayKey);
      setConfirmPeriodStart(false);
    } finally {
      setSavingQuickAction(false);
    }
  };

  const handleToggleDebriefTag = (tag: string) => {
    setDebriefTags((prev) =>
      prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag].slice(0, 5),
    );
  };

  const handleSaveDebrief = async (e: FormEvent) => {
    e.preventDefault();
    if ((debriefTags.length === 0 && !debriefNote.trim()) || debriefSaving) return;
    setDebriefSaving(true);
    setDebriefSavedMsg('');
    try {
      await addMemory(spaceId, user, herName, {
        kind: 'note',
        title: encodeAfterStormTitle(todayKey),
        body: encodeAfterStormBody(debriefTags, debriefNote),
        memoryDate: todayKey,
      });
      setDebriefTags([]);
      setDebriefNote('');
      setDebriefOpen(false);
      setDebriefSavedMsg(`Saved to ${partnerName}’s “What Always Works” Playbook ♡`);
    } finally {
      setDebriefSaving(false);
    }
  };

  return (
    <div className="space-y-7 animate-fade-in">
      {isOwner && showTrackerAsPartner && (
        <div className="px-4 py-2.5 rounded-xl bg-[#EAF1EC] border border-[#C9D9CF] flex items-center justify-between gap-3">
          <p className="text-xs text-[#2F4A3A]">
            Viewing {herName}&apos;s full tracking screen.
          </p>
          <button
            type="button"
            onClick={() => setShowTrackerAsPartner(false)}
            className="text-xs font-medium text-[#2F4A3A] underline underline-offset-4 whitespace-nowrap"
          >
            Back to Partner Care view
          </button>
        </div>
      )}

      {/* Greeting + Primary Check-Up, Daily Log & Relief Actions */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs text-[#6B5F56] font-mono-nums">
              {format(parseISO(todayKey), 'EEEE, MMMM d, yyyy')} ·{' '}
              <span className="font-tamil">{phaseMeta.tamilLabel}</span>
            </p>
            <h1 className="font-display text-3xl sm:text-4xl text-[#2B2420] leading-tight mt-1">
              {t.hello}, {herName}
            </h1>
            <p className="text-xs text-[#964555] mt-1 inline-flex items-center gap-1.5 font-display italic">
              <Heart className="w-3 h-3 fill-[#B85D6E] text-[#B85D6E]" />
              {t.loveTagline} · <span className="font-tamil not-italic">அன்புடன்</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={onOpenMonthlyCheckup}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#B85D6E] text-white text-sm font-medium hover:bg-[#964555] transition-colors min-h-[44px] whitespace-nowrap"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>{t.monthlyCheckup}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenLog(selectedDateKey)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-[#DCD2C7] text-[#2B2420] text-sm font-medium hover:bg-[#F3ECE3] transition-colors min-h-[44px] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{selectedLog ? t.editDay : t.optionalDailyLog}</span>
            </button>
            <button
              type="button"
              onClick={onOpenReliefMode}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#F2ECF1] border border-[#D9CBD8] text-[#6E506B] text-sm font-medium hover:bg-[#E8DDE7] transition-colors min-h-[44px] whitespace-nowrap"
            >
              <Flame className="w-4 h-4" />
              <span>{t.reliefMode}</span>
            </button>
            {canStartPeriodToday && !confirmPeriodStart && (
              <button
                type="button"
                onClick={() => setConfirmPeriodStart(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#F9EBEF] border border-[#E9CFD6] text-[#964555] text-sm font-medium hover:bg-[#F2DCE3] transition-colors min-h-[44px] whitespace-nowrap"
              >
                <Droplets className="w-4 h-4" />
                <span>Period started today</span>
              </button>
            )}
          </div>
        </div>

        {/* Inline Safe Confirmation for 1-Tap Period Start */}
        {confirmPeriodStart && (
          <div className="px-4 py-3.5 rounded-2xl bg-[#F9EBEF] border border-[#B85D6E]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[#6B2F3B] leading-relaxed">
              Mark <strong>today ({format(parseISO(todayKey), 'MMM d')})</strong> as Day 1 of a new cycle? You can adjust flow and details anytime.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={savingQuickAction}
                onClick={() => void handleConfirmPeriodStartedToday()}
                className="px-4 py-2 rounded-xl bg-[#B85D6E] text-white text-xs font-medium hover:bg-[#964555] disabled:opacity-60 min-h-[38px]"
              >
                {savingQuickAction ? 'Saving...' : 'Yes, start cycle today'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmPeriodStart(false)}
                className="px-3.5 py-2 rounded-xl bg-white border border-[#E9CFD6] text-xs font-medium text-[#6B5F56] min-h-[38px]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Phase-aware Love Note + Instant Connect with Partner */}
        <div className="p-5 rounded-2xl bg-[#F9EBEF]/75 border border-[#E9CFD6] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Heart className="w-4 h-4 fill-[#B85D6E] text-[#B85D6E] mt-0.5 shrink-0" />
              <div className="space-y-0.5">
                <p className="font-display italic text-sm sm:text-base text-[#6B2F3B] leading-relaxed">
                  {snapshot.phase === 'menstrual'
                    ? `“Rest softly today, ${herName}. Let me bring the warm tea, your favorite snack, and take everything slow with you.”`
                    : snapshot.phase === 'follicular'
                    ? `“Your bright energy is rising again, ${herName} — I’m always cheering for everything you dream up this week.”`
                    : snapshot.phase === 'ovulatory'
                    ? `“You’re glowing inside and out today, ${herName}. Hope you feel as loved and cherished as you truly are.”`
                    : `“Be extra gentle with yourself these days, ${herName}. No pressure, no rush — I’m always right here by your side.”`}
                </p>
                <p className="text-[11px] text-[#964555]">
                  — {partnerName}
                  {hasCycleAnchor && snapshot.predictedNextPeriod ? (
                    <>
                      {' · '}Next check-up around{' '}
                      <span className="font-mono-nums font-medium">
                        {format(parseISO(snapshot.predictedNextPeriod), 'MMM d')}
                      </span>
                    </>
                  ) : (
                    <> · Tap Monthly check-up anytime you&apos;re ready</>
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('guide')}
              className="inline-flex items-center gap-1 text-xs text-[#964555] font-medium hover:underline underline-offset-4 whitespace-nowrap self-start shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" />
              User guide
            </button>
          </div>

          {/* Direct Connect Strip & Sweet Reply */}
          <div className="pt-3 border-t border-[#E9CFD6]/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('chat')}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E9CFD6] text-xs font-medium text-[#964555] hover:bg-[#FAF6F1] min-h-[40px] whitespace-nowrap"
              >
                <MessageCircleHeart className="w-3.5 h-3.5" />
                <span>Chat with {partnerName}</span>
              </button>
              <button
                type="button"
                onClick={() => onStartCall('video')}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2B2420] text-white text-xs font-medium hover:bg-[#3F3631] min-h-[40px] whitespace-nowrap"
              >
                <Video className="w-3.5 h-3.5" />
                <span>{t.videoCall}</span>
              </button>
              <button
                type="button"
                onClick={() => onStartCall('audio')}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E9CFD6] text-xs font-medium text-[#2B2420] hover:bg-[#FAF6F1] min-h-[40px] whitespace-nowrap"
              >
                <Phone className="w-3.5 h-3.5 text-[#4E6E5B]" />
                <span>{t.voiceCall}</span>
              </button>
              <button
                type="button"
                onClick={() => void onSendPulse()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#B85D6E] text-white text-xs font-medium hover:bg-[#964555] min-h-[40px] whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t.thinkingOfYou}</span>
              </button>
              <HoldHeartbeatButton partnerName={partnerName} onSend={onSendHeartbeat} compact />
            </div>

            <form onSubmit={(e) => void handleSubmitQuickNote(e)} className="flex gap-2 flex-1 lg:max-w-sm">
              <input
                type="text"
                maxLength={300}
                value={quickNote}
                onChange={(e) => setQuickNote(e.target.value)}
                placeholder={`${t.writeMessage} ${partnerName}...`}
                className="flex-1 min-w-0 px-3.5 py-2 rounded-xl border border-[#E9CFD6] text-xs bg-white focus:border-[#B85D6E] focus:outline-none min-h-[40px]"
              />
              <button
                type="submit"
                disabled={sendingNote || !quickNote.trim()}
                aria-label="Send sweet note"
                className="inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-xl bg-[#964555] text-white text-xs font-medium hover:bg-[#7D3644] disabled:opacity-50 min-h-[40px] shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sendingNote ? '...' : 'Send'}</span>
              </button>
            </form>
          </div>
        </div>

        {/* Hero Cycle Anchor + Phase Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 bg-white border border-[#E8DFD5] rounded-2xl p-6 sm:p-7 flex flex-col justify-center">
            <CycleRing
              cycleDay={snapshot.cycleDay}
              avgCycleLength={snapshot.avgCycleLength}
              avgPeriodLength={snapshot.avgPeriodLength}
              phase={snapshot.phase}
              phaseDayLabel={snapshot.phaseDayLabel}
              hasData={hasCycleAnchor}
            />
            {!hasCycleAnchor && (
              <button
                type="button"
                onClick={onOpenIntake}
                className="mt-4 mx-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F9EBEF] text-[#964555] text-xs font-medium hover:bg-[#F3DCE3] min-h-[40px]"
              >
                Complete 6-step questionnaire
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="lg:col-span-7 bg-white border border-[#E8DFD5] rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div>
              <p className="text-xs font-medium text-[#6B5F56] mb-1.5">
                {phaseMeta.label} phase (<span className="font-tamil">{phaseMeta.tamilLabel}</span>) · {careGuide.title}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl text-[#2B2420] leading-snug mb-2">
                {careGuide.energyNote}
              </h2>
              <p className="text-sm text-[#6B5F56] leading-relaxed">{phaseMeta.summary}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-[#EFE7DD]">
              <div>
                <p className="text-xs text-[#6B5F56] mb-1">{t.nextPeriod}</p>
                <p className="font-mono-nums text-lg font-medium text-[#2B2420]">
                  {snapshot.predictedNextPeriod ? format(parseISO(snapshot.predictedNextPeriod), 'MMM d') : '—'}
                </p>
                <p className="text-[11px] text-[#6B5F56] font-mono-nums mt-0.5">
                  {snapshot.predictedWindowStart && snapshot.predictedWindowEnd
                    ? `${format(parseISO(snapshot.predictedWindowStart), 'MMM d')}–${format(parseISO(snapshot.predictedWindowEnd), 'd')}`
                    : 'Add start date'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B5F56] mb-1">{t.fertileWindow}</p>
                <p className="font-mono-nums text-lg font-medium text-[#4E6E5B]">
                  {snapshot.fertileStart && snapshot.fertileEnd
                    ? `${format(parseISO(snapshot.fertileStart), 'MMM d')}–${format(parseISO(snapshot.fertileEnd), 'd')}`
                    : '—'}
                </p>
                <p className="text-[11px] text-[#6B5F56] mt-0.5">
                  {snapshot.isFertileToday ? 'Active now' : 'Estimated'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B5F56] mb-1">{t.cycleAvg}</p>
                <p className="font-mono-nums text-lg font-medium text-[#2B2420]">{snapshot.avgCycleLength} d</p>
                <p className="text-[11px] text-[#6B5F56] font-mono-nums mt-0.5">
                  {snapshot.stdDevCycleLength > 0 ? `±${snapshot.stdDevCycleLength}d var` : snapshot.regularityLabel}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B5F56] mb-1">{t.periodAvg}</p>
                <p className="font-mono-nums text-lg font-medium text-[#2B2420]">{snapshot.avgPeriodLength} d</p>
                <p className="text-[11px] text-[#6B5F56] mt-0.5 capitalize">{profile.typicalFlow} flow</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium pt-1">
              <button
                type="button"
                onClick={() => onNavigateTab('calendar')}
                className="text-[#964555] hover:underline underline-offset-4 inline-flex items-center gap-1"
              >
                Calendar <ArrowRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('analytics')}
                className="text-[#4E6E5B] hover:underline underline-offset-4 inline-flex items-center gap-1"
              >
                Analytics <ArrowRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('report')}
                className="text-[#6B5F56] hover:text-[#2B2420] hover:underline underline-offset-4 inline-flex items-center gap-1"
              >
                Doctor PDF <ArrowRight className="w-3 h-3" />
              </button>
              {snapshot.futureCycles.length > 0 && (
                <button
                  type="button"
                  onClick={() => downloadForecastIcs(snapshot, profile.displayName)}
                  className="text-[#6E506B] hover:underline underline-offset-4 inline-flex items-center gap-1"
                >
                  Save next 3 to phone calendar (.ics)
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Incoming Care Signal Alert (from Partner) */}
      {pendingIncomingSignals.length > 0 && (
        <section className="space-y-2.5">
          {pendingIncomingSignals.map((sig) => (
            <div
              key={sig.id}
              className="p-4 sm:p-5 rounded-2xl bg-[#F9EBEF] border border-[#B85D6E]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <Heart className="w-4 h-4 fill-[#B85D6E] text-[#B85D6E] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-[#964555]">
                    {sig.signalKey === 'heartbeat'
                      ? `${sig.senderName} sent you a live heartbeat ♡`
                      : `${sig.senderName} sent a care note`}
                  </p>
                  <p className="text-sm sm:text-base text-[#2B2420] font-medium">{sig.label}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onStartCall('audio')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E9CFD6] text-xs font-medium text-[#2B2420] hover:bg-[#FAF6F1] min-h-[38px]"
                >
                  <Phone className="w-3.5 h-3.5 text-[#4E6E5B]" />
                  Call now
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('chat')}
                  className="px-3.5 py-2 rounded-xl bg-white border border-[#E9CFD6] text-xs font-medium text-[#964555] min-h-[38px]"
                >
                  Open chat
                </button>
                <button
                  type="button"
                  onClick={() => void onAckCareSignal(sig.id)}
                  className="px-4 py-2 rounded-xl bg-[#B85D6E] text-white text-xs font-medium hover:bg-[#964555] min-h-[38px]"
                >
                  {isOwner ? 'I’m on it ♡' : 'Thank you ♡'}
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Personal Cycle Early-Warning Fingerprint */}
      {(fingerprint.activeSignalMessage || fingerprint.cues.length > 0) && (
        <section
          className={`rounded-2xl border p-5 sm:p-6 space-y-3.5 ${
            fingerprint.activeSignalMessage
              ? 'bg-[#F9EBEF]/75 border-[#E9CFD6]'
              : 'bg-white border-[#E8DFD5]'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#6E506B] inline-flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5" />
                Personal pre-period fingerprint · {fingerprint.cyclesAnalyzed}{' '}
                {fingerprint.cyclesAnalyzed === 1 ? 'cycle' : 'cycles'} learned
              </p>
              <h2 className="font-display text-xl text-[#2B2420] mt-0.5">
                {fingerprint.activeSignalMessage
                  ? 'Early body cues active today'
                  : 'Your recurring pre-period signature'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('analytics')}
              className="text-xs font-medium text-[#6E506B] hover:underline underline-offset-4 self-start sm:self-auto whitespace-nowrap"
            >
              View full pattern →
            </button>
          </div>

          {fingerprint.activeSignalMessage && (
            <p className="text-xs sm:text-sm text-[#6B2F3B] leading-relaxed bg-white/80 border border-[#E9CFD6] rounded-xl px-4 py-3">
              {fingerprint.activeSignalMessage}
            </p>
          )}

          {fingerprint.cues.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {fingerprint.cues.map((cue) => (
                <div
                  key={cue.key}
                  className={`p-3 rounded-xl border text-xs ${
                    cue.matchedNow
                      ? 'bg-white border-[#B85D6E]/55 text-[#6B2F3B]'
                      : 'bg-[#FAF6F1]/75 border-[#EFE7DD] text-[#2B2420]'
                  }`}
                >
                  <p className="font-semibold flex items-center justify-between gap-1">
                    <span className="truncate">{cue.label}</span>
                    {cue.matchedNow && (
                      <span className="text-[10px] font-medium text-[#B85D6E] shrink-0">
                        Active
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-[#6B5F56] font-mono-nums mt-1">
                    {cue.cycleHits}/{cue.cyclesAnalyzed} cycles · ~{cue.medianLeadDays}d before
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Unlocked Open-When Time Capsules */}
      {unlockedCapsules.length > 0 && (
        <section className="bg-[#F9EBEF]/75 border border-[#E9CFD6] rounded-2xl p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#964555]">
              <MailOpen className="w-4 h-4" />
              <span>Open-When letters unlocked for you today ♡</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('memories')}
              className="text-xs font-medium text-[#964555] hover:underline"
            >
              All capsules →
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {unlockedCapsules.slice(0, 2).map((cap) => (
              <div key={cap.memory.id} className="bg-white border border-[#E9CFD6] rounded-xl p-4 space-y-2">
                <p className="text-[11px] text-[#964555]">
                  {describeCapsuleTrigger(cap.trigger)} · From {cap.memory.authorName}
                </p>
                <p className="font-display text-lg text-[#2B2420]">{cap.title}</p>
                {cap.memory.body && (
                  <p className="text-xs text-[#6B5F56] leading-relaxed whitespace-pre-wrap">
                    {cap.memory.body}
                  </p>
                )}
                {cap.memory.mediaData && cap.memory.mediaData.startsWith('data:audio') && (
                  <audio controls src={cap.memory.mediaData} className="w-full h-8" preload="metadata" />
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* On This Day Flashback */}
      {onThisDay.length > 0 && (
        <section className="px-5 py-4 rounded-2xl bg-[#F2ECF1]/75 border border-[#D9CBD8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-[#6E506B] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              On this day in our story ({onThisDay[0].memoryDate})
            </p>
            <p className="text-sm font-medium text-[#2B2420]">{onThisDay[0].title}</p>
            {onThisDay[0].body && <p className="text-xs text-[#6B5F56]">{onThisDay[0].body}</p>}
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('memories')}
            className="text-xs font-medium text-[#6E506B] hover:underline whitespace-nowrap shrink-0"
          >
            Open Vault →
          </button>
        </section>
      )}

      {/* One-Tap Care Signals & Order-From-Me Love Menu */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg text-[#2B2420]">{t.careSignalsTitle}</h2>
            <p className="text-xs text-[#6B5F56]">
              Let {partnerName} know how you feel in one tap — alerts his screen and drops into chat.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onSendPulse()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F9EBEF] text-[#964555] text-xs font-medium hover:bg-[#F2DCE3] self-start sm:self-auto whitespace-nowrap min-h-[38px]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {t.thinkingOfYou}
          </button>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {CARE_SIGNAL_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => void onSendCareSignal(opt.key, opt.label)}
              className="px-3.5 py-2 rounded-xl border border-[#E8DFD5] bg-[#FAF6F1]/70 text-xs font-medium text-[#2B2420] hover:bg-[#F9EBEF] hover:border-[#E9CFD6] hover:text-[#964555] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              {opt.short}
            </button>
          ))}
        </div>

        {/* Order From Me Love Menu Coupons */}
        <div className="pt-3 border-t border-[#EFE7DD] space-y-2">
          <p className="text-xs font-medium text-[#6E506B] flex items-center gap-1.5">
            <Gift className="w-3.5 h-3.5" />
            “Order from {partnerName}” love menu coupons
          </p>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {LOVE_MENU_ORDERS.map((ord) => (
              <button
                key={ord.key}
                type="button"
                onClick={() => void onSendCareSignal(ord.key, ord.label)}
                className="px-3.5 py-2 rounded-xl border border-[#D9CBD8] bg-[#F2ECF1]/60 text-xs font-medium text-[#553C53] hover:bg-[#F2ECF1] transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
              >
                {ord.short}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Consent-Scoped Live Support Battery & Flare-Up Playbook */}
      <SupportProtocolCard
        spaceId={spaceId}
        user={user}
        herName={herName}
        partnerName={partnerName}
        todayKey={todayKey}
        memories={memories}
        onNotifyPartnerSos={() =>
          onSendCareSignal('cramps', 'Flare-Up SOS active — please check my Flare-Up Playbook 🫂')
        }
      />

      {/* One-Tap Today Check-In (Hydration, Flow, Pain, Mood, Energy) */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs text-[#6B5F56] font-mono-nums">
              Quick check-in ·{' '}
              {selectedDateKey === todayKey
                ? 'Today'
                : format(parseISO(selectedDateKey), 'EEE, MMM d')}
            </p>
            <h2 className="font-display text-xl text-[#2B2420]">
              How are you feeling right now?
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenLog(selectedDateKey)}
            className="text-xs font-medium text-[#964555] hover:underline underline-offset-4 self-start sm:self-auto whitespace-nowrap"
          >
            Open full daily sheet (BBT / LH / Notes) →
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2 border-t border-[#EFE7DD]">
          {/* Left: Hydration Goal Bar + Quick Flow + Pain Stepper */}
          <div className="lg:col-span-6 space-y-5">
            {/* Hydration Bar */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#2B2420] inline-flex items-center gap-1.5">
                  <Droplets className="w-3.5 h-3.5 text-[#4E6E5B]" />
                  Hydration
                </span>
                <span className="font-mono-nums text-[#4E6E5B] font-medium">
                  {formatWater(currentWaterMl, profile.preferredWaterUnit)} /{' '}
                  {formatWater(waterGoalMl, profile.preferredWaterUnit)} ({waterPct}%)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-[#EFE7DD] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#4E6E5B] transition-all duration-300"
                  style={{ width: `${waterPct}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={savingQuickAction}
                  onClick={() => void handleAdjustWater(250)}
                  className="px-3 py-1.5 rounded-xl bg-[#EAF1EC] border border-[#C9D9CF] text-xs font-medium text-[#2F4A3A] hover:bg-[#DCE9DF] min-h-[38px] whitespace-nowrap"
                >
                  +250 ml glass
                </button>
                <button
                  type="button"
                  disabled={savingQuickAction}
                  onClick={() => void handleAdjustWater(500)}
                  className="px-3 py-1.5 rounded-xl bg-[#EAF1EC] border border-[#C9D9CF] text-xs font-medium text-[#2F4A3A] hover:bg-[#DCE9DF] min-h-[38px] whitespace-nowrap"
                >
                  +500 ml bottle
                </button>
                {currentWaterMl > 0 && (
                  <button
                    type="button"
                    disabled={savingQuickAction}
                    onClick={() => void handleAdjustWater(-250)}
                    className="px-3 py-1.5 rounded-xl border border-[#E8DFD5] text-xs text-[#6B5F56] hover:bg-[#FAF6F1] min-h-[38px]"
                  >
                    −250 ml
                  </button>
                )}
              </div>
            </div>

            {/* Quick Flow Selector */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#2B2420]">Flow level</p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_FLOW_OPTIONS.map((opt) => {
                  const active = currentFlow === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={savingQuickAction}
                      onClick={() => void handleSelectQuickFlow(opt.value)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors min-h-[38px] ${
                        active
                          ? 'bg-[#B85D6E] border-[#B85D6E] text-white'
                          : 'bg-[#FAF6F1]/70 border-[#E8DFD5] text-[#2B2420] hover:bg-[#F9EBEF]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pain Comfort Stepper */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div>
                <p className="text-xs font-medium text-[#2B2420]">Cramp / pain level</p>
                <p className="text-[11px] text-[#6B5F56] font-mono-nums">
                  {currentPain === 0
                    ? '0/10 · Comfortable'
                    : currentPain <= 3
                    ? `${currentPain}/10 · Mild`
                    : currentPain <= 6
                    ? `${currentPain}/10 · Moderate`
                    : `${currentPain}/10 · Strong — take it easy`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease pain level"
                  disabled={savingQuickAction || currentPain <= 0}
                  onClick={() => void handleAdjustPain(-1)}
                  className="w-10 h-10 rounded-xl border border-[#E8DFD5] bg-[#FAF6F1] flex items-center justify-center text-[#2B2420] hover:bg-[#F3ECE3] disabled:opacity-40"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="font-mono-nums text-base font-semibold text-[#2B2420] w-8 text-center">
                  {currentPain}
                </span>
                <button
                  type="button"
                  aria-label="Increase pain level"
                  disabled={savingQuickAction || currentPain >= 10}
                  onClick={() => void handleAdjustPain(1)}
                  className="w-10 h-10 rounded-xl border border-[#E8DFD5] bg-[#FAF6F1] flex items-center justify-center text-[#2B2420] hover:bg-[#F3ECE3] disabled:opacity-40"
                >
                  <Plus className="w-4 h-4" />
                </button>
                {currentPain >= 4 && (
                  <button
                    type="button"
                    onClick={onOpenReliefMode}
                    className="ml-1 inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#F2ECF1] border border-[#D9CBD8] text-xs font-medium text-[#6E506B] min-h-[40px] whitespace-nowrap"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    Relief mode
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right: Mood Check-In + Energy Level */}
          <div className="lg:col-span-6 space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#2B2420]">Mood check-in</p>
              <div className="flex flex-wrap gap-2">
                {QUICK_MOOD_OPTIONS.map((mood) => {
                  const active = currentMoods.includes(mood);
                  return (
                    <button
                      key={mood}
                      type="button"
                      disabled={savingQuickAction}
                      onClick={() => void handleToggleMood(mood)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors min-h-[38px] ${
                        active
                          ? 'bg-[#2B2420] border-[#2B2420] text-white'
                          : 'bg-[#FAF6F1]/70 border-[#E8DFD5] text-[#2B2420] hover:bg-[#F3ECE3]'
                      }`}
                    >
                      {mood}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <p className="font-medium text-[#2B2420]">Energy today</p>
                <span className="font-mono-nums text-[#6B5F56]">{currentEnergy}/5</span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {[
                  { lvl: 1, label: 'Very low' },
                  { lvl: 2, label: 'Low' },
                  { lvl: 3, label: 'Steady' },
                  { lvl: 4, label: 'Good' },
                  { lvl: 5, label: 'High' },
                ].map((opt) => {
                  const active = currentEnergy === opt.lvl;
                  return (
                    <button
                      key={opt.lvl}
                      type="button"
                      disabled={savingQuickAction}
                      onClick={() => void handleSetEnergy(opt.lvl)}
                      className={`py-2 px-1.5 rounded-xl border text-center transition-colors min-h-[44px] ${
                        active
                          ? 'bg-[#4E6E5B] border-[#4E6E5B] text-white'
                          : 'bg-[#FAF6F1]/70 border-[#E8DFD5] text-[#2B2420] hover:bg-[#EAF1EC]'
                      }`}
                    >
                      <span className="block font-mono-nums text-xs font-semibold">{opt.lvl}</span>
                      <span className={`block text-[10px] truncate ${active ? 'text-white/90' : 'text-[#6B5F56]'}`}>
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Symptom-to-Home-Remedy Smart Match */}
        {matchedRemedies.length > 0 && (
          <div className="pt-4 border-t border-[#EFE7DD] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#4E6E5B]">Gentle remedies matched to today</p>
              <button
                type="button"
                onClick={onOpenReliefMode}
                className="text-xs font-medium text-[#6E506B] hover:underline"
              >
                Open Relief Mode →
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {matchedRemedies.map((rem) => (
                <div key={rem.symptom} className="p-3.5 rounded-xl bg-[#EAF1EC]/60 border border-[#C9D9CF] space-y-1">
                  <p className="text-[11px] font-semibold text-[#2F4A3A]">{rem.symptom}</p>
                  <p className="text-xs font-medium text-[#2B2420]">{rem.remedy}</p>
                  <p className="text-[11px] text-[#6B5F56] leading-relaxed">{rem.quickTip}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Why I Love You Today Love Jar + Phase-Matched Date Night Spinner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-[#F9EBEF]/70 border border-[#E9CFD6] rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#964555] inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                “Why I Love You Today” Jar
              </p>
              <button
                type="button"
                onClick={() => {
                  setJarOffset((o) => o + 1);
                  setJarSavedNotice(false);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E9CFD6] text-xs font-medium text-[#964555] hover:bg-[#FAF6F1]"
              >
                <RefreshCw className="w-3 h-3" />
                Pull another note
              </button>
            </div>
            <h3 className="font-display text-2xl text-[#2B2420]">{activeJarNote.headline}</h3>
            <p className="text-sm text-[#6B2F3B] leading-relaxed">{activeJarNote.body}</p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E9CFD6]/80">
            <span className="text-[11px] text-[#964555]">
              — {activeJarNote.author || partnerName}
            </span>
            <button
              type="button"
              onClick={async () => {
                await addMemory(spaceId, user, herName, {
                  kind: 'note',
                  title: activeJarNote.headline,
                  body: activeJarNote.body,
                  memoryDate: todayKey,
                  pinned: true,
                });
                setJarSavedNotice(true);
              }}
              className="text-xs font-medium text-[#964555] hover:underline"
            >
              {jarSavedNotice ? 'Saved to Vault ♡' : 'Pin & save to Vault ♡'}
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E8DFD5] rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold text-[#4E6E5B] uppercase tracking-wider">
                {phaseMeta.label} date idea
              </p>
              <button
                type="button"
                onClick={() => setDateIdx((i) => i + 1)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DCD2C7] text-xs font-medium text-[#2B2420] hover:bg-[#FAF6F1]"
              >
                <RefreshCw className="w-3 h-3" />
                Spin
              </button>
            </div>
            <h3 className="font-display text-xl text-[#2B2420]">{activeDateIdea.title}</h3>
            <p className="text-xs text-[#6B5F56] leading-relaxed">{activeDateIdea.detail}</p>
          </div>
          <button
            type="button"
            onClick={() =>
              void onSendQuickNote(
                `Let’s try this ${phaseMeta.label.toLowerCase()} date idea soon: ${activeDateIdea.title} ♡`,
              )
            }
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FAF6F1] border border-[#E8DFD5] text-xs font-medium text-[#2B2420] hover:bg-[#F9EBEF] hover:border-[#E9CFD6] hover:text-[#964555] min-h-[40px]"
          >
            <Send className="w-3.5 h-3.5" />
            Suggest to {partnerName} in Chat ♡
          </button>
        </div>
      </section>

      {/* Partner Comfort Card + Next Shared Countdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8">
          <ComfortCard profile={profile} snapshot={snapshot} onSaveComfort={onSaveComfort} />
        </div>
        <div className="lg:col-span-4 bg-white border border-[#E8DFD5] rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs text-[#6B5F56] inline-flex items-center gap-1.5">
              <CalendarHeart className="w-3.5 h-3.5 text-[#B85D6E]" />
              Our shared countdown
            </p>
            {upcomingCountdown ? (
              <div className="space-y-1.5 pt-1">
                <p className="font-display text-2xl text-[#2B2420] leading-snug">
                  {upcomingCountdown.item.emoji || '♡'} {upcomingCountdown.item.title}
                </p>
                <p className="font-mono-nums text-sm font-semibold text-[#964555]">
                  {upcomingCountdown.diffDays === 0
                    ? 'Happening today!'
                    : `${upcomingCountdown.diffDays} ${
                        upcomingCountdown.diffDays === 1 ? 'day' : 'days'
                      } to go`}
                </p>
                <p className="text-xs text-[#6B5F56] font-mono-nums">
                  {format(parseISO(upcomingCountdown.item.targetDate), 'MMMM d, yyyy')}
                </p>
              </div>
            ) : (
              <div className="space-y-1.5 pt-1">
                <p className="font-display text-xl text-[#2B2420]">Add a special date</p>
                <p className="text-xs text-[#6B5F56] leading-relaxed">
                  Track your next date, trip, or anniversary in your private Memory Vault so you both see the countdown here.
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('memories')}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FAF6F1] border border-[#E8DFD5] text-xs font-medium text-[#2B2420] hover:bg-[#F9EBEF] hover:border-[#E9CFD6] hover:text-[#964555] transition-colors min-h-[42px]"
          >
            <CalendarHeart className="w-3.5 h-3.5" />
            Open Memory Vault
          </button>
        </div>
      </section>

      {/* After-Storm Debrief: Builds Partner's "What Always Works For Her" Playbook */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#4E6E5B]">
              After-storm reflection · {whatWorksPlaybook.totalReviews} saved{' '}
              {whatWorksPlaybook.totalReviews === 1 ? 'review' : 'reviews'}
            </p>
            <h2 className="font-display text-xl text-[#2B2420] mt-0.5">
              What actually helped most recently?
            </h2>
            <p className="text-xs text-[#6B5F56] mt-0.5">
              Every reflection trains {partnerName}’s “What Always Works For {herName}” playbook so tough days get softer each month.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDebriefOpen((v) => !v);
              setDebriefSavedMsg('');
            }}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#EAF1EC] border border-[#C9D9CF] text-xs font-medium text-[#2F4A3A] hover:bg-[#DCE9DF] min-h-[40px] self-start sm:self-auto whitespace-nowrap"
          >
            <span>{debriefOpen ? 'Close reflection' : 'Log what helped'}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${debriefOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>

        {debriefSavedMsg && (
          <p className="text-xs text-[#2F4A3A] bg-[#EAF1EC] border border-[#C9D9CF] rounded-xl px-4 py-2.5">
            {debriefSavedMsg}
          </p>
        )}

        {debriefOpen && (
          <form onSubmit={(e) => void handleSaveDebrief(e)} className="space-y-3 pt-2 border-t border-[#EFE7DD]">
            <p className="text-xs font-medium text-[#2B2420]">Tap everything that genuinely eased your day</p>
            <div className="flex flex-wrap gap-2">
              {AFTER_STORM_HELP_OPTIONS.map((opt) => {
                const active = debriefTags.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleToggleDebriefTag(opt)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors min-h-[38px] ${
                      active
                        ? 'bg-[#4E6E5B] border-[#4E6E5B] text-white'
                        : 'bg-[#FAF6F1]/70 border-[#E8DFD5] text-[#2B2420] hover:bg-[#EAF1EC]'
                    }`}
                  >
                    {active && <Check className="w-3 h-3 shrink-0" />}
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <input
                type="text"
                maxLength={240}
                value={debriefNote}
                onChange={(e) => setDebriefNote(e.target.value)}
                placeholder={`One sweet tip for ${partnerName} next month (optional)...`}
                className="flex-1 min-w-0 px-3.5 py-2 rounded-xl border border-[#DCD2C7] text-xs bg-[#FAF6F1]/60 focus:bg-white focus:border-[#4E6E5B] focus:outline-none min-h-[40px]"
              />
              <button
                type="submit"
                disabled={debriefSaving || (debriefTags.length === 0 && !debriefNote.trim())}
                className="px-4 py-2 rounded-xl bg-[#4E6E5B] text-white text-xs font-medium hover:bg-[#3E5A49] disabled:opacity-45 min-h-[40px] whitespace-nowrap shrink-0"
              >
                {debriefSaving ? 'Saving...' : 'Save reflection ♡'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Personal Smart Discoveries & 7-Day Energy Forecast */}
      {(smartDiscoveries.length > 0 || hasCycleAnchor) && (
        <section className="space-y-4">
          {smartDiscoveries.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
            </div>
          )}

          <div className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl text-[#2B2420]">Next 7 days outlook</h2>
              <span className="text-[11px] font-mono-nums text-[#6B5F56]">Energy 1–5</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              {sevenDayForecast.map((d) => {
                const meta = PHASE_META[d.phase];
                return (
                  <div
                    key={d.dateKey}
                    className="p-3 rounded-xl bg-[#FAF6F1]/75 border border-[#EFE7DD] flex flex-col justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#2B2420]">
                        {d.dayShort}{' '}
                        <span className="font-mono-nums font-normal text-[#6B5F56]">{d.dateShort}</span>
                      </p>
                      <p className="text-[11px] font-medium mt-0.5" style={{ color: meta.color }}>
                        {meta.shortLabel} · D{d.cycleDay}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[11px] text-[#2B2420] leading-tight">{d.outlook}</p>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((bar) => (
                          <span
                            key={bar}
                            className={`h-1.5 flex-1 rounded-full ${
                              bar <= d.energyScore ? 'bg-[#4E6E5B]' : 'bg-[#E8DFD5]'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Cycle-Synced Daily Wellness (South Indian & Global Home-Friendly) */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs text-[#6B5F56]">
              {phaseMeta.label} · <span className="font-tamil">{wellnessPlan.tamilHeadline}</span>
            </p>
            <h2 className="font-display text-xl text-[#2B2420]">{t.wellnessTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onOpenReliefMode}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E506B] hover:underline underline-offset-4 self-start sm:self-auto"
          >
            <Flame className="w-3.5 h-3.5" />
            Open Relief Mode
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-[#FAF6F1] border border-[#EFE7DD] space-y-1">
            <p className="font-semibold text-[#964555]">{t.nourish}</p>
            <p className="text-[#2B2420] leading-relaxed">{wellnessPlan.foods}</p>
          </div>
          <div className="p-4 rounded-xl bg-[#FAF6F1] border border-[#EFE7DD] space-y-1">
            <p className="font-semibold text-[#4E6E5B]">{t.move}</p>
            <p className="text-[#2B2420] leading-relaxed">{wellnessPlan.movement}</p>
          </div>
          <div className="p-4 rounded-xl bg-[#FAF6F1] border border-[#EFE7DD] space-y-1">
            <p className="font-semibold text-[#6E506B]">{t.sleep}</p>
            <p className="text-[#2B2420] leading-relaxed">{wellnessPlan.sleep}</p>
          </div>
          <div className="p-4 rounded-xl bg-[#FAF6F1] border border-[#EFE7DD] space-y-1">
            <p className="font-semibold text-[#A8743E]">{t.skin}</p>
            <p className="text-[#2B2420] leading-relaxed">{wellnessPlan.skin}</p>
          </div>
        </div>
      </section>

      {/* Horizontal 14-day quick scroller + Selected Day Entry */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl text-[#2B2420]">
              Recent days <span className="text-sm font-sans font-normal text-[#6B5F56]">(tap any day to inspect or update)</span>
            </h2>
            <p className="text-xs text-[#6B5F56] mt-0.5">
              {selectedLog
                ? `Flow: ${selectedLog.flow} · Pain: ${selectedLog.painLevel}/10 · Energy: ${selectedLog.energy}/5`
                : 'Click any date to log symptoms, BBT, hydration, or notes.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenLog(selectedDateKey)}
            className="text-sm font-medium text-[#964555] hover:underline underline-offset-4 whitespace-nowrap self-start sm:self-auto"
          >
            {selectedLog ? 'Update day' : 'Log this day'}
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {scrollerDays.map((d) => {
            const key = format(d, 'yyyy-MM-dd');
            const log = dailyLogs[key];
            const isSelected = key === selectedDateKey;
            const hasFlow = log && log.flow !== 'none';
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectDate(key)}
                className={`flex flex-col items-center justify-center min-w-[46px] min-h-[60px] px-2 py-1.5 rounded-xl border transition-colors shrink-0 ${
                  isSelected
                    ? 'bg-[#2B2420] border-[#2B2420] text-white'
                    : hasFlow
                    ? 'bg-[#F9EBEF] border-[#E9CFD6] text-[#964555]'
                    : 'bg-[#FAF6F1]/50 border-[#E8DFD5] text-[#2B2420] hover:bg-[#F3ECE3]'
                }`}
              >
                <span className={`text-[10px] font-medium ${isSelected ? 'text-white/75' : 'text-[#6B5F56]'}`}>
                  {format(d, 'EEE')}
                </span>
                <span className="font-mono-nums text-sm font-semibold mt-0.5">{format(d, 'd')}</span>
                <span className="h-1.5 mt-0.5 flex items-center">
                  {log && (
                    <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white' : hasFlow ? 'bg-[#B85D6E]' : 'bg-[#4E6E5B]'}`} />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {selectedLog && (
          <div className="pt-4 border-t border-[#EFE7DD] grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="flex items-start gap-2">
              <Moon className="w-4 h-4 text-[#6E506B] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-[#6B5F56]">Sleep</p>
                <p className="font-mono-nums text-sm font-medium text-[#2B2420]">
                  {selectedLog.sleepHours ? `${selectedLog.sleepHours} hrs` : '—'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Droplets className="w-4 h-4 text-[#4E6E5B] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-[#6B5F56]">Hydration</p>
                <p className="font-mono-nums text-sm font-medium text-[#2B2420]">
                  {selectedLog.waterMl ? formatWater(selectedLog.waterMl, profile.preferredWaterUnit) : '—'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Thermometer className="w-4 h-4 text-[#B85D6E] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-[#6B5F56]">BBT</p>
                <p className="font-mono-nums text-sm font-medium text-[#2B2420]">
                  {selectedLog.bbtC ? `${formatTemp(selectedLog.bbtC, profile.preferredTempUnit)}°${profile.preferredTempUnit}` : '—'}
                </p>
              </div>
            </div>
            <div>
              <p className="text-xs text-[#6B5F56]">Symptoms</p>
              <p className="text-xs text-[#2B2420] mt-0.5 truncate">
                {selectedLog.symptoms?.length ? selectedLog.symptoms.join(', ') : 'None logged'}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Care Guidance + Daily Checklist */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E8DFD5] rounded-2xl overflow-hidden flex flex-col">
          <div className="h-44 sm:h-48 relative bg-[#EFE7DD] overflow-hidden">
            {!careImgFailed ? (
              <img
                src="/src/assets/images/phase_care_editorial_1798819809509.jpg"
                alt="Minimalist linen journal, glass of water, dried sage sprig, and pale rose dish"
                referrerPolicy="no-referrer"
                onError={() => setCareImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#EAF1EC] via-[#FAF6F1] to-[#F9EBEF]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#2B2420]/70 via-[#2B2420]/20 to-transparent flex items-end p-6">
              <div>
                <p className="text-xs text-white/85 font-medium">
                  {phaseMeta.label} (<span className="font-tamil">{phaseMeta.tamilLabel}</span>)
                </p>
                <h3 className="font-display text-2xl text-white">{careGuide.title}</h3>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-4 flex-1">
            <ul className="space-y-1.5 text-sm text-[#2B2420] leading-relaxed">
              {tips.map((tip, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#4E6E5B] shrink-0" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#EFE7DD]">
              <div>
                <p className="text-xs font-semibold text-[#2B2420] mb-1">Nourish</p>
                <p className="text-xs text-[#6B5F56] leading-relaxed">{careGuide.nutrition[0]}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#2B2420] mb-1">Move</p>
                <p className="text-xs text-[#6B5F56] leading-relaxed">{careGuide.movement[0]}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#2B2420] mb-1">Rest</p>
                <p className="text-xs text-[#6B5F56] leading-relaxed">{careGuide.restAndMind[0]}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl text-[#2B2420]">Checklist &amp; reminders</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('reminders')}
              className="text-xs font-medium text-[#6B5F56] hover:text-[#2B2420]"
            >
              Manage
            </button>
          </div>

          {activeMeds.length > 0 && (
            <div className="space-y-2">
              {activeMeds.map((med) => {
                const taken = (selectedLog?.medicationsTaken || []).includes(med.id);
                const streak = getMedicationStreak(med.id, dailyLogs, todayKey);
                return (
                  <button
                    key={med.id}
                    type="button"
                    onClick={() => onToggleMedTaken(selectedDateKey, med.id)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition-colors min-h-[46px] ${
                      taken ? 'bg-[#EAF1EC] border-[#C9D9CF]' : 'bg-[#FAF6F1]/50 border-[#E8DFD5]'
                    }`}
                  >
                    <div>
                      <p className={`text-sm font-medium ${taken ? 'line-through text-[#4E6E5B]' : 'text-[#2B2420]'}`}>
                        {med.name}{' '}
                        {streak >= 2 && (
                          <span className="ml-1.5 font-mono-nums text-[11px] font-medium text-[#4E6E5B]">
                            · {streak}d streak
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-[#6B5F56]">
                        {[med.dosage, med.reminderTime].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <span className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${taken ? 'bg-[#4E6E5B] border-[#4E6E5B] text-white' : 'border-[#CFC5BA]'}`}>
                      {taken && <Check className="w-3 h-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="space-y-1.5 pt-2 border-t border-[#EFE7DD]">
            {dueReminders.length === 0 ? (
              <p className="text-xs text-[#6B5F56]">No phase-matched reminders today.</p>
            ) : (
              dueReminders.map((rem) => (
                <div key={rem.id} className="flex items-start justify-between gap-3 py-2 border-b border-[#F3ECE3] last:border-b-0">
                  <div>
                    <p className="text-sm text-[#2B2420]">{rem.title}</p>
                    {rem.notes && <p className="text-xs text-[#6B5F56]">{rem.notes}</p>}
                  </div>
                  <span className="font-mono-nums text-xs text-[#6B5F56] shrink-0">{rem.timeOfDay}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
