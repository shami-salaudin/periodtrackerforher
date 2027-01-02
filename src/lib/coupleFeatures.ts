import { addDays, format, parseISO } from 'date-fns';
import { CycleSnapshot } from './analytics';
import { CareSignal, MemoryItem } from './memoryService';
import { CyclePhase, DailyLog } from '../types/health';

export type CapsuleTrigger =
  | 'period-day1'
  | 'bad-cramps'
  | 'luteal-pms'
  | 'anytime'
  | `date:${string}`;

export interface ParsedCapsule {
  memory: MemoryItem;
  trigger: CapsuleTrigger;
  title: string;
}

export interface ParsedLoveJarNote {
  memory: MemoryItem;
  headline: string;
  body: string;
}

export interface ParsedBucketItem {
  memory: MemoryItem;
  done: boolean;
  title: string;
}

export const CAPSULE_TRIGGER_OPTIONS: {
  id: CapsuleTrigger;
  label: string;
  hint: string;
}[] = [
  {
    id: 'period-day1',
    label: 'Open on Day 1 of her period',
    hint: 'Unlocks automatically during her menstrual phase',
  },
  {
    id: 'bad-cramps',
    label: 'Open when cramps hit (Pain 5+)',
    hint: 'Unlocks when pain is 5+/10 or she taps Bad cramps',
  },
  {
    id: 'luteal-pms',
    label: 'Open during tough PMS days',
    hint: 'Unlocks within 4 days before her next predicted period',
  },
  {
    id: 'anytime',
    label: 'Open whenever she needs reassurance',
    hint: 'Always ready as a warm hug when she feels overwhelmed',
  },
];

export function encodeCapsuleTitle(trigger: CapsuleTrigger, rawTitle: string): string {
  const clean = rawTitle.trim() || 'A quiet note for you';
  return `[CAPSULE:${trigger}] ${clean}`.slice(0, 120);
}

export function encodeLoveJarTitle(headline: string): string {
  const clean = headline.trim() || 'Reason I adore you';
  return `[LOVEJAR] ${clean}`.slice(0, 120);
}

export function encodeReliefVoiceTitle(): string {
  return '[RELIEF_VOICE] Calm breathing voice guide';
}

export function encodeBucketTitle(done: boolean, rawTitle: string): string {
  const clean = rawTitle.trim() || 'Shared dream';
  return `[BUCKET:${done ? 'done' : 'todo'}] ${clean}`.slice(0, 120);
}

export type BatteryLevel = 'full' | 'steady' | 'low' | 'sos';

export interface SupportProtocolData {
  battery: BatteryLevel;
  careNeeds: string[];
  skipToday: string;
  flarePlan: string[];
  updatedDate: string;
}

export interface AfterStormDebrief {
  memory: MemoryItem;
  helpedTags: string[];
  note: string;
  dateKey: string;
}

export const SUPPORT_PROTOCOL_TITLE = '[SUPPORT_PROTOCOL] Live Capacity & Care Boundaries';
export const AFTER_STORM_TITLE_PREFIX = '[AFTER_STORM]';

export const DEFAULT_FLARE_PLAN = [
  'Bring a warm hot-water bag + ginger or jeera tea',
  'Dim bright lights & take over meals/chores quietly',
  'Hold softly or give quiet space — zero pressure to talk',
];

export const DEFAULT_SUPPORT_PROTOCOL: SupportProtocolData = {
  battery: 'steady',
  careNeeds: [],
  skipToday: '',
  flarePlan: DEFAULT_FLARE_PLAN,
  updatedDate: '',
};

export function encodeSupportProtocolBody(data: SupportProtocolData): string {
  const payload: SupportProtocolData = {
    battery: data.battery,
    careNeeds: data.careNeeds.slice(0, 6),
    skipToday: data.skipToday.trim().slice(0, 140),
    flarePlan: data.flarePlan.map((s) => s.trim().slice(0, 120)).filter(Boolean).slice(0, 4),
    updatedDate: data.updatedDate,
  };
  return JSON.stringify(payload).slice(0, 1180);
}

