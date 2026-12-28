// SPDX-License-Identifier: GPL-3.0-only
// © 2026 William Velásquez / VANTH. Campo harmônico e nome dos acordes.
const LETTERS = "CDEFGAB", NATURAL = [0,2,4,5,7,9,11];
const MODES = {
  maior:    {name:"Maior",           steps:[0,2,4,5,7,9,11], tonics:["C","Db","D","Eb","E","F","F#","G","Ab","A","Bb","B"]},
  menor:    {name:"Menor natural",   steps:[0,2,3,5,7,8,10], tonics:["C","C#","D","Eb","E","F","F#","G","G#","A","Bb","B"]},
  harmonica:{name:"Menor harmônica", steps:[0,2,3,5,7,8,11], tonics:["C","C#","D","Eb","E","F","F#","G","G#","A","Bb","B"]}
};
const CHORDS = [["",[0,4,7]],["m",[0,3,7]],["dim",[0,3,6]],["+",[0,4,8]],["sus4",[0,5,7]],["sus2",[0,2,7]],
  ["7",[0,4,7,10]],["7M",[0,4,7,11]],["m7",[0,3,7,10]],["m7(b5)",[0,3,6,10]],["°",[0,3,6,9]],["m(7M)",[0,3,7,11]],["+(7M)",[0,4,8,11]],
  ["6",[0,4,7,9]],["m6",[0,3,7,9]],["7sus4",[0,5,7,10]],["(add9)",[0,2,4,7]],["m(add9)",[0,2,3,7]],
  ["9",[0,2,4,7,10]],["7M(9)",[0,2,4,7,11]],["m9",[0,2,3,7,10]]];
const ROMAN = ["I","II","III","IV","V","VI","VII"];
const pcOf = n => (NATURAL[LETTERS.indexOf(n[0])] + (n.split("#").length - 1) - (n.length > 1 ? n.slice(1).split("b").length - 1 : 0) + 12) % 12;

// os 7 graus do campo, com a grafia correta (uma letra para cada grau)
function field(tonic, modeId, sevenths) {
  const steps = MODES[modeId].steps, root = pcOf(tonic), first = LETTERS.indexOf(tonic[0]);
  const notes = steps.map((s, i) => {
    const l = (first + i) % 7, pc = (root + s) % 12, d = (pc - NATURAL[l] + 18) % 12 - 6;
    return {pc, name: LETTERS[l] + (d > 0 ? "#".repeat(d) : "b".repeat(-d))};
  });
  return notes.map((n, i) => {
    const size = sevenths ? 4 : 3, intervals = Array.from({length:size}, (_, k) => (notes[(i + 2 * k) % 7].pc - n.pc + 12) % 12);
    const suffix = CHORDS.find(c => c[1].join() === intervals.join())[0];
    const minor = intervals[1] === 3;
    let roman = minor ? ROMAN[i].toLowerCase() : ROMAN[i];
    if (intervals[2] === 6) roman += intervals[3] === 10 ? "ø" : "°";
    if (intervals[2] === 8) roman += "+";
    if (sevenths && intervals[2] !== 6) roman += intervals[3] === 11 ? "7M" : "7";
    if (sevenths && intervals[3] === 9) roman += "7";
    return {pc:n.pc, note:n.name, name:n.name + suffix, intervals, roman, degree:i};
  });
}

// nome do acorde a partir das notas MIDI; degree = grau no campo, ou -1
function identify(midi, chords, tonic) {
  if (!midi.length) return null;
  const sorted = [...midi].sort((a, b) => a - b), bass = sorted[0] % 12, pcs = [...new Set(sorted.map(n => n % 12))];
  const flats = tonic.includes("b") || tonic === "F";
  const spell = pc => chords.find(c => c.pc === pc)?.note ||
    (flats ? ["C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"] : ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"])[pc];
  if (pcs.length === 1) return {name:spell(bass), kind:"nota", degree:-1};
  if (pcs.length === 2) {
    const r = pcs.find(p => pcs.includes((p + 7) % 12));
    return r === undefined ? {name:pcs.map(spell).join(" "), kind:"intervalo", degree:-1} : {name:spell(r) + "5", kind:"quinta", degree:-1};
  }
  const roots = [bass, ...pcs.filter(p => p !== bass)];
  for (const omitFifth of [false, true]) for (const r of roots) {
    const set = pcs.map(p => (p - r + 12) % 12).sort((a, b) => a - b).join();
    for (const [suffix, full] of CHORDS) {
      if (omitFifth && full.length < 4) continue;
      if ((omitFifth ? full.filter(x => x !== 7) : full).join() !== set) continue;
      // pertence ao campo se a fundamental e todas as notas do grau batem
      const d = chords.find(c => c.pc === r && c.intervals.every(x => full.includes(x)));
      const scale = chords.map(c => c.pc), inside = d && full.every(x => scale.includes((r + x) % 12));
      return {name:spell(r) + suffix + (r === bass ? "" : "/" + spell(bass)), kind:"acorde", degree:inside ? d.degree : -1};
    }
  }
  return {name:pcs.map(spell).join(" "), kind:"notas", degree:-1};
}
if (typeof module !== "undefined") module.exports = {field, identify, MODES};
