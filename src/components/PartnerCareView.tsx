import { FormEvent, useState } from 'react';
import { format, parseISO } from 'date-fns';
import {
  ArrowRight,
  CalendarDays,
  CalendarHeart,
  Check,
  Coffee,
  Heart,
  MessageCircleHeart,
  Phone,
  Send,
  Sparkles,
  Video,
} from 'lucide-react';
import { CycleSnapshot } from '../lib/analytics';
import { CountdownItem, CareSignal } from '../lib/memoryService';
import { PHASE_WELLNESS_PLANS } from '../lib/wellnessGuide';
import { CyclePhase, DailyLog, PHASE_META, UserProfile } from '../types/health';
import { CycleRing } from './CycleRing';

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
  myName: string;
  partnerName: string;
  profile: UserProfile;
  snapshot: CycleSnapshot;
  todayLog?: DailyLog;
  careSignals: CareSignal[];
  countdowns: CountdownItem[];
  uid: string;
  onAckCareSignal: (signalId: string) => Promise<void>;
  onSendSupportSignal: (key: string, label: string) => Promise<void>;
  onSendPulse: () => Promise<void>;
  onSendQuickNote: (text: string) => Promise<void>;
  onStartCall: (type: 'video' | 'audio') => void;
  onOpenMonthlyCheckup: () => void;
  onSwitchToHerView: () => void;
  onNavigateTab: (tab: 'chat' | 'memories' | 'calendar' | 'analytics' | 'report' | 'reminders' | 'guide') => void;
}

export function PartnerCareView({
  myName,
  partnerName,
  profile,
  snapshot,
  todayLog,
  careSignals,
  countdowns,
  uid,
  onAckCareSignal,
  onSendSupportSignal,
  onSendPulse,
  onSendQuickNote,
  onStartCall,
  onOpenMonthlyCheckup,
  onSwitchToHerView,
  onNavigateTab,
}: PartnerCareViewProps) {
  const [quickNote, setQuickNote] = useState('');
  const [sendingNote, setSendingNote] = useState(false);
  const [checkedPrep, setCheckedPrep] = useState<Record<string, boolean>>({});

  const phaseMeta = PHASE_META[snapshot.phase];
  const wellnessPlan = PHASE_WELLNESS_PLANS[snapshot.phase];
  const playbook = PARTNER_PLAYBOOK[snapshot.phase];
  const hasCycleAnchor = Boolean(snapshot.currentCycleStart);

  const pendingIncoming = careSignals.filter((s) => !s.acknowledged && s.ownerId !== uid);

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

  const togglePrepItem = (label: string) => {
    setCheckedPrep((prev) => ({ ...prev, [label]: !prev[label] }));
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
            <p className="text-xs text-[#964555] mt-1 inline-flex items-center gap-1.5 font-display italic">
              <Heart className="w-3 h-3 fill-[#B85D6E] text-[#B85D6E]" />
              Partner Care Companion · <span className="font-tamil not-italic">அன்புடன்</span>
            </p>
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
          </div>
        </div>

        {/* Incoming Care Signals from Her (Top Priority) */}
        {pendingIncoming.length > 0 && (
          <div className="space-y-2.5">
            {pendingIncoming.map((sig) => (
              <div
                key={sig.id}
                className="p-4 sm:p-5 rounded-2xl bg-[#F9EBEF] border border-[#B85D6E]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <Heart className="w-5 h-5 fill-[#B85D6E] text-[#B85D6E] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-[#964555] uppercase tracking-wider">
                      {sig.senderName} needs your care right now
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

        {/* Advance Period Heads-Up / High Comfort Alert */}
        {(periodSoon || higherPainToday) && (
          <div className="px-5 py-4 rounded-2xl bg-[#EAF1EC] border border-[#C9D9CF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-[#2F4A3A] uppercase tracking-wider">
                {higherPainToday
                  ? 'Extra comfort needed today'
                  : 'Period preparation heads-up'}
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
                {upcomingCountdown.diffDays === 0
                  ? 'Today!'
                  : `${upcomingCountdown.diffDays}d left`}
              </button>
            </div>
          )}
        </div>

        {/* Partner Prep Checklist */}
        <div className="lg:col-span-6 bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl text-[#2B2420]">
                Partner prep checklist
              </h2>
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
                      done
                        ? 'bg-[#4E6E5B] border-[#4E6E5B] text-white'
                        : 'border-[#CFC5BA]'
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
    </div>
  );
}