export function decodeSupportProtocolBody(body?: string): SupportProtocolData {
  if (!body) return DEFAULT_SUPPORT_PROTOCOL;
  try {
    const parsed = JSON.parse(body) as Partial<SupportProtocolData>;
    const validBattery: BatteryLevel =
      parsed.battery === 'full' || parsed.battery === 'steady' || parsed.battery === 'low' || parsed.battery === 'sos'
        ? parsed.battery
        : 'steady';
    return {
      battery: validBattery,
      careNeeds: Array.isArray(parsed.careNeeds)
        ? parsed.careNeeds.filter((x): x is string => typeof x === 'string').slice(0, 6)
        : [],
      skipToday: typeof parsed.skipToday === 'string' ? parsed.skipToday : '',
      flarePlan:
        Array.isArray(parsed.flarePlan) && parsed.flarePlan.length > 0
          ? parsed.flarePlan.filter((x): x is string => typeof x === 'string').slice(0, 4)
          : DEFAULT_FLARE_PLAN,
      updatedDate: typeof parsed.updatedDate === 'string' ? parsed.updatedDate : '',
    };
  } catch {
    return DEFAULT_SUPPORT_PROTOCOL;
  }
}

export function encodeAfterStormTitle(dateKey: string): string {
  return `${AFTER_STORM_TITLE_PREFIX} ${dateKey}`.slice(0, 120);
}

export function encodeAfterStormBody(helpedTags: string[], note: string): string {
  return JSON.stringify({
    helpedTags: helpedTags.slice(0, 5),
    note: note.trim().slice(0, 400),
  }).slice(0, 1180);
}

export function parseMemoryCategory(item: MemoryItem):
  | { type: 'capsule'; capsule: ParsedCapsule }
  | { type: 'lovejar'; note: ParsedLoveJarNote }
  | { type: 'relief-voice'; memory: MemoryItem }
  | { type: 'bucket'; bucket: ParsedBucketItem }
  | { type: 'support-protocol'; protocol: SupportProtocolData; memory: MemoryItem }
  | { type: 'after-storm'; debrief: AfterStormDebrief }
  | { type: 'standard'; memory: MemoryItem } {
  const t = item.title || '';

  const capMatch = t.match(/^\[CAPSULE:([^\]]+)\]\s*(.*)$/);
  if (capMatch) {
    return {
      type: 'capsule',
      capsule: {
        memory: item,
        trigger: capMatch[1] as CapsuleTrigger,
        title: capMatch[2] || 'Open-when letter',
      },
    };
  }

  const jarMatch = t.match(/^\[LOVEJAR\]\s*(.*)$/);
  if (jarMatch) {
    return {
      type: 'lovejar',
      note: {
        memory: item,
        headline: jarMatch[1] || 'Why I love you',
        body: item.body || '',
      },
    };
  }

  if (t.startsWith('[RELIEF_VOICE]')) {
    return { type: 'relief-voice', memory: item };
  }

  if (t.startsWith('[SUPPORT_PROTOCOL]')) {
    return {
      type: 'support-protocol',
      protocol: decodeSupportProtocolBody(item.body),
      memory: item,
    };
  }

  if (t.startsWith(AFTER_STORM_TITLE_PREFIX)) {
    let helpedTags: string[] = [];
    let note = '';
    try {
      const parsed = JSON.parse(item.body || '{}') as { helpedTags?: unknown; note?: unknown };
      if (Array.isArray(parsed.helpedTags)) {
        helpedTags = parsed.helpedTags.filter((x): x is string => typeof x === 'string');
      }
      if (typeof parsed.note === 'string') {
        note = parsed.note;
      }
    } catch {
      note = item.body || '';
    }
    return {
      type: 'after-storm',
      debrief: {
        memory: item,
        helpedTags,
        note,
        dateKey: item.memoryDate,
      },
    };
  }

  const bucketMatch = t.match(/^\[BUCKET:(todo|done)\]\s*(.*)$/);
  if (bucketMatch) {
    return {
      type: 'bucket',
      bucket: {
        memory: item,
        done: bucketMatch[1] === 'done',
        title: bucketMatch[2] || 'Bucket list dream',
      },
    };
  }

  return { type: 'standard', memory: item };
}

export function describeCapsuleTrigger(trigger: CapsuleTrigger): string {
  if (trigger === 'period-day1') return 'Unlocks on period days';
  if (trigger === 'bad-cramps') return 'Unlocks on high-pain / cramp days';
  if (trigger === 'luteal-pms') return 'Unlocks 0–4 days before period';
  if (trigger === 'anytime') return 'Open anytime reassurance';
  if (trigger.startsWith('date:')) {
    const d = trigger.slice(5);
    try {
      return `Unlocks on ${format(parseISO(d), 'MMM d, yyyy')}`;
    } catch {
      return `Unlocks on ${d}`;
    }
  }
  return 'Time capsule letter';
}

