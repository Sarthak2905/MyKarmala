/**
 * Sounds-like search for names. Somebody types "shubham xerox" in English letters; the listing says "शुभम झेरॉक्स".
 * No dictionary can know every shop or person, so the English word is turned into a pattern of the Marathi letters it could sound like.
 * Vowel signs are optional (Marathi spells "general" as जनरल), consonants must appear in order, and each consonant allows its usual Marathi letters (t = त or ट, l = ल or ळ).
 * It is a loose match on purpose: it may find a few extra listings, but it should never miss the one that was meant.
 *
 * Only Devanagari letters are written into the pattern (never \u escapes), because the database reads the pattern, not JavaScript.
 */

const CONSONANTS: [string, string][] = [
  // longest first, so "chh" is read before "ch" and "sh" before "s"
  ["ksh", "क्?[षश]"], ["chh", "[छच]"], ["ch", "[चछ]"], ["kh", "[खक]"], ["gh", "[घग]"], ["jh", "[झज]"], ["th", "[थठत]"], ["dh", "[धढद]"], ["ph", "[फप]"], ["bh", "[भब]"], ["sh", "[शषस]"],
  ["k", "[कख]"], ["g", "[गज]"], ["c", "[कचस]"], ["j", "[जझ]"], ["z", "[जझ]"], ["t", "[तट]"], ["d", "[दड]"], ["n", "[नण]"], ["p", "[प]"], ["f", "[फ]"], ["b", "[ब]"], ["m", "[म]"],
  ["y", "[य]"], ["r", "[रऱ]"], ["l", "[लळ]"], ["v", "[व]"], ["w", "[व]"], ["s", "[सशष]"], ["h", "[ह]"], ["q", "[क]"], ["x", "क्?[सषश]"],
];
const VOWELS: [string, string][] = [
  ["aa", "[आअ]"], ["ee", "[ईइ]"], ["ii", "[ईइ]"], ["oo", "[ऊउ]"], ["ai", "[ऐएअ]"], ["au", "[औओ]"], ["ou", "[औओ]"],
  ["a", "[अआ]"], ["i", "[इई]"], ["u", "[उऊ]"], ["e", "[एऐऍ]"], ["o", "[ओऔऑ]"],
];

/** Everything that may sit between two consonants: vowel signs, or a vowel letter such as in स्टोअर्स. */
const VOWEL_FILLER = "[ािीुूेैोौॅॉृॆॊअआइईउऊएऐओऔऑऍ]*";
/** A joining half-consonant sign, or a nasal dot, between two letters. */
const JOIN = "[्ंँ]?";

/** The pattern text for one English word, or "" when it is not worth a sounds-like search (too short, or not plain letters). */
export function phoneticPattern(word: string): string {
  const w = word.toLocaleLowerCase();
  if (!/^[a-z]{3,}$/.test(w)) return "";
  let out = "";
  let i = 0;
  let afterConsonant = false;
  let first = true;
  while (i < w.length) {
    const rest = w.slice(i);
    const cons = CONSONANTS.find(([k]) => rest.startsWith(k));
    if (cons) {
      // A word starting with x sounds like "z" (xerox = झेरॉक्स).
      let cls = cons[0] === "x" && first ? "[झजक]" : cons[1];
      // "kru", "kri": Marathi writes the r as a vowel sign (कृष्ण), so the r may be missing.
      if (cons[0] === "r" && afterConsonant && /^r[ui]/.test(rest)) cls = "[रऱ]?";
      out += `${first ? "" : JOIN}${cls}${VOWEL_FILLER}`;
      i += cons[0].length;
      afterConsonant = true;
      first = false;
      continue;
    }
    const vow = VOWELS.find(([k]) => rest.startsWith(k));
    if (!vow) return "";
    // After a consonant the vowel is already allowed by the filler; at the start of a word it is a letter of its own.
    if (!afterConsonant) out += `${first ? "" : JOIN}${vow[1]}${VOWEL_FILLER}`;
    i += vow[0].length;
    afterConsonant = false;
    first = false;
  }
  return out;
}