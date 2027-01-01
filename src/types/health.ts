export type TempUnit = 'C' | 'F';
export type WaterUnit = 'L' | 'oz';

export type CycleRegularity =
  | 'very-regular'
  | 'mostly-regular'
  | 'somewhat-irregular'
  | 'very-irregular'
  | 'unsure';

export type TypicalFlow = 'light' | 'moderate' | 'heavy' | 'varies';
export type SpottingFreq = 'never' | 'rarely' | 'sometimes' | 'often';
export type ClotSeverity = 'never' | 'small' | 'moderate' | 'large';
export type ExerciseFreq = 'rarely' | '1-2x' | '3-4x' | '5+x';

export type DailyFlow = 'none' | 'spotting' | 'light' | 'medium' | 'heavy';
export type FlowColor = 'none' | 'bright-red' | 'dark-red' | 'brown' | 'pink';
export type ExerciseIntensity = 'none' | 'light' | 'moderate' | 'intense';
export type CervicalMucus = 'none' | 'dry' | 'sticky' | 'creamy' | 'watery' | 'egg-white';
export type LhTestResult = 'none' | 'negative' | 'high' | 'peak';
export type IntimacyType = 'none' | 'protected' | 'unprotected';
export type SkinStatus = 'none' | 'clear' | 'glowy' | 'dry' | 'oily' | 'breakout';

export type CyclePhase = 'menstrual' | 'follicular' | 'ovulatory' | 'luteal';
export type MedicationCategory = 'medication' | 'supplement' | 'contraceptive';
export type ReminderCategory = 'period' | 'fertile' | 'bbt' | 'hydration' | 'medication' | 'self-care';
export type ReminderTrigger = 'daily' | 'days-before-period' | 'phase';

export type NavTab = 'today' | 'chat' | 'memories' | 'calendar' | 'analytics' | 'report' | 'reminders' | 'guide' | 'profile';