export function isCapsuleUnlocked(
  trigger: CapsuleTrigger,
  snapshot: CycleSnapshot,
  todayLog: DailyLog | undefined,
  careSignals: CareSignal[],
): boolean {
  if (trigger === 'anytime') return true;
  if (trigger === 'period-day1') {
    return (
      snapshot.phase === 'menstrual' ||
      (todayLog?.flow !== undefined && todayLog.flow !== 'none')
    );
  }
  if (trigger === 'bad-cramps') {
    const painHit = typeof todayLog?.painLevel === 'number' && todayLog.painLevel >= 5;
    const recentCrampsSignal = careSignals.some(
      (s) => !s.acknowledged && s.signalKey === 'cramps',
    );
    return painHit || recentCrampsSignal;
  }
  if (trigger === 'luteal-pms') {
    return (
      snapshot.daysUntilNextPeriod !== null &&
      snapshot.daysUntilNextPeriod >= 0 &&
      snapshot.daysUntilNextPeriod <= 4
    );
  }
  if (trigger.startsWith('date:')) {
    const target = trigger.slice(5);
    return snapshot.todayKey >= target;
  }
  return false;
}

export const STARTER_LOVE_JAR_NOTES: { headline: string; body: string }[] = [
  {
    headline: 'Your gentle strength',
    body: 'Even on your tired days, the warmth and kindness you carry into everything makes me admire you more than words can say.',
  },
  {
    headline: 'உன் சிரிப்பு',
    body: 'Your laugh instantly turns any heavy day of mine into the brightest memory. Never stop smiling like that.',
  },
  {
    headline: 'Safe harbor',
    body: 'No matter how busy or chaotic life gets, talking to you always feels like coming home.',
  },
  {
    headline: 'The little things',
    body: 'I notice every small thoughtful thing you do — and I fall in love with you all over again because of it.',
  },
  {
    headline: 'Always on your team',
    body: 'You never have to carry cramps, stress, or tough weeks alone. Half of everything heavy belongs to me now.',
  },
  {
    headline: 'எப்போதும் உன்னோடு',
    body: 'Even when we are miles apart for a day, you are my very first thought in the morning and my calmest thought at night.',
  },
  {
    headline: 'Softness & brilliance',
    body: 'The way you care so deeply while chasing your dreams with quiet determination is my favorite thing in the world.',
  },
  {
    headline: 'Comfort promise',
    body: 'Whenever your body asks you to slow down, consider that your official permission to rest while I bring the warmth and snacks.',
  },
  {
    headline: 'Unfiltered you',
    body: 'Messy hair, cozy oversized tees, sleepy morning voice — every version of you is my absolute favorite.',
  },
  {
    headline: 'அன்புடன்',
    body: 'Thank you for trusting me with your heart, your quiet days, and our shared future. You are endlessly cherished.',
  },
];

export const LOVE_MENU_ORDERS = [
  {
    key: 'order-backrub',
    short: '15m back rub ♡',
    label: 'Coupon redeemed: 15-minute shoulder & back rub ♡',
  },
  {
    key: 'order-treat',
    short: 'Sweet treat 🍫',
    label: 'Coupon redeemed: Surprise dessert or favorite comfort snack 🍫',
  },
  {
    key: 'order-vent',
    short: 'Just listen 🤍',
    label: 'Coupon redeemed: Just listen & hold me (no fixing needed) 🤍',
  },
  {
    key: 'order-walk',
    short: 'Evening walk 🌙',
    label: 'Coupon redeemed: Quiet unhurried evening walk together 🌙',
  },
  {
    key: 'order-movie',
    short: 'Cozy movie 🎬',
    label: 'Coupon redeemed: Blanket fort & comfort movie night 🎬',
  },
] as const;

export const HEARTBEAT_SIGNAL_KEY = 'heartbeat';

export const PARTNER_CARE_KIT_ITEMS = [
  'Heating pad / hot water bag ready',
  'Favorite warm drink & ginger/tulsi tea stocked',
  'Dark chocolate or comfort snacks tucked away',
  'Period essentials (pads/tampons/liners) stocked',
  'Keep evening schedule light & cozy',
] as const;

