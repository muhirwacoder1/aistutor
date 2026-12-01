const stop = new Set((
  "a an and are as at be by can could do does explain for from give has how i if in is it me my name of on or please should " +
  "some tell than that the their them then these they this to use was what when where which why will with would you your " +
  "ari bya cya iki igihe iki ko ku kugira maze mu na ni niki nte nyereka rwo se uko wo ya yo za"
).split(" "));

export function curriculumTerms(value: string) {
  return [...new Set((value.normalize("NFKC").toLocaleLowerCase("en").match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter(word => word.length >= 2 && !stop.has(word))
    .map(word => /^[a-z]{5,}s$/.test(word) ? word.slice(0, -1) : word))];
}

export function questionTerms(value: string) {
  const words = curriculumTerms(value);
  const lower = value.toLowerCase();
  if (/\d+\s*\/\s*\d+|\b(ibice|igice|kabiri|kane|half|quarter|third)\b/.test(lower)) {
    words.push("fraction");
  }
  if (/ibice bingana|\bequal\b|\bequivalent\b|\bingana\b/.test(lower)) words.push("equivalent");
  return [...new Set(words)].slice(0, 12);
}
