/** Pure helpers for model pages (no Supabase import, so tests can load them). */

export const MODEL_TYPES = ['fashion', 'commercial', 'beauty', 'food_hands', 'fitness', 'bridal', 'lifestyle', 'editorial', 'runway', 'other'] as const;
export type ModelType = (typeof MODEL_TYPES)[number];
export const MODEL_GENDERS = ['female', 'male'] as const;
export type ModelGender = (typeof MODEL_GENDERS)[number];
export const MODEL_EXPERIENCE = ['new', 'some', 'pro'] as const;
export type ModelExperience = (typeof MODEL_EXPERIENCE)[number];
/** Age filter in the Models list. */
export const MODEL_AGES = ['18-24', '25-34', '35-44', '45+'] as const;
export type ModelAge = (typeof MODEL_AGES)[number];

/** Age from the birth year (the year is stored so the age stays right over time). */
export const ageOf = (birthYear: number, now = new Date()) => now.getFullYear() - birthYear;

/** Birth year for an age typed by the model. */
export const birthYearFor = (age: number, now = new Date()) => now.getFullYear() - age;

export function inAgeRange(age: number, range: ModelAge): boolean {
  if (range === '45+') return age >= 45;
  const [lo, hi] = range.split('-').map(Number);
  return age >= lo && age <= hi;
}

/** Ages people may type: 18 to 80. */
export const validModelAge = (age: number) => Number.isInteger(age) && age >= 18 && age <= 80;
