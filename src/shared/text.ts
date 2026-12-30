// Text comparison shared by the song and the classical matcher.

/** Lowercase ASCII words. Apostrophes close up ("D'été" → "dete"). */
export function fold(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[øØ]/g, 'o')
    .replace(/[łŁ]/g, 'l')
    .replace(/[æÆ]/g, 'ae')
    .replace(/['’‘`´]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function words(s: string): string[] {
  const f = fold(s)
  return f ? f.split(' ') : []
}

/** Edit distance, capped: returns `max + 1` as soon as it is exceeded. */
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let low = i
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      cur.push(v)
      if (v < low) low = v
    }
    if (low > max) return max + 1
    prev = cur
  }
  return prev[b.length]
}

/** Same word, allowing the typos station logs have ("Edelweis", "Simen").
 *  Short words and anything with a digit must be exact. */
export function sameWord(a: string, b: string): boolean {
  if (a === b) return true
  if (/\d/.test(a) || /\d/.test(b)) return false
  const len = Math.min(a.length, b.length)
  if (len < 5) return false
  const max = len >= 9 ? 2 : 1
  return editDistance(a, b, max) <= max
}

/** How much of `want` appears in `have`, 0 to 1. */
export function coverage(want: string[], have: string[]): number {
  if (!want.length) return 0
  return want.filter((w) => have.some((h) => sameWord(w, h))).length / want.length
}
