import { CyclePhase } from '../types/health';

export interface PhaseWellnessPlan {
  headline: string;
  tamilHeadline: string;
  foods: string;
  movement: string;
  sleep: string;
  skin: string;
  partnerNudge: string;
}

export const PHASE_WELLNESS_PLANS: Record<CyclePhase, PhaseWellnessPlan> = {
  menstrual: {
    headline: 'Warmth, iron & slow recovery',
    tamilHeadline: 'வெப்பம், இரும்புச்சத்து & மெதுவான ஓய்வு',
    foods: 'Warm rasam, ragi malt, dates, jaggery sesame ladoo, spinach dal, and ginger/jeera tea.',
    movement: 'Rest first. Gentle child’s pose, hip stretches, or a 10-minute slow evening stroll.',
    sleep: 'Aim for an extra 30–45 minutes of sleep with a warm blanket and reduced screen glare.',
    skin: 'Keep it simple: lukewarm rinse, gentle moisturizer, and plenty of warm water.',
    partnerNudge: 'Check in gently, keep warm tea and her favorite snack handy, and lower today’s plans.',
  },
  follicular: {
    headline: 'Fresh momentum & bright energy',
    tamilHeadline: 'புதிய உற்சாகம் & தெளிவான மனநிலை',
    foods: 'Sprouts, curd rice with pomegranate, idli/dosa with sambar, pumpkin seeds, and fresh fruit.',
    movement: 'Great window for brisk walking, dance, strength training, or learning something new.',
    sleep: 'Energy rises naturally — lock in a steady bedtime to protect this clear, focused week.',
    skin: 'Estrogen lifts natural glow. Light hydration and daily sunscreen work wonders.',
    partnerNudge: 'Plan a fun outing, coffee date, or cheer on her new projects while energy is high.',
  },
  ovulatory: {
    headline: 'Peak radiance & connection',
    tamilHeadline: 'உச்ச பொலிவு & அன்பான தொடர்பு',
    foods: 'Cooling tender coconut water, cucumber-mint raita, leafy greens, almonds, and colorful fruit.',
    movement: 'Peak strength and stamina — enjoy workouts, yoga flows, or outdoor evening walks.',
    sleep: 'Stay well hydrated in the afternoon so rising body temperature does not disturb sleep.',
    skin: 'Usually clearest phase. Use gentle non-heavy moisturizer and stay hydrated.',
    partnerNudge: 'Compliment her warmth, plan a sweet dinner or long video call together.',
  },
  luteal: {
    headline: 'Steady nourishment & calm pacing',
    tamilHeadline: 'சமநிலையான உணவு & அமைதியான நடைமுறை',
    foods: 'Banana, roasted chana, dark chocolate, curd with oats, sweet potato, and chamomile/tulsi tea.',
    movement: 'Switch to moderate pilates, stretching, or sunset walks if fatigue or bloating appears.',
    sleep: 'Protect 7.5–8.5 hrs sleep, ease back on late caffeine, and wind down 30 minutes earlier.',
    skin: 'Progesterone can increase oiliness — cleanse gently before bed and avoid picking spots.',
    partnerNudge: 'Be extra patient and reassuring — a small surprise message goes a long way this week.',
  },
};
