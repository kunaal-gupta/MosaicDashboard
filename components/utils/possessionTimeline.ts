import { isQuickPossession } from '../../backend/shared/possession';

export const possessionTimelineOptions = [
  'Quick Possession', 'Under Construction', '<6 months', '6-12 months', '12+ months'
];

export function matchesPossessionTimeline(possession: string | null | undefined, option: string): boolean {
  const label = possession?.trim().toLowerCase();
  if (!label) return false;
  if (option === 'Quick Possession') return isQuickPossession(label);
  if (option === 'Under Construction') return /^under construction\b/.test(label);
  // A stage number describes construction progress, not months until possession.
  if (/\bstage\s+\d+/.test(label)) return false;

  const range = label.match(/(\d+(?:\.\d+)?)\s*(?:[-–—]\s*(\d+(?:\.\d+)?))?\s*(?:months?\b|mos?\b)/);
  let months: number;
  if (range) {
    const lower = Number(range[1]);
    months = range[2] ? (lower + Number(range[2])) / 2 : lower;
    if (!range[2] && label.endsWith('+') && months === 12) return option === '12+ months' || option === '12months +';
    if (!range[2] && /within\s/.test(label) && months === 6) return option === '<6 months';
  } else if (label === 'now' || /\b(?:ready now|immediate(?:ly)?)\b/.test(label)) {
    months = 0;
  } else {
    if (!/\d{4}/.test(label)) return false;
    const date = Date.parse(label);
    if (Number.isNaN(date)) return false;
    months = (date - Date.now()) / (86400000 * 30);
  }

  if (option === '<6 months') return months < 6;
  if (option === '6-12 months') return months >= 6 && months <= 12;
  if (option === '12+ months' || option === '12months +') return months > 12;
  return false;
}