export interface UserProfile {
  ownerId: string;
  displayName: string;
  preferredTempUnit: TempUnit;
  preferredWaterUnit: WaterUnit;
  onboardingCompleted: boolean;
  lastPeriodStartDate?: string;
  typicalCycleLength: number;
  typicalPeriodLength: number;
  cycleRegularity: CycleRegularity;
  typicalFlow: TypicalFlow;
  spottingBetweenPeriods?: SpottingFreq;
  passesClots?: ClotSeverity;
  baselinePainLevel?: number;
  typicalPainLocations?: string[];
  pmsLeadDays?: number;
  baselineMoodShifts?: string;
  baselineSleepHours?: number;
  baselineSleepQuality?: number;
  dailyWaterGoalMl?: number;
  baselineStressLevel?: number;
  exerciseFrequency?: ExerciseFreq;
  caffeineHabits?: string;
  trackingGoals?: string[];
  contraceptionMethod?: string;
  contraceptionStartDate?: string;
  medicalConditions?: string[];
  allergies?: string;
  obgynNotes?: string;
  ovulationTrackingEnabled?: boolean;
  usualOvulationSigns?: string[];
  baselineBbtC?: number;
  baselineSkinPatterns?: string;
  baselineCravings?: string;
  baselineDigestion?: string;
  doctorQuestions?: string;
  partnerName?: string;
  comfortDrink?: string;
  comfortSnack?: string;
  comfortItem?: string;
  comfortNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CycleRecord {
  id: string;
  ownerId: string;
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  periodLength?: number;
  overallFlow: TypicalFlow;
  peakPain: number;
  hardestDay?: number;
  ovulationDate?: string;
  triggers?: string[];
  remedies?: string[];
  remedyEffectiveness?: number; // 1–5
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DailyLog {
  ownerId: string;
  dateKey: string; // YYYY-MM-DD
  flow: DailyFlow;
  clots?: boolean;
  flowColor?: FlowColor;
  painLevel: number;
  painLocations?: string[];
  symptoms?: string[];
  moods?: string[];
  energy: number;
  stress: number;
  sleepHours?: number;
  sleepQuality?: number;
  waterMl?: number;
  exerciseType?: string;
  exerciseMinutes?: number;
  exerciseIntensity?: ExerciseIntensity;
  caffeineCups?: number;
  bbtC?: number;
  bbtTime?: string;
  cervicalMucus?: CervicalMucus;
  lhTest?: LhTestResult;
  ovulationPain?: boolean;
  intimacy?: IntimacyType;
  libido?: number;
  cravings?: string[];
  skin?: SkinStatus;
  digestion?: string[];
  medicationsTaken?: string[];
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MedicationItem {
  id: string;
  ownerId: string;
  name: string;
  category: MedicationCategory;
  dosage?: string;
  frequency: string;
  reminderTime?: string;
  active: boolean;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReminderItem {
  id: string;
  ownerId: string;
  title: string;
  category: ReminderCategory;
  trigger: ReminderTrigger;
  offsetDays?: number;
  targetPhase?: CyclePhase | 'any';
  timeOfDay: string;
  enabled: boolean;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const FIELD_LIMITS = {
  displayName: 80,
  moodShifts: 400,
  caffeineHabits: 80,
  contraceptionMethod: 80,
  allergies: 240,
  obgynNotes: 800,
  baselineShort: 240,
  doctorQuestions: 1500,
  cycleNotes: 600,
  dailyNotes: 1000,
  exerciseType: 40,
  medName: 80,
  medDosage: 60,
  medFreq: 60,
  medNotes: 240,
  reminderTitle: 100,
  reminderNotes: 240,
  maxPainLocations: 12,
  maxSymptoms: 25,
  maxMoods: 15,
  maxCravings: 12,
  maxDigestion: 12,
  maxMedsTaken: 25,
  maxGoals: 10,
  maxConditions: 15,
  maxOvulationSigns: 10,
  maxTriggers: 12,
  maxRemedies: 12,
  partnerName: 60,
  comfortDrink: 80,
  comfortSnack: 120,
  comfortItem: 120,
  comfortNote: 400,
} as const;

export const TRIGGER_OPTIONS = [
  'Travel / timezone',
  'Illness / fever',
  'Exam / work stress',
  'Poor sleep week',
  'Skipped supplements',
  'New medication',
  'Intense workouts',
  'Appetite / diet shift',
  'Caffeine spike',
  'Emotional week',
];

export const REMEDY_OPTIONS = [
  'Heating pad',
  'Ginger / chamomile tea',
  'Magnesium',
  'Pain relief medicine',
  'Extra sleep / rest',
  'Gentle yoga / stretch',
  'Warm bath / shower',
  'Extra hydration',
  'Dark chocolate / iron',
  'Short walk',
];

export const PAIN_LOCATIONS = [
  'Lower abdomen',
  'Lower back',
  'Pelvis',
  'Breasts',
  'Head / temples',
  'Thighs',
  'Shoulders / neck',
  'Joints',
];

export const PHYSICAL_SYMPTOMS = [
  'Cramps',
  'Bloating',
  'Headache',
  'Migraine',
  'Breast tenderness',
  'Fatigue',
  'Backache',
  'Dizziness',
  'Hot flashes',
  'Night sweats',
  'Water retention',
  'Body aches',
  'Insomnia',
  'Brain fog',
];

export const MOOD_OPTIONS = [
  'Calm',
  'Happy',
  'Focused',
  'Energized',
  'Sensitive',
  'Anxious',
  'Irritable',
  'Low mood',
  'Overwhelmed',
  'Social',
  'Reflective',
  'Motivated',
];

export const CRAVING_OPTIONS = [
  'Sweet / chocolate',
  'Salty / crunchy',
  'Warm / comfort carbs',
  'Iron-rich / savory',
  'Fresh / fruit',
  'Spicy',
  'Higher appetite',
  'Low appetite',
];

export const DIGESTION_OPTIONS = [
  'Comfortable',
  'Gas / bloating',
  'Constipation',
  'Loose stools',
  'Nausea',
  'Heartburn',
  'Cramping gut',
];

export const EXERCISE_TYPES = [
  'Rest day',
  'Walking',
  'Yoga / stretching',
  'Pilates',
  'Strength training',
  'Running / cardio',
  'Cycling',
  'Swimming',
  'Dance / other',
];

export const TRACKING_GOALS = [
  'Predict periods reliably',
  'Understand pain & PMS patterns',
  'Improve sleep & energy alignment',
  'Fertility awareness / ovulation',
  'Track irregular cycles',
  'Prepare summaries for OB/GYN',
  'Manage contraception & meds',
];

export const MEDICAL_CONDITIONS = [
  'None diagnosed',
  'PCOS',
  'Endometriosis',
  'Uterine fibroids',
  'Thyroid condition',
  'Iron deficiency / anemia',
  'PMDD',
  'Migraines',
  'Adenomyosis',
  'Perimenopause / hormone shift',
];

export const CONTRACEPTION_OPTIONS = [
  'None',
  'Combination pill',
  'Progestin-only pill (mini-pill)',
  'Hormonal IUD',
  'Copper IUD',
  'Implant',
  'Patch',
  'Vaginal ring',
  'Condoms / barrier',
  'Fertility awareness method',
];

export const OVULATION_SIGNS = [
  'Egg-white cervical mucus',
  'Mittelschmerz (side twinge)',
  'BBT dip then rise',
  'Positive LH strip',
  'Heightened libido',
  'Mild bloating',
  'Light spotting',
];

export const PHASE_META: Record<
  CyclePhase,
  {
    label: string;
    shortLabel: string;
    tamilLabel: string;
    color: string;
    bg: string;
    border: string;
    summary: string;
  }
> = {
  menstrual: {
    label: 'Menstrual',
    shortLabel: 'Period',
    tamilLabel: 'ஓய்வு',
    color: '#B85D6E',
    bg: '#F9EBEF',
    border: '#E9CFD6',
    summary: 'Estrogen and progesterone rest at their lowest levels; warmth, iron, and gentle recovery help most.',
  },
  follicular: {
    label: 'Follicular',
    shortLabel: 'Follicular',
    tamilLabel: 'எழுச்சி',
    color: '#4E6E5B',
    bg: '#EAF1EC',
    border: '#C9D9CF',
    summary: 'Rising estrogen lifts energy, focus, and resilience—an ideal window for momentum and strength.',
  },
  ovulatory: {
    label: 'Ovulatory',
    shortLabel: 'Ovulation',
    tamilLabel: 'மலர்ச்சி',
    color: '#6E506B',
    bg: '#F2ECF1',
    border: '#D9CBD8',
    summary: 'Estrogen and LH peak around ovulation. Libido, skin clarity, and outward energy often feel highest.',
  },
  luteal: {
    label: 'Luteal',
    shortLabel: 'Luteal',
    tamilLabel: 'அமைதி',
    color: '#A8743E',
    bg: '#F7EFE5',
    border: '#E6D4BE',
    summary: 'Progesterone rises to prepare the body; steady blood sugar, sleep protection, and lower stress cushion PMS.',
  },
};
