import { CyclePhase } from '../types/health';

export interface PhaseCareGuide {
  title: string;
  energyNote: string;
  nutrition: string[];
  movement: string[];
  restAndMind: string[];
  reliefFocus: string;
}

export const PHASE_CARE_GUIDES: Record<CyclePhase, PhaseCareGuide> = {
  menstrual: {
    title: 'Restore & Replenish',
    energyNote: 'Natural dip in stamina — prioritize unhurried pacing and warmth.',
    nutrition: [
      'Iron-rich foods paired with vitamin C (lentils, spinach, citrus, red meat)',
      'Warm broths, ginger or chamomile tea to ease uterine cramping',
      'Magnesium sources (dark chocolate, pumpkin seeds, avocado)',
    ],
    movement: [
      'Slow neighborhood walks or restorative stretching',
      'Gentle hip-opening yoga for lower-back tension',
      'Skip high-intensity sessions if pain or fatigue is elevated',
    ],
    restAndMind: [
      'Add 30–60 minutes of extra sleep where possible',
      'Apply a warm heating pad across the lower abdomen or back',
      'Keep evening screens soft and wind down earlier',
    ],
    reliefFocus: 'If cramps spike above 6/10 or heavy flow persists, note clots and pad/cup count for your doctor report.',
  },
  follicular: {
    title: 'Build & Explore',
    energyNote: 'Estrogen rises steadily, often brightening mood, sleep, and focus.',
    nutrition: [
      'Crisp seasonal greens, fermented foods, and lean proteins',
      'Complex carbohydrates (oats, quinoa, roasted sweet potato) for steady training fuel',
      'Fresh hydration with electrolytes as activity ramps up',
    ],
    movement: [
      'Progressive strength training and new skill-based workouts',
      'Brisk cardio, running, cycling, or dance sessions',
      'Slightly longer warm-ups keep joints feeling buoyant',
    ],
    restAndMind: [
      'Great window for deep creative planning or tackling deferred projects',
      'Keep consistent morning sunlight to lock in circadian rhythm',
      'Check BBT at the same time each morning to establish a clean follicular baseline',
    ],
    reliefFocus: 'Notice cervical mucus transitioning from dry toward creamy as ovulation approaches.',
  },
  ovulatory: {
    title: 'Connect & Shine',
    energyNote: 'Peak estrogen and LH often bring outward confidence and peak physical output.',
    nutrition: [
      'Fiber-rich cruciferous vegetables (broccoli, arugula, Brussels sprouts)',
      'Antioxidant berries, zinc-rich seeds, and light balanced meals',
      'Extra water to support fertile cervical mucus quality',
    ],
    movement: [
      'Peak-effort sessions, intervals, group classes, or social sports',
      'Pair higher intensity with thorough cool-downs and protein recovery',
      'Listen for sharp one-sided lower-pelvic twinges (mittelschmerz)',
    ],
    restAndMind: [
      'Schedule key conversations, collaborations, or social plans',
      'Log LH test strips and BBT to confirm your thermal shift afterward',
      'Balance stimulating days with quiet hydration breaks',
    ],
    reliefFocus: 'Egg-white mucus plus a positive LH strip typically signals ovulation within 12–36 hours.',
  },
  luteal: {
    title: 'Steady & Ground',
    energyNote: 'Metabolic demand rises slightly while progesterone calms—then tapers before bleeding.',
    nutrition: [
      'Balanced protein + healthy fat + slow carbs every 3–4 hours to curb cravings',
      'Vitamin B6 and calcium foods (chickpeas, salmon, yogurt, leafy greens)',
      'Ease back on late-day caffeine and heavy salt to soften bloating',
    ],
    movement: [
      'Moderate Pilates, steady-state strength, and longer scenic walks',
      'Shift to gentler mobility and stretching in the final 4–5 days',
      'Outdoor daylight walks noticeably reduce premenstrual irritability',
    ],
    restAndMind: [
      'Protect sleep cool-down — body temperature runs ~0.3–0.5°C warmer now',
      'Keep extra buffer time between obligations and honor lower social bandwidth',
      'Journaling evening stressors helps prevent cycle-linked rumination',
    ],
    reliefFocus: 'Track how sleep duration and stress map against PMS days in your Analytics tab.',
  },
};

export function getContextualTips(params: {
  phase: CyclePhase;
  painLevel?: number;
  stress?: number;
  sleepHours?: number;
  waterMl?: number;
  waterGoalMl?: number;
  symptoms?: string[];
}): string[] {
  const tips: string[] = [];
  const { phase, painLevel = 0, stress = 2, sleepHours, waterMl, waterGoalMl = 2200, symptoms = [] } = params;

  if (painLevel >= 5) {
    tips.push('Elevated pain logged — prioritize gentle heat therapy, magnesium-rich dinner, and lower-impact movement today.');
  }
  if (sleepHours !== undefined && sleepHours < 6.5) {
    tips.push('Short sleep tends to amplify cramps and irritability. A 20-minute afternoon rest and earlier bedtime can help reset.');
  }
  if (stress >= 4) {
    tips.push('High stress logged — elevated cortisol can delay ovulation or intensify PMS. Try 5 minutes of slow nasal breathing.');
  }
  if (waterMl !== undefined && waterMl < waterGoalMl * 0.55) {
    tips.push('Hydration is trailing your daily target — a tall glass of water with a pinch of minerals may help ease headaches or bloating.');
  }
  if (symptoms.includes('Bloating')) {
    tips.push('Peppermint or fennel tea, light walking after meals, and easing back on sodium help calm abdominal bloating.');
  }
  if (symptoms.includes('Headache') || symptoms.includes('Migraine')) {
    tips.push('For cycle-linked headaches, prioritize steady meals, dark quiet rest, hydration, and note any caffeine shift.');
  }

  if (tips.length === 0) {
    tips.push(PHASE_CARE_GUIDES[phase].reliefFocus);
  }
  return tips.slice(0, 3);
}