export const DATE_NIGHT_IDEAS: Record<CyclePhase, { title: string; detail: string }[]> = {
  menstrual: [
    {
      title: 'Blanket fort & comfort movie',
      detail: 'Warm lighting, cozy blankets, hot rasam or chamomile tea, and a favorite feel-good movie.',
    },
    {
      title: 'Slow playlist & foot massage',
      detail: 'Put on calm Tamil melodies, warm oil/lotion shoulder & foot massage, zero rush.',
    },
    {
      title: 'Takeout favorites & cuddle night',
      detail: 'Order her comfort meal so nobody cooks — just quiet company and early rest.',
    },
  ],
  follicular: [
    {
      title: 'Filter coffee & bookstore stroll',
      detail: 'Fresh morning or afternoon cafe date with curious conversations and a long walk.',
    },
    {
      title: 'Cook a new recipe together',
      detail: 'Pick a fun dish neither of you has tried, play music in the kitchen, and plate it fancy.',
    },
    {
      title: 'Mini museum, park, or art date',
      detail: 'Take advantage of rising energy for an outdoor picnic or scenic photo walk.',
    },
  ],
  ovulatory: [
    {
      title: 'Dressed-up dinner or rooftop evening',
      detail: 'Dress up nicely, share sincere compliments, and savor an unhurried dinner date.',
    },
    {
      title: 'Sunset drive with our playlist',
      detail: 'Golden-hour drive, stop for ice cream or tender coconut, and talk about future dreams.',
    },
    {
      title: 'Golden-hour photo keepsake walk',
      detail: 'Capture fresh candid photos together and save the best one to your Memory Vault.',
    },
  ],
  luteal: [
    {
      title: 'Dessert hopping & late-night drive',
      detail: 'Low-effort drive straight to her favorite warm brownie, kulfi, or bakery treat.',
    },
    {
      title: 'Board games, tea & quiet talks',
      detail: 'Stay indoors with gentle snacks, funny Q&A cards, and zero-pressure relaxation.',
    },
    {
      title: 'Early dinner & stargazing',
      detail: 'Keep the evening calm and comforting so she gets to bed feeling deeply reassured.',
    },
  ],
};

export const SYMPTOM_REMEDIES: Record<
  string,
  { symptom: string; remedy: string; quickTip: string }
> = {
  Cramps: {
    symptom: 'Cramps',
    remedy: 'Warm ginger/jeera water + 15-min heating pad',
    quickTip: 'Magnesium-rich dark chocolate or almonds help relax uterine smooth muscle.',
  },
  Bloating: {
    symptom: 'Bloating',
    remedy: 'Warm ajwain/fennel (saunf) tea + light walking',
    quickTip: 'Sip room-temperature water steadily and keep salt light this evening.',
  },
  Fatigue: {
    symptom: 'Fatigue',
    remedy: 'Warm ragi malt, dates & iron-rich greens',
    quickTip: 'Pair iron foods with lemon/citrus (vitamin C) and give yourself permission for an early night.',
  },
  Headache: {
    symptom: 'Headache',
    remedy: '500 ml water + cool forehead cloth + dim lights',
    quickTip: 'Check hydration and step away from bright screens for 15 minutes.',
  },
  Insomnia: {
    symptom: 'Insomnia',
    remedy: 'Warm chamomile or turmeric milk + 4-4-6 breathing',
    quickTip: 'Keep the room cool and dim 45 minutes before bed.',
  },
  Sweet: {
    symptom: 'Sweet craving',
    remedy: 'Dates with peanut/almond butter or 70% dark chocolate',
    quickTip: 'Satisfies magnesium & serotonin cravings without a sharp sugar crash.',
  },
  Chocolate: {
    symptom: 'Chocolate craving',
    remedy: 'Warm cocoa or 70%+ dark chocolate + roasted nuts',
    quickTip: 'Rich in magnesium — completely normal in the late luteal phase!',
  },
  'Spicy / salty': {
    symptom: 'Savory craving',
    remedy: 'Warm pepper rasam, roasted makhana, or salted buttermilk',
    quickTip: 'Warms digestion while replenishing electrolytes gently.',
  },
};

