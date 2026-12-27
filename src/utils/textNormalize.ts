import { toEnglishDigits } from './persian';

const HONORIFIC_LIST = [
  'سرکار خانم دکتر',
  'جناب آقای دکتر',
  'سرکار خانم مهندس',
  'جناب آقای مهندس',
  'سرکار خانم',
  'جناب آقای',
  'خانم دکتر',
  'آقای دکتر',
  'آقا دکتر',
  'خانم مهندس',
  'آقای مهندس',
  'خانم استاد',
  'آقای استاد',
  'خانم',
  'آقای',
  'آقا',
  'دکتر',
  'مهندس',
  'استاد',
  'سرکار',
  'جناب',
  'dr.',
  'dr',
  'mr.',
  'mr',
  'mrs.',
  'mrs',
  'ms.',
  'ms',
];

const GLUED_TITLE_SPACE_RE = /(^|\s)(دکتر|مهندس|استاد)(?=[\u0600-\u06FF]{2,})/g;
const GLUED_PREFIX_RE = /^(خانم|آقای|آقا)(?=(دکتر|مهندس|استاد))/g;
const GLUED_HONORIFIC_STRIP_RE = /^(?:دکتر|مهندس|استاد)(?=[\u0600-\u06FF]{2,})/;

function unifyPersianChars(raw: string): string {
  return raw
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalizes a Persian person name for clean storage/display:
 * - Unifies Arabic `ي`/`ك` to Persian `ی`/`ک` and collapses spaces/ZWNJ.
 * - Inserts missing spaces after glued titles (`دکترسمانه` -> `دکتر سمانه`, `دکترپانیذ` -> `دکتر پانیذ`).
 */
export function normalizePersianName(raw: string): string {
  const base = unifyPersianChars(raw);
  if (!base) return '';
  return base
    .replace(GLUED_PREFIX_RE, '$1 ')
    .replace(GLUED_TITLE_SPACE_RE, '$1$2 ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Builds a canonical fuzzy matching key for employee deduplication/merging:
 * - Strips all Persian/Arabic/English honorifics & titles (spaced or glued).
 * - Unifies Arabic chars, digits, and collapses spaces.
 * Example: `خانم دکترسمانه خسروی` and `خانم سمانه خسروی` both -> `سمانه خسروی`.
 */
export function buildEmployeeMatchKey(raw: string): string {
  let text = toEnglishDigits(normalizePersianName(raw)).toLowerCase();
  if (!text) return '';

  for (let pass = 0; pass < 6; pass++) {
    const before = text;
    let stripped = false;
    for (const prefix of HONORIFIC_LIST) {
      if (text.startsWith(`${prefix} `)) {
        text = text.slice(prefix.length).trim();
        stripped = true;
        break;
      }
      if (
        GLUED_HONORIFIC_STRIP_RE.test(text) &&
        (prefix === 'دکتر' || prefix === 'مهندس' || prefix === 'استاد') &&
        text.startsWith(prefix)
      ) {
        text = text.slice(prefix.length).trim();
        stripped = true;
        break;
      }
    }
    if (!stripped || text === before) break;
  }

  return text
    .replace(/[.\-_,،/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
