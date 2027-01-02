import { FormEvent, useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { User } from 'firebase/auth';
import {
  Activity,
  ArrowRight,
  Battery,
  CalendarDays,
  CalendarHeart,
  Check,
  Coffee,
  Gift,
  Heart,
  MailOpen,
  MessageCircleHeart,
  Mic,
  Phone,
  RefreshCw,
  Send,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Video,
} from 'lucide-react';
import {
  buildSevenDayForecast,
  computeCycleFingerprint,
  computeCycles,
  CycleSnapshot,
} from '../lib/analytics';
import {
  AfterStormDebrief,
  BATTERY_META,
  buildWhatWorksPlaybook,
  DATE_NIGHT_IDEAS,
  DEFAULT_SUPPORT_PROTOCOL,
  encodeCapsuleTitle,
  encodeLoveJarTitle,
  encodeReliefVoiceTitle,
  getOnThisDayMemories,
  parseMemoryCategory,
  PARTNER_CARE_KIT_ITEMS,
  SupportProtocolData,
} from '../lib/coupleFeatures';
import { addMemory, CareSignal, CountdownItem, deleteMemory, MemoryItem } from '../lib/memoryService';
import { PHASE_WELLNESS_PLANS } from '../lib/wellnessGuide';
import { CyclePhase, CycleRecord, DailyLog, PHASE_META, UserProfile } from '../types/health';
import { CycleRing } from './CycleRing';
import { HoldHeartbeatButton } from './HoldHeartbeatButton';
import { VoiceNoteRecorder } from './VoiceNoteRecorder';

export const PARTNER_SUPPORT_SIGNALS = [
  { key: 'bringing-tea', label: 'Bringing your favorite warm drink soon ☕', short: 'Warm drink ☕' },
  { key: 'bringing-snacks', label: 'Snacks & comfort treats on the way 🍫', short: 'Snacks ready 🍫' },
  { key: 'big-hug', label: 'Sending you the biggest hug & love 🤍', short: 'Sending hug 🤍' },
  { key: 'call-anytime', label: 'Free to talk or video call whenever you want 📞', short: 'Call anytime 📞' },
  { key: 'rest-easy', label: 'No rush today — take all the quiet rest you need 🌙', short: 'Rest easy 🌙' },
] as const;

interface PartnerPhasePlaybook {
  howSheFeels: string;
  actionTips: string[];
  prepChecklist: string[];
}

const PARTNER_PLAYBOOK: Record<CyclePhase, PartnerPhasePlaybook> = {
  menstrual: {
    howSheFeels: 'Lower energy, physical sensitivity or cramps, and a stronger need for warmth, patience, and calm.',
    actionTips: [
      'Take small chores or decisions off her plate before she has to ask.',
      'Offer warmth (heating pad, warm rasam, ginger/jeera tea, or dark chocolate) without crowding her.',
      'Keep plans super gentle — soft company, a comforting movie, or quiet cuddles.',
    ],
    prepChecklist: [
      'Warm drink or soothing tea ready',
      'Heat pad / warm blanket nearby',
      'Favorite comfort snack stocked',
      'Zero-pressure evening plans',
    ],
  },
  follicular: {
    howSheFeels: 'Energy, clarity, and optimism are rising — she may feel excited to tackle ideas and go out.',
    actionTips: [
      'Celebrate her energy — plan a fun coffee date, walk, or outdoor hangout.',
      'Ask what she’s excited about this week and cheer her on.',
      'Great week for shared adventures or catching up on special memories together.',
    ],
    prepChecklist: [
      'Plan a fun walk or cafe date',
      'Compliment her momentum',
      'Snap a photo for your Memory Vault',
    ],
  },
  ovulatory: {
    howSheFeels: 'Peak confidence, warmth, and social energy — connection and affectionate words land deeply.',
    actionTips: [
      'Tell her specifically what you adore about her today.',
      'Plan an intentional dinner date or a long, unhurried evening call.',
      'Keep cold water / coconut water handy if the weather is warm.',
    ],
    prepChecklist: [
      'Plan quality one-on-one time',
      'Share a thoughtful compliment',
      'Add a milestone or note to Vault',
    ],
  },
  luteal: {
    howSheFeels: 'Energy gradually dips; mood sensitivity, cravings, or bloating can build in the final days.',
    actionTips: [
      'Lead with extra patience and reassurance — don’t take small frustrations personally.',
      'Surprise her with her favorite snack or a sweet “thinking of you” text.',
      'Remind her she’s doing great and help wind down early at night.',
    ],
    prepChecklist: [
      'Stock her favorite sweet/warm snacks',
      'Keep check-in messages warm & reassuring',
      'Watch period countdown for prep days',
    ],
  },
};

interface PartnerCareViewProps {
  spaceId: string;
  user: User;
  myName: string;
  partnerName: string;
  profile: UserProfile;
  cycles: CycleRecord[];
  snapshot: CycleSnapshot;
  todayLog?: DailyLog;
  dailyLogs?: Record<string, DailyLog>;
  careSignals: CareSignal[];
  memories: MemoryItem[];
  countdowns: CountdownItem[];
  uid: string;
  onAckCareSignal: (signalId: string) => Promise<void>;
  onSendSupportSignal: (key: string, label: string) => Promise<void>;
  onSendPulse: () => Promise<void>;
  onSendHeartbeat: () => Promise<void>;
  onSendQuickNote: (text: string) => Promise<void>;
  onStartCall: (type: 'video' | 'audio') => void;
  onOpenMonthlyCheckup: () => void;
  onSwitchToHerView: () => void;
  onNavigateTab: (tab: 'chat' | 'memories' | 'calendar' | 'analytics' | 'report' | 'reminders' | 'guide') => void;
}

export function PartnerCareView({
  spaceId,
  user,
  myName,
  partnerName,
  profile,
  cycles,
  snapshot,
  todayLog,
  dailyLogs = {},
  careSignals,
  memories,
  countdowns,
  uid,
  onAckCareSignal,
  onSendSupportSignal,
  onSendPulse,
  onSendHeartbeat,
  onSendQuickNote,
  onStartCall,
  onOpenMonthlyCheckup,
  onSwitchToHerView,
  onNavigateTab,
}: PartnerCareViewProps) {
  const [quickNote, setQuickNote] = useState('');
  const [sendingNote, setSendingNote] = useState(false);
  const [checkedPrep, setCheckedPrep] = useState<Record<string, boolean>>({});
  const [checkedKit, setCheckedKit] = useState<Record<string, boolean>>({});
  const [checkedSosSteps, setCheckedSosSteps] = useState<Record<string, boolean>>({});
  const [showKitAlways, setShowKitAlways] = useState(false);

  // Love Studio: Relief voice note + Quick Love Jar / Open-When composer
  const [voiceDraft, setVoiceDraft] = useState('');
  const [voiceSaving, setVoiceSaving] = useState(false);
  const [studioMode, setStudioMode] = useState<'lovejar' | 'capsule'>('lovejar');
  const [studioTitle, setStudioTitle] = useState('');
  const [studioBody, setStudioBody] = useState('');
  const [studioSavedMsg, setStudioSavedMsg] = useState('');
  const [studioSaving, setStudioSaving] = useState(false);
  const [dateIdx, setDateIdx] = useState(0);

  const phaseMeta = PHASE_META[snapshot.phase];
  const wellnessPlan = PHASE_WELLNESS_PLANS[snapshot.phase];
  const playbook = PARTNER_PLAYBOOK[snapshot.phase];
  const hasCycleAnchor = Boolean(snapshot.currentCycleStart);

  const pendingIncoming = careSignals.filter((s) => !s.acknowledged && s.ownerId !== uid);
  const pendingOrders = pendingIncoming.filter((s) => s.signalKey.startsWith('order-'));
  const pendingUrgent = pendingIncoming.filter((s) => !s.signalKey.startsWith('order-'));

  const computedCycles = useMemo(
    () => computeCycles(cycles, profile.typicalPeriodLength || 5),
    [cycles, profile.typicalPeriodLength],
  );

  const sevenDayForecast = useMemo(
    () => buildSevenDayForecast(snapshot, computedCycles, profile.lastPeriodStartDate),
    [snapshot, computedCycles, profile.lastPeriodStartDate],
  );

  const existingReliefVoice = useMemo(
    () => memories.find((m) => parseMemoryCategory(m).type === 'relief-voice'),
    [memories],
  );

  const { supportProtocol, whatWorksPlaybook } = useMemo(() => {
    let protocol: SupportProtocolData = DEFAULT_SUPPORT_PROTOCOL;
    const debriefs: AfterStormDebrief[] = [];
    for (const m of memories) {
      const cat = parseMemoryCategory(m);
      if (cat.type === 'support-protocol') {
        protocol = cat.protocol;
      } else if (cat.type === 'after-storm') {
        debriefs.push(cat.debrief);
      }
    }
    return {
      supportProtocol: protocol,
      whatWorksPlaybook: buildWhatWorksPlaybook(debriefs),
    };
  }, [memories]);

  const fingerprint = useMemo(
    () => computeCycleFingerprint(cycles, dailyLogs, snapshot),
    [cycles, dailyLogs, snapshot],
  );

  const onThisDay = useMemo(
    () => getOnThisDayMemories(memories, snapshot.todayKey),
    [memories, snapshot.todayKey],
  );

  const phaseDateIdeas = DATE_NIGHT_IDEAS[snapshot.phase];
  const activeDateIdea = phaseDateIdeas[dateIdx % phaseDateIdeas.length];

  // Find next upcoming shared countdown
  const upcomingCountdown = countdowns
    .map((c) => {
      const target = parseISO(c.targetDate);
      const now = parseISO(snapshot.todayKey);
      const diffDays = Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      return { item: c, diffDays };
    })
    .filter((entry) => entry.diffDays >= 0)
    .sort((a, b) => a.diffDays - b.diffDays)[0];

  const periodSoon =
    snapshot.daysUntilNextPeriod !== null &&
    snapshot.daysUntilNextPeriod >= 0 &&
    snapshot.daysUntilNextPeriod <= 5;

  const higherPainToday = typeof todayLog?.painLevel === 'number' && todayLog.painLevel >= 5;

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

  const handleSaveReliefVoice = async () => {
    if (!voiceDraft || voiceSaving) return;
    setVoiceSaving(true);
    setStudioSavedMsg('');
    try {
      if (existingReliefVoice) {
        await deleteMemory(spaceId, existingReliefVoice.id);
      }
      await addMemory(spaceId, user, myName, {
        kind: 'note',
        title: encodeReliefVoiceTitle(),
        body: `Calm voice comfort note from ${myName}`,
        memoryDate: snapshot.todayKey,
        mediaData: voiceDraft,
      });
      setVoiceDraft('');
      setStudioSavedMsg('Saved! Her Relief Mode now plays your voice note.');
    } finally {
      setVoiceSaving(false);
    }
  };

  const handleSaveStudioNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!studioBody.trim() || studioSaving) return;
    setStudioSaving(true);
    setStudioSavedMsg('');
    try {
      if (studioMode === 'lovejar') {
        await addMemory(spaceId, user, myName, {
          kind: 'note',
          title: encodeLoveJarTitle(studioTitle || 'Why I love you today'),
          body: studioBody,
          memoryDate: snapshot.todayKey,
        });
        setStudioSavedMsg('Dropped into her daily Love Jar ♡');
      } else {
        await addMemory(spaceId, user, myName, {
          kind: 'note',
          title: encodeCapsuleTitle('period-day1', studioTitle || 'Open on Day 1 of your period ♡'),
          body: studioBody,
          memoryDate: snapshot.todayKey,
        });
        setStudioSavedMsg('Sealed an Open-When letter for her next Period Day 1 ♡');
      }
      setStudioTitle('');
      setStudioBody('');
    } finally {
      setStudioSaving(false);
    }
  };

  const togglePrepItem = (label: string) => {
    setCheckedPrep((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const toggleKitItem = (label: string) => {
    setCheckedKit((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  return (
    <div className="space-y-7 animate-fade-in">
      {/* Top Partner Greeting + Immediate Connect Bar */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs text-[#6B5F56] font-mono-nums">
              {format(parseISO(snapshot.todayKey), 'EEEE, MMMM d, yyyy')} · Caring for{' '}
              <span className="font-medium text-[#964555]">{partnerName}</span>
            </p>
            <h1 className="font-display text-3xl sm:text-4xl text-[#2B2420] leading-tight mt-1">
              Hello, {myName}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
              <p className="text-xs text-[#964555] inline-flex items-center gap-1.5 font-display italic">
                <Heart className="w-3 h-3 fill-[#B85D6E] text-[#B85D6E]" />
                Partner Care Companion · <span className="font-tamil not-italic">அன்புடன்</span>
              </p>
              <button
                type="button"
                onClick={onSwitchToHerView}
                className="text-xs font-medium text-[#4E6E5B] hover:text-[#2F4A3A] underline underline-offset-4 whitespace-nowrap"
              >
                Preview {partnerName}&apos;s Today view →
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onNavigateTab('chat')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#B85D6E] text-white text-sm font-medium hover:bg-[#964555] transition-colors min-h-[44px] whitespace-nowrap"
            >
              <MessageCircleHeart className="w-4 h-4" />
              <span>Message {partnerName}</span>
            </button>
            <button
              type="button"
              onClick={() => onStartCall('video')}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2B2420] text-white text-sm font-medium hover:bg-[#3F3631] transition-colors min-h-[44px] whitespace-nowrap"
            >
              <Video className="w-4 h-4" />
              <span>Video call</span>
            </button>
            <button
              type="button"
              onClick={() => onStartCall('audio')}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-[#DCD2C7] text-[#2B2420] text-sm font-medium hover:bg-[#F3ECE3] transition-colors min-h-[44px] whitespace-nowrap"
            >
              <Phone className="w-4 h-4" />
              <span>Voice</span>
            </button>
            <button
              type="button"
              onClick={() => void onSendPulse()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#F9EBEF] border border-[#E9CFD6] text-[#964555] text-sm font-medium hover:bg-[#F2DCE3] transition-colors min-h-[44px] whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              <span>Love pulse</span>
            </button>
            <HoldHeartbeatButton partnerName={partnerName} onSend={onSendHeartbeat} compact />
          </div>
        </div>

        {/* Incoming Urgent Signals & Heartbeats from Her */}
        {pendingUrgent.length > 0 && (
          <div className="space-y-2.5">
            {pendingUrgent.map((sig) => (
              <div
                key={sig.id}
                className="p-4 sm:p-5 rounded-2xl bg-[#F9EBEF] border border-[#B85D6E]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <Heart className="w-5 h-5 fill-[#B85D6E] text-[#B85D6E] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-[#964555] uppercase tracking-wider">
                      {sig.signalKey === 'heartbeat'
                        ? `${sig.senderName} sent a live heartbeat ♡`
                        : `${sig.senderName} needs your care right now`}
                    </p>
                    <p className="text-base text-[#2B2420] font-medium mt-0.5">{sig.label}</p>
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
                    I’m on it ♡
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Redeemed Love Menu Care Promises to Fulfill */}
        {pendingOrders.length > 0 && (
          <div className="p-4 sm:p-5 rounded-2xl bg-[#F2ECF1]/80 border border-[#D9CBD8] space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#6E506B]">
              <Gift className="w-4 h-4" />
              <span>Care promises {partnerName} redeemed from her Love Menu</span>
            </div>
            <div className="space-y-2">
              {pendingOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-white border border-[#E8DFD5] rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <p className="text-sm font-medium text-[#2B2420]">{ord.label}</p>
                  <button
                    type="button"
                    onClick={() => void onAckCareSignal(ord.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#6E506B] text-white text-xs font-medium hover:bg-[#553C53] min-h-[36px] shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Promise fulfilled ♡
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Advance Period Heads-Up / High Comfort Alert */}
        {(periodSoon || higherPainToday) && (
          <div className="px-5 py-4 rounded-2xl bg-[#EAF1EC] border border-[#C9D9CF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-[#2F4A3A] uppercase tracking-wider">
                {higherPainToday ? 'Extra comfort needed today' : 'Period preparation heads-up'}
              </p>
              <p className="text-sm text-[#2B2420] leading-relaxed">
                {higherPainToday
                  ? `${partnerName} logged discomfort (${todayLog?.painLevel}/10) today. Keep things extra gentle — warm tea, heat pad, and reassurance help most right now.`
                  : snapshot.daysUntilNextPeriod === 0
                  ? `${partnerName}’s next period is predicted around today. Good time to stock up on her comfort favorites!`
                  : `${partnerName}’s next period may start in ~${snapshot.daysUntilNextPeriod} ${
                      snapshot.daysUntilNextPeriod === 1 ? 'day' : 'days'
                    }. ${wellnessPlan.partnerNudge}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onSendSupportSignal('bringing-snacks', PARTNER_SUPPORT_SIGNALS[1].label)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#4E6E5B] text-white text-xs font-medium hover:bg-[#3E5A49] shrink-0 min-h-[40px]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Tell her snacks are ready
            </button>
          </div>
        )}

        {/* Live Consent-Scoped Support Battery, Boundaries & Flare-Up SOS Playbook */}
        {(() => {
          const batteryMeta = BATTERY_META[supportProtocol.battery];
          const isSos = supportProtocol.battery === 'sos';
          const hasProtocolDetails =
            Boolean(supportProtocol.updatedDate) ||
            supportProtocol.careNeeds.length > 0 ||
            Boolean(supportProtocol.skipToday) ||
            isSos;

          if (!hasProtocolDetails) return null;

          return (
            <div
              className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${
                isSos
                  ? 'bg-[#F9EBEF] border-[#B85D6E]/55'
                  : 'bg-white border-[#E8DFD5]'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#6E506B] inline-flex items-center gap-1.5">
                    {isSos ? (
                      <ShieldAlert className="w-4 h-4 text-[#964555]" />
                    ) : (
                      <Battery className="w-4 h-4 text-[#4E6E5B]" />
                    )}
                    <span>
                      {partnerName}’s Live Capacity · {batteryMeta.label}
                    </span>
                  </p>
                  <p className="text-sm text-[#2B2420] leading-relaxed">
                    {batteryMeta.partnerSummary}
                  </p>
                </div>
                <span
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap self-start sm:self-auto ${batteryMeta.toneClass}`}
                >
                  {batteryMeta.shortLabel}
                </span>
              </div>

              {supportProtocol.careNeeds.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[#EFE7DD]">
                  <p className="text-[11px] font-semibold text-[#6B5F56] uppercase tracking-wider">
                    How she asked to be supported today
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {supportProtocol.careNeeds.map((need) => (
                      <span
                        key={need}
                        className="px-3 py-1.5 rounded-xl bg-[#FAF6F1] border border-[#E8DFD5] text-xs font-medium text-[#2B2420]"
                      >
                        {need}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {supportProtocol.skipToday && (
                <div className="px-4 py-3 rounded-xl bg-[#FAF6F1] border border-[#E8DFD5] text-xs text-[#2B2420]">
                  <span className="font-semibold text-[#964555]">Please skip today: </span>
                  {supportProtocol.skipToday}
                </div>
              )}

              {isSos && (
                <div className="p-4 rounded-xl bg-white border border-[#E9CFD6] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#964555] uppercase tracking-wider">
                      Her Flare-Up SOS Playbook
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        void onSendSupportSignal('rest-easy', PARTNER_SUPPORT_SIGNALS[4].label)
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#B85D6E] text-white text-xs font-medium hover:bg-[#964555] min-h-[34px] self-start sm:self-auto"
                    >
                      <Heart className="w-3.5 h-3.5" />
                      Send calm reassurance ♡
                    </button>
                  </div>
                  <div className="space-y-2">
                    {supportProtocol.flarePlan.map((step, idx) => {
                      const done = Boolean(checkedSosSteps[step]);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            setCheckedSosSteps((prev) => ({ ...prev, [step]: !prev[step] }))
                          }
                          className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left text-xs min-h-[42px] ${
                            done
                              ? 'bg-[#EAF1EC] border-[#C9D9CF] text-[#2F4A3A]'
                              : 'bg-[#FAF6F1]/70 border-[#E8DFD5] text-[#2B2420]'
                          }`}
                        >
                          <span className={done ? 'line-through font-medium' : ''}>
                            {idx + 1}. {step}
                          </span>
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                              done ? 'bg-[#4E6E5B] border-[#4E6E5B] text-white' : 'border-[#CFC5BA]'
                            }`}
                          >
                            {done && <Check className="w-2.5 h-2.5" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* Privacy-Safe Early Rhythm Cue / Advance Period Heads-Up */}
        {fingerprint.activeSignalMessage && !higherPainToday && !periodSoon && (
          <div className="px-5 py-4 rounded-2xl bg-[#F2ECF1]/75 border border-[#D9CBD8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-[11px] font-semibold text-[#6E506B] uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5" />
                Early rhythm heads-up
              </p>
              <p className="text-sm text-[#2B2420]">
                Her recurring pre-period rhythm cues appeared today — quiet prep &amp; gentle warmth help right now.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                void onSendSupportSignal('bringing-tea', PARTNER_SUPPORT_SIGNALS[0].label)
              }
              className="px-4 py-2 rounded-xl bg-[#6E506B] text-white text-xs font-medium hover:bg-[#553C53] shrink-0 min-h-[38px]"
            >
              Offer warm drink ☕
            </button>
          </div>
        )}

        {/* On This Day Flashback */}
        {onThisDay.length > 0 && (
          <div className="px-5 py-4 rounded-2xl bg-[#F9EBEF]/65 border border-[#E9CFD6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-[#964555] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                On this day in your story ({onThisDay[0].memoryDate})
              </p>
              <p className="text-sm font-medium text-[#2B2420]">{onThisDay[0].title}</p>
              {onThisDay[0].body && (
                <p className="text-xs text-[#6B5F56] line-clamp-2">{onThisDay[0].body}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('memories')}
              className="text-xs font-medium text-[#964555] hover:underline whitespace-nowrap shrink-0"
            >
              Open Vault →
            </button>
          </div>
        )}
      </section>

      {/* Main Two-Column Overview: Her Current Cycle + Partner Action Playbook */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bg-white border border-[#E8DFD5] rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div>
            <p className="text-xs text-[#6B5F56] text-center mb-3">
              {partnerName}&apos;s cycle snapshot ·{' '}
              <span className="font-tamil">{phaseMeta.tamilLabel}</span>
            </p>
            <CycleRing
              cycleDay={snapshot.cycleDay}
              avgCycleLength={snapshot.avgCycleLength}
              avgPeriodLength={snapshot.avgPeriodLength}
              phase={snapshot.phase}
              phaseDayLabel={snapshot.phaseDayLabel}
              hasData={hasCycleAnchor}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-[#EFE7DD] text-center">
            <div className="p-3 rounded-xl bg-[#FAF6F1]">
              <p className="text-[11px] text-[#6B5F56]">Next period est.</p>
              <p className="font-mono-nums text-base font-medium text-[#2B2420] mt-0.5">
                {snapshot.predictedNextPeriod
                  ? format(parseISO(snapshot.predictedNextPeriod), 'MMM d')
                  : 'Not set yet'}
              </p>
              {snapshot.daysUntilNextPeriod !== null && snapshot.daysUntilNextPeriod >= 0 && (
                <p className="text-[11px] text-[#964555] font-mono-nums">
                  {snapshot.daysUntilNextPeriod === 0
                    ? 'Expected today'
                    : `In ${snapshot.daysUntilNextPeriod}d`}
                </p>
              )}
            </div>
            <div className="p-3 rounded-xl bg-[#FAF6F1]">
              <p className="text-[11px] text-[#6B5F56]">Today&apos;s phase</p>
              <p className="font-display text-base font-medium text-[#4E6E5B] mt-0.5">
                {phaseMeta.label}
              </p>
              <p className="text-[11px] text-[#6B5F56] font-tamil">{phaseMeta.tamilLabel}</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E8DFD5] rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#4E6E5B] uppercase tracking-wider">
                How to show up for {partnerName} today
              </p>
              <span className="text-xs text-[#6B5F56] font-tamil">{wellnessPlan.tamilHeadline}</span>
            </div>
            <h2 className="font-display text-2xl text-[#2B2420] leading-snug">
              {wellnessPlan.partnerNudge}
            </h2>
            <p className="text-sm text-[#6B5F56] leading-relaxed">{playbook.howSheFeels}</p>

            <ul className="space-y-2 pt-2 text-sm text-[#2B2420]">
              {playbook.actionTips.map((tip, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#B85D6E] mt-2 shrink-0" />
                  <span className="leading-relaxed">{tip}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EFE7DD] text-xs font-medium">
            <div className="flex flex-wrap gap-4">
              <button
                type="button"
                onClick={() => onNavigateTab('calendar')}
                className="text-[#964555] hover:underline underline-offset-4 inline-flex items-center gap-1"
              >
                <CalendarDays className="w-3.5 h-3.5" />
                Her calendar <ArrowRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('memories')}
                className="text-[#4E6E5B] hover:underline underline-offset-4 inline-flex items-center gap-1"
              >
                <CalendarHeart className="w-3.5 h-3.5" />
                Memory vault <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <button
              type="button"
              onClick={onOpenMonthlyCheckup}
              className="text-[#6B5F56] hover:text-[#2B2420] underline underline-offset-4"
            >
              Help log a check-up
            </button>
          </div>
        </div>
      </section>

      {/* 7-Day Couple Energy & Comfort Forecast */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl text-[#2B2420]">
              7-day energy &amp; comfort forecast for {partnerName}
            </h2>
            <p className="text-xs text-[#6B5F56]">
              Plan dates, errands, and restful evenings around her upcoming rhythm.
            </p>
          </div>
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
                    {d.dayShort} <span className="font-mono-nums font-normal text-[#6B5F56]">{d.dateShort}</span>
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
      </section>

      {/* Send Instant Support Signals & Sweet Note */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl text-[#2B2420]">
              Send {partnerName} instant care
            </h2>
            <p className="text-xs text-[#6B5F56]">
              One tap lights up her screen with a gentle alert and drops into your private chat.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {PARTNER_SUPPORT_SIGNALS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => void onSendSupportSignal(opt.key, opt.label)}
              className="px-3.5 py-2 rounded-xl border border-[#E8DFD5] bg-[#FAF6F1]/75 text-xs font-medium text-[#2B2420] hover:bg-[#F9EBEF] hover:border-[#E9CFD6] hover:text-[#964555] transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
            >
              {opt.short}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => void handleSubmitQuickNote(e)} className="flex gap-2 pt-1">
          <input
            type="text"
            maxLength={300}
            value={quickNote}
            onChange={(e) => setQuickNote(e.target.value)}
            placeholder={`Write a quick sweet note to ${partnerName}...`}
            className="flex-1 px-4 py-2.5 rounded-xl border border-[#DCD2C7] text-sm bg-[#FAF6F1]/50 focus:bg-white focus:border-[#B85D6E] focus:outline-none min-h-[44px]"
          />
          <button
            type="submit"
            disabled={sendingNote || !quickNote.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#B85D6E] text-white text-sm font-medium hover:bg-[#964555] disabled:opacity-50 min-h-[44px] shrink-0"
          >
            <Send className="w-4 h-4" />
            <span>{sendingNote ? 'Sending...' : 'Send'}</span>
          </button>
        </form>
      </section>

      {/* Partner Love Studio (Calm Voice for Relief Mode + Quick Love Jar / Open-When + Date Spinner) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Relief Mode Calm Voice + Quick Letter Studio */}
        <div className="lg:col-span-7 bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-xl text-[#2B2420]">Partner Love Studio</h2>
              <p className="text-xs text-[#6B5F56]">
                Record a calming voice guide for her Relief Mode, or leave a surprise note in her Love Jar / Open-When vault.
              </p>
            </div>
            <Mic className="w-4 h-4 text-[#B85D6E] shrink-0 mt-1" />
          </div>

          <div className="p-4 rounded-xl bg-[#F9EBEF]/65 border border-[#E9CFD6] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#964555]">
                Calm Voice inside her Relief Mode
              </p>
              {existingReliefVoice && (
                <span className="text-[11px] text-[#4E6E5B] font-medium">Active voice saved</span>
              )}
            </div>
            {existingReliefVoice?.mediaData && !voiceDraft && (
              <audio controls src={existingReliefVoice.mediaData} className="w-full h-8" preload="metadata" />
            )}
            <VoiceNoteRecorder
              value={voiceDraft}
              onChange={setVoiceDraft}
              label={existingReliefVoice ? 'Record new calm voice' : 'Record calm voice guide'}
              maxSeconds={22}
            />
            {voiceDraft && (
              <button
                type="button"
                disabled={voiceSaving}
                onClick={() => void handleSaveReliefVoice()}
                className="px-4 py-2 rounded-xl bg-[#B85D6E] text-white text-xs font-medium hover:bg-[#964555] disabled:opacity-50 min-h-[38px]"
              >
                {voiceSaving ? 'Saving voice...' : 'Save to her Relief Mode ♡'}
              </button>
            )}
          </div>

          <form onSubmit={(e) => void handleSaveStudioNote(e)} className="space-y-3 pt-1 border-t border-[#EFE7DD]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#2B2420] inline-flex items-center gap-1.5">
                <MailOpen className="w-3.5 h-3.5 text-[#6E506B]" />
                Quick surprise note
              </span>
              <div className="inline-flex gap-1 p-1 rounded-lg bg-[#F3ECE3]">
                <button
                  type="button"
                  onClick={() => setStudioMode('lovejar')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium ${
                    studioMode === 'lovejar' ? 'bg-white text-[#2B2420]' : 'text-[#6B5F56]'
                  }`}
                >
                  Daily Love Jar
                </button>
                <button
                  type="button"
                  onClick={() => setStudioMode('capsule')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium ${
                    studioMode === 'capsule' ? 'bg-white text-[#2B2420]' : 'text-[#6B5F56]'
                  }`}
                >
                  Open on Period Day 1
                </button>
              </div>
            </div>

            <input
              type="text"
              maxLength={85}
              value={studioTitle}
              onChange={(e) => setStudioTitle(e.target.value)}
              placeholder={
                studioMode === 'lovejar'
                  ? 'Reason I love you (e.g., How gentle you are)'
                  : 'Envelope title (e.g., Read with warm tea on Day 1)'
              }
              className="w-full px-3.5 py-2 rounded-xl border border-[#DCD2C7] text-xs bg-[#FAF6F1]/50 focus:bg-white focus:border-[#B85D6E] focus:outline-none min-h-[38px]"
            />
            <textarea
              rows={2}
              maxLength={800}
              value={studioBody}
              onChange={(e) => setStudioBody(e.target.value)}
              placeholder="Write something deeply reassuring from the heart..."
              className="w-full px-3.5 py-2 rounded-xl border border-[#DCD2C7] text-xs bg-[#FAF6F1]/50 focus:bg-white focus:border-[#B85D6E] focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="submit"
                disabled={studioSaving || !studioBody.trim()}
                className="px-4 py-2 rounded-xl bg-[#6E506B] text-white text-xs font-medium hover:bg-[#553C53] disabled:opacity-45 min-h-[38px]"
              >
                {studioSaving
                  ? 'Saving...'
                  : studioMode === 'lovejar'
                  ? 'Drop into Love Jar ♡'
                  : 'Seal Period Day 1 Letter ♡'}
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('memories')}
                className="text-xs font-medium text-[#6B5F56] hover:text-[#2B2420] underline underline-offset-4"
              >
                All capsules &amp; bucket list →
              </button>
            </div>
            {studioSavedMsg && (
              <p className="text-xs text-[#2F4A3A] bg-[#EAF1EC] border border-[#C9D9CF] rounded-lg px-3 py-2">
                {studioSavedMsg}
              </p>
            )}
          </form>
        </div>

        {/* Phase-Matched Date Night Spinner + Care-Kit Prep */}
        <div className="lg:col-span-5 space-y-6 flex flex-col justify-between">
          <div className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium text-[#4E6E5B] uppercase tracking-wider">
                  {phaseMeta.label} date idea
                </p>
                <h2 className="font-display text-xl text-[#2B2420] mt-0.5">{activeDateIdea.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setDateIdx((i) => i + 1)}
                aria-label="Spin another date idea"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCD2C7] text-xs font-medium text-[#2B2420] hover:bg-[#FAF6F1] shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Spin
              </button>
            </div>
            <p className="text-xs text-[#6B5F56] leading-relaxed">{activeDateIdea.detail}</p>
            <button
              type="button"
              onClick={() =>
                void onSendQuickNote(
                  `Date idea for us (${phaseMeta.label} phase): ${activeDateIdea.title} — ${activeDateIdea.detail} ♡`,
                )
              }
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#F9EBEF] border border-[#E9CFD6] text-xs font-medium text-[#964555] hover:bg-[#F2DCE3] min-h-[38px]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Suggest in Chat ♡
            </button>
          </div>

          {/* Proactive Care-Kit Prep */}
          <div className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#B85D6E]" />
                <h2 className="font-display text-lg text-[#2B2420]">Period Care-Kit Prep</h2>
              </div>
              {!periodSoon && (
                <button
                  type="button"
                  onClick={() => setShowKitAlways((v) => !v)}
                  className="text-xs text-[#6B5F56] hover:text-[#2B2420] underline"
                >
                  {showKitAlways ? 'Hide' : 'Show'}
                </button>
              )}
            </div>
            {periodSoon || showKitAlways ? (
              <div className="space-y-2">
                {PARTNER_CARE_KIT_ITEMS.map((item) => {
                  const done = Boolean(checkedKit[item]);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleKitItem(item)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-left text-xs min-h-[38px] ${
                        done ? 'bg-[#EAF1EC] border-[#C9D9CF] text-[#2F4A3A]' : 'bg-[#FAF6F1]/60 border-[#E8DFD5] text-[#2B2420]'
                      }`}
                    >
                      <span className={done ? 'line-through font-medium' : ''}>{item}</span>
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          done ? 'bg-[#4E6E5B] border-[#4E6E5B] text-white' : 'border-[#CFC5BA]'
                        }`}
                      >
                        {done && <Check className="w-2.5 h-2.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-[#6B5F56] leading-relaxed">
                Opens automatically 5 days before {partnerName}&apos;s predicted period so essentials &amp; snacks stay stocked.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Her Comfort Favorites + Partner Care Prep Checklist + Next Countdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Her Comfort Cheat Sheet */}
        <div className="lg:col-span-6 bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Coffee className="w-4 h-4 text-[#B85D6E]" />
            <h2 className="font-display text-xl text-[#2B2420]">
              {partnerName}&apos;s comfort favorites
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-[#FAF6F1] border border-[#EFE7DD]">
              <p className="text-[11px] text-[#6B5F56]">Warm drink</p>
              <p className="text-sm font-medium text-[#2B2420] mt-0.5">
                {profile.comfortDrink || 'Ask her in chat'}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FAF6F1] border border-[#EFE7DD]">
              <p className="text-[11px] text-[#6B5F56]">Comfort snack</p>
              <p className="text-sm font-medium text-[#2B2420] mt-0.5">
                {profile.comfortSnack || 'Ask her in chat'}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FAF6F1] border border-[#EFE7DD]">
              <p className="text-[11px] text-[#6B5F56]">What helps</p>
              <p className="text-sm font-medium text-[#2B2420] mt-0.5">
                {profile.comfortItem || 'Warmth & patience'}
              </p>
            </div>
          </div>

          {profile.comfortNote && (
            <p className="text-xs text-[#6B5F56] italic bg-[#F9EBEF]/55 border border-[#E9CFD6] rounded-xl px-4 py-3 leading-relaxed">
              “{profile.comfortNote}”
            </p>
          )}

          {upcomingCountdown && (
            <div className="pt-2 border-t border-[#EFE7DD] flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] text-[#6B5F56]">Next shared countdown</p>
                <p className="text-sm font-medium text-[#2B2420]">
                  {upcomingCountdown.item.emoji || '♡'} {upcomingCountdown.item.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('memories')}
                className="px-3 py-1.5 rounded-lg bg-[#FAF6F1] border border-[#E8DFD5] text-xs font-mono-nums font-medium text-[#964555]"
              >
                {upcomingCountdown.diffDays === 0 ? 'Today!' : `${upcomingCountdown.diffDays}d left`}
              </button>
            </div>
          )}
        </div>

        {/* Partner Prep Checklist */}
        <div className="lg:col-span-6 bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl text-[#2B2420]">Partner prep checklist</h2>
              <p className="text-xs text-[#6B5F56]">
                Tailored to her current {phaseMeta.label.toLowerCase()} phase
              </p>
            </div>
            <button
              type="button"
              onClick={onSwitchToHerView}
              className="text-xs font-medium text-[#6B5F56] hover:text-[#2B2420] underline underline-offset-4 whitespace-nowrap"
            >
              Open full tracker view
            </button>
          </div>

          <div className="space-y-2">
            {playbook.prepChecklist.map((item) => {
              const done = Boolean(checkedPrep[item]);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => togglePrepItem(item)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition-colors min-h-[44px] ${
                    done ? 'bg-[#EAF1EC] border-[#C9D9CF]' : 'bg-[#FAF6F1]/60 border-[#E8DFD5]'
                  }`}
                >
                  <span
                    className={`text-sm ${
                      done ? 'line-through text-[#4E6E5B] font-medium' : 'text-[#2B2420]'
                    }`}
                  >
                    {item}
                  </span>
                  <span
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                      done ? 'bg-[#4E6E5B] border-[#4E6E5B] text-white' : 'border-[#CFC5BA]'
                    }`}
                  >
                    {done && <Check className="w-3 h-3" />}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-[11px] text-[#6B5F56] leading-relaxed">
            Recommended nourishment for her today: <span className="text-[#2B2420]">{wellnessPlan.foods}</span>
          </p>
        </div>
      </section>

      {/* "What Always Works For Her" Playbook (Built from After-Storm Debriefs) */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-[#4E6E5B]">
              Trained by {partnerName}’s post-cycle reflections
            </p>
            <h2 className="font-display text-xl text-[#2B2420]">
              What always works for {partnerName}
            </h2>
          </div>
          <span className="text-xs font-mono-nums text-[#6B5F56]">
            {whatWorksPlaybook.totalReviews}{' '}
            {whatWorksPlaybook.totalReviews === 1 ? 'review' : 'reviews'} saved
          </span>
        </div>

        {whatWorksPlaybook.topActions.length === 0 && !whatWorksPlaybook.latestNote ? (
          <p className="text-xs text-[#6B5F56] leading-relaxed">
            As {partnerName} logs quick “What actually helped most” reflections after cramps or PMS days, her highest-rated actions appear ranked right here so you never have to guess.
          </p>
        ) : (
          <div className="space-y-4">
            {whatWorksPlaybook.topActions.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {whatWorksPlaybook.topActions.map((act) => (
                  <div
                    key={act.label}
                    className="px-4 py-3 rounded-xl bg-[#EAF1EC]/70 border border-[#C9D9CF] flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-medium text-[#2B2420]">{act.label}</span>
                    <span className="text-[11px] font-mono-nums font-semibold text-[#2F4A3A] shrink-0">
                      Worked {act.count}×
                    </span>
                  </div>
                ))}
              </div>
            )}
            {whatWorksPlaybook.latestNote && (
              <p className="text-xs text-[#6B5F56] italic bg-[#FAF6F1] border border-[#EFE7DD] rounded-xl px-4 py-3 leading-relaxed">
                Latest tip from {partnerName}: “{whatWorksPlaybook.latestNote}”
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