export function getMatchedRemediesForLog(log?: DailyLog): { symptom: string; remedy: string; quickTip: string }[] {
  if (!log) return [];
  const candidates = [
    ...(log.symptoms || []),
    ...(log.cravings || []),
    ...(log.painLevel >= 4 ? ['Cramps'] : []),
  ];
  const seen = new Set<string>();
  const matches: { symptom: string; remedy: string; quickTip: string }[] = [];
  for (const c of candidates) {
    const found = SYMPTOM_REMEDIES[c];
    if (found && !seen.has(found.symptom)) {
      seen.add(found.symptom);
      matches.push(found);
    }
  }
  return matches.slice(0, 3);
}

export function getOnThisDayMemories(memories: MemoryItem[], todayKey: string): MemoryItem[] {
  const mmdd = todayKey.slice(5); // MM-DD
  return memories.filter((m) => {
    const parsed = parseMemoryCategory(m);
    if (parsed.type !== 'standard') return false;
    return m.memoryDate !== todayKey && m.memoryDate.slice(5) === mmdd;
  });
}

export function getMedicationStreak(
  medId: string,
  dailyLogs: Record<string, DailyLog>,
  todayKey: string,
): number {
  let streak = 0;
  const today = parseISO(todayKey);
  // Check up to 30 consecutive days backward starting from today (or yesterday if not checked yet today)
  const todayTaken = (dailyLogs[todayKey]?.medicationsTaken || []).includes(medId);
  const startOffset = todayTaken ? 0 : 1;
  for (let i = startOffset; i < 31; i++) {
    const dk = format(addDays(today, -i), 'yyyy-MM-dd');
    const taken = (dailyLogs[dk]?.medicationsTaken || []).includes(medId);
    if (!taken) break;
    streak += 1;
  }
  return streak;
}

export const BATTERY_META: Record<
  BatteryLevel,
  { label: string; shortLabel: string; partnerSummary: string; toneClass: string }
> = {
  full: {
    label: 'Full battery',
    shortLabel: 'Full',
    partnerSummary: 'Feeling energized and open for plans, walks, and playful chats.',
    toneClass: 'bg-[#EAF1EC] border-[#C9D9CF] text-[#2F4A3A]',
  },
  steady: {
    label: 'Steady battery',
    shortLabel: 'Steady',
    partnerSummary: 'Normal day — steady warmth and gentle check-ins fit well.',
    toneClass: 'bg-[#FAF6F1] border-[#E8DFD5] text-[#2B2420]',
  },
  low: {
    label: 'Low — Soft mode',
    shortLabel: 'Low · Soft',
    partnerSummary: 'Running low on social/physical energy today — handle little things quietly and keep conversations soft.',
    toneClass: 'bg-[#F2ECF1] border-[#D9CBD8] text-[#553C53]',
  },
  sos: {
    label: 'Flare-Up SOS',
    shortLabel: 'Flare SOS',
    partnerSummary: 'Strong pain or emotional overwhelm right now — switch straight to her Flare-Up Playbook below.',
    toneClass: 'bg-[#F9EBEF] border-[#B85D6E]/55 text-[#6B2F3B]',
  },
};

export const CARE_NEED_OPTIONS = [
  'Just listen — no fixing',
  'Handle meals or errands quietly',
  'Warm tea & heating pad',
  'Quiet cuddles, minimal talking',
  'Solo rest space for a bit',
  'Extra gentle reassurance',
] as const;

export const AFTER_STORM_HELP_OPTIONS = [
  'Warm tea / comforting drink',
  'Heating pad ready in time',
  'Just listening without fixing',
  'Handling chores / meals silently',
  'Quiet solo rest space',
  'Long hug & gentle words',
] as const;

export function buildWhatWorksPlaybook(debriefs: AfterStormDebrief[]): {
  topActions: { label: string; count: number }[];
  latestNote: string | null;
  totalReviews: number;
} {
  const counts = new Map<string, number>();
  let latestNote: string | null = null;
  const sorted = [...debriefs].sort((a, b) => b.dateKey.localeCompare(a.dateKey));

  for (const d of sorted) {
    if (!latestNote && d.note.trim()) latestNote = d.note.trim();
    for (const tag of d.helpedTags) {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    }
  }

  const topActions = Array.from(counts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    topActions,
    latestNote,
    totalReviews: debriefs.length,
  };
}

