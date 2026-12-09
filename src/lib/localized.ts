import { isRTL } from '../i18n';
import type { Place } from '../types';

type Field = 'name' | 'description' | 'rules' | 'bestTime' | 'permitNote' | 'warning' | 'entryFee';
const AR: Record<Field, keyof Place> = {
  name: 'nameAr',
  description: 'descriptionAr',
  rules: 'rulesAr',
  bestTime: 'bestTimeAr',
  permitNote: 'permitNoteAr',
  warning: 'warningAr',
  entryFee: 'entryFeeAr',
};

/** A place text in the app language: the Arabic version in Arabic when there is one, else the English. */
export function placeText(p: Pick<Place, Field> & Partial<Place>, field: Field, arabic = isRTL): string | undefined {
  const ar = p[AR[field]] as string | undefined;
  return (arabic && ar?.trim() ? ar : p[field]) || (ar?.trim() ? ar : undefined);
}

/** The place name in the app language. */
export const placeName = (p: Pick<Place, 'name'> & Partial<Place>, arabic = isRTL) => placeText(p as Place, 'name', arabic) ?? p.name;
