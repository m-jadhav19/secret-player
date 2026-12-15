/** Letters that do not fully fold via NFD + strip combining marks. */
const CHAR_FOLD: Record<string, string> = {
  æ: "ae",
  Æ: "ae",
  ø: "o",
  Ø: "o",
  ł: "l",
  Ł: "l",
  ß: "ss",
  œ: "oe",
  Œ: "oe",
  ð: "d",
  Ð: "d",
  þ: "th",
  Þ: "th",
  đ: "d",
  Đ: "d",
};

/**
 * Fold text for bidirectional search: accents and special letters become
 * plain ASCII so "odegaard" and "ødegaard" both match "Ødegaard".
 */
export function foldSearchText(value: string): string {
  const stripped = value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  let out = "";
  for (const ch of stripped) {
    out += CHAR_FOLD[ch] ?? ch;
  }
  return out
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

/** Max edit distance allowed for fuzzy matches, by query length. */
export function fuzzyThreshold(queryLen: number): number {
  if (queryLen < 3) return 0;
  if (queryLen < 5) return 1;
  return 2;
}

export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const rows = b.length + 1;
  let prev = new Array<number>(rows);
  let curr = new Array<number>(rows);
  for (let j = 0; j < rows; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(
        prev[j]! + 1,
        curr[j - 1]! + 1,
        prev[j - 1]! + cost,
      );
    }
    [prev, curr] = [curr, prev];
  }
  return prev[b.length]!;
}

/** Best Levenshtein distance of query against full name or any token. */
export function bestFuzzyDistance(query: string, foldedName: string): number {
  let best = editDistance(query, foldedName);
  if (best === 0) return 0;
  for (const token of foldedName.split(" ")) {
    if (!token) continue;
    best = Math.min(best, editDistance(query, token));
    if (best === 0) return 0;
  }
  return best;
}
