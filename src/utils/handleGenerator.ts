const PERSIAN_WORD_MAP: Record<string, string> = {
  آرش: 'arash',
  علی: 'ali',
  علیرضا: 'alireza',
  امیر: 'amir',
  امیرحسین: 'amirhossein',
  محمد: 'mohammad',
  مهدی: 'mehdi',
  محسن: 'mohsen',
  مسعود: 'masoud',
  مریم: 'maryam',
  مینا: 'mina',
  مهسا: 'mahsa',
  میلاد: 'milad',
  سارا: 'sara',
  سمانه: 'samaneh',
  سعید: 'saeed',
  سینا: 'sina',
  سپهر: 'sepehr',
  سمیرا: 'samira',
  نازنین: 'nazanin',
  نگار: 'negar',
  نرگس: 'narges',
  نیما: 'nima',
  نوید: 'navid',
  پانیذ: 'paniz',
  پویا: 'poya',
  پرستو: 'parastoo',
  پیام: 'payam',
  رضا: 'reza',
  الهام: 'elham',
  فاطمه: 'fatemeh',
  فرهاد: 'farhad',
  فرزاد: 'farzad',
  کیان: 'kian',
  کامران: 'kamran',
  کریم: 'karim',
  حسین: 'hossein',
  حسن: 'hasan',
  حمید: 'hamid',
  زهرا: 'zahra',
  زینب: 'zeinab',
  شیدا: 'sheida',
  شهاب: 'shahab',
  شیرین: 'shirin',
  بابک: 'babak',
  بهرام: 'bahram',
  بهروز: 'behrouz',
  پریسا: 'parisa',
  خسروی: 'khosravi',
  سبحانی: 'sobhani',
  رادمهر: 'radmehr',
  رضایی: 'rezaei',
  کاظمی: 'kazemi',
  فرهادی: 'farhadi',
  مرادی: 'moradi',
  شریفی: 'sharifi',
  نوری: 'noori',
  رضوانی: 'rezvani',
  توکلی: 'tavakoli',
  سلیمانی: 'soleimani',
  بهرامی: 'bahrami',
  اکبری: 'akbari',
  حیدری: 'heydari',
  موسوی: 'mousavi',
  تهرانی: 'tehrani',
  محمدی: 'mohammadi',
  احمدی: 'ahmadi',
  حسینی: 'hosseini',
  کریمی: 'karimi',
  رحیمی: 'rahimi',
  صادقی: 'sadeghi',
  باقری: 'bagheri',
  علوی: 'alavi',
  طاهری: 'taheri',
  امیری: 'amiri',
  نادری: 'naderi',
  زمانی: 'zamani',
  قاسمی: 'ghasemi',
  جعفری: 'jafari',
  اسدی: 'asadi',
  پوری: 'poori',
  نژاد: 'nejad',
  فراهانی: 'farahani',
  یزدانی: 'yazdani',
};

const PERSIAN_CHAR_MAP: Record<string, string> = {
  ا: 'a',
  آ: 'a',
  أ: 'a',
  إ: 'e',
  ب: 'b',
  پ: 'p',
  ت: 't',
  ط: 't',
  ث: 's',
  س: 's',
  ص: 's',
  ج: 'j',
  چ: 'ch',
  ح: 'h',
  ه: 'h',
  خ: 'kh',
  د: 'd',
  ذ: 'z',
  ز: 'z',
  ض: 'z',
  ظ: 'z',
  ر: 'r',
  ژ: 'zh',
  ش: 'sh',
  ع: 'a',
  غ: 'gh',
  ف: 'f',
  ق: 'gh',
  ک: 'k',
  ك: 'k',
  گ: 'g',
  ل: 'l',
  م: 'm',
  ن: 'n',
  و: 'o',
  ی: 'i',
  ي: 'i',
  ئ: 'i',
  ء: '',
};

function transliterateWord(word: string): string {
  const cleaned = word
    .replace(/[\u200c\u200f\s]/g, '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .trim();
  if (!cleaned) return '';

  const exact = PERSIAN_WORD_MAP[cleaned];
  if (exact) return exact;

  // Already Latin / alphanumeric
  if (/^[a-zA-Z0-9._-]+$/.test(cleaned)) {
    return cleaned.toLowerCase();
  }

  let out = '';
  for (const ch of cleaned) {
    if (ch in PERSIAN_CHAR_MAP) {
      out += PERSIAN_CHAR_MAP[ch];
    } else if (/[a-zA-Z0-9]/.test(ch)) {
      out += ch.toLowerCase();
    }
  }
  return out
    .replace(/[^a-z0-9]/g, '')
    .replace(/(.)\1{2,}/g, '$1$1')
    .slice(0, 18);
}

const HONORIFIC_PREFIXES = [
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

const GLUED_TITLE_RE = /^(?:دکتر|مهندس|استاد)(?=[\u0600-\u06FF]{2,})/;

function stripHonorifics(raw: string): string {
  let text = raw
    .replace(/[\u200c\u200f]/g, ' ')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s+/g, ' ')
    .trim();

  // Iteratively remove leading honorifics (spaced or glued like "دکترسمانه")
  for (let pass = 0; pass < 5; pass++) {
    const before = text;
    const lower = text.toLowerCase();
    let stripped = false;
    for (const prefix of HONORIFIC_PREFIXES) {
      if (lower.startsWith(`${prefix} `)) {
        text = text.slice(prefix.length).trim();
        stripped = true;
        break;
      }
      if (
        GLUED_TITLE_RE.test(text) &&
        (prefix === 'دکتر' || prefix === 'مهندس' || prefix === 'استاد')
      ) {
        if (text.startsWith(prefix)) {
          text = text.slice(prefix.length).trim();
          stripped = true;
          break;
        }
      }
    }
    if (!stripped || text === before) break;
  }
  return text;
}

/**
 * Generates a clean Latin corporate handle (e.g. `s.khosravi`, `h.sobhani`)
 * from a Persian or English name after stripping honorifics and titles.
 */
export function buildBaseHandle(fullName: string): string {
  const cleaned = stripHonorifics(fullName);
  const parts = cleaned.trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) return 'user';
  if (parts.length === 1) {
    const single = transliterateWord(parts[0]);
    return single.length >= 3 ? single : `${single}user`.slice(0, 10);
  }

  const first = transliterateWord(parts[0]);
  const last = transliterateWord(parts.slice(1).join(''));
  const initial = first.charAt(0) || 'u';
  const combined = `${initial}.${last}`.replace(/\.+/g, '.').replace(/^\.+|\.+$/g, '');
  if (combined.length >= 3) return combined.slice(0, 28);
  return `${first || 'user'}.${last || 'avin'}`.slice(0, 28);
}

/**
 * Resolves handle collisions by appending `2`, `3`, ... until unique.
 */
export function generateUniqueHandle(
  fullName: string,
  existingHandles: string[],
  excludeHandle?: string,
): string {
  const base = buildBaseHandle(fullName);
  const taken = new Set(
    existingHandles
      .map((h) => h.trim().toLowerCase().replace(/^@+/, ''))
      .filter((h) => h && h !== excludeHandle?.trim().toLowerCase().replace(/^@+/, '')),
  );

  if (!taken.has(base)) return base;

  let suffix = 2;
  while (taken.has(`${base}${suffix}`)) {
    suffix += 1;
  }
  return `${base}${suffix}`.slice(0, 32);
}
