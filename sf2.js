// SPDX-License-Identifier: GPL-3.0-only
// © 2026 William Velásquez / VANTH. Leitor de SoundFont do SMKVANTH.
function parseSF2(buf) {
  const d = new DataView(buf), c = {};
  const tag = o => String.fromCharCode(...new Uint8Array(buf, o, 4));
  if (buf.byteLength < 12 || tag(0) !== "RIFF" || tag(8) !== "sfbk") throw Error("não é um SF2");
  (function walk(o, end) {
    while (o + 8 <= end) {
      const id = tag(o), n = d.getUint32(o + 4, true);
      if (o + 8 + n > end) break;
      if (id === "LIST") walk(o + 12, o + 8 + n); else c[id] = [o + 8, n];
      o += 8 + n + (n & 1);
    }
  })(12, buf.byteLength);
  for (const k of ["smpl","phdr","pbag","pgen","inst","ibag","igen","shdr"])
    if (!c[k]) throw Error("SF2 incompleto");
  const u16 = (k, o) => d.getUint16(c[k][0] + o, true);
  const names = [], cache = new Map();
  for (let i = 0; i < c.phdr[1] / 38 - 1; i++)
    names.push(String.fromCharCode(...new Uint8Array(buf, c.phdr[0] + i * 38, 20)).split("\0")[0]);

  function zones(bag, gen, a, b, linkOp) {
    let global = {}; const out = [];
    for (let i = a; i < b; i++) {
      const z = {...global};
      for (let g = u16(bag, i * 4); g < u16(bag, (i + 1) * 4); g++) {
        const op = u16(gen, g * 4), p = c[gen][0] + g * 4 + 2;
        if (op === 43) z.keys = [d.getUint8(p), d.getUint8(p + 1)];
        else if (op === 44) z.vels = [d.getUint8(p), d.getUint8(p + 1)];
        else if (op === 58) z.root = d.getInt16(p, true);
        else if (op === 51) z.coarse = d.getInt16(p, true);
        else if (op === 52) z.fine = d.getInt16(p, true);
        else if (op === linkOp) z.link = d.getUint16(p, true);
      }
      if (z.link !== undefined) out.push(z); else if (i === a) global = z;
    }
    return out;
  }
  const inside = (z, k, v) => (!z.keys || k >= z.keys[0] && k <= z.keys[1]) &&
                              (!z.vels || v >= z.vels[0] && v <= z.vels[1]);
  function find(preset, key, vel) {
    for (const pz of zones("pbag", "pgen", u16("phdr", preset*38+24), u16("phdr", (preset+1)*38+24), 41)) {
      if (!inside(pz, key, vel)) continue;
      for (const z of zones("ibag", "igen", u16("inst", pz.link*22+20), u16("inst", (pz.link+1)*22+20), 53)) {
        if (!inside(z, key, vel)) continue;
        const h = c.shdr[0] + z.link * 46;
        const start = d.getUint32(h + 20, true), end = d.getUint32(h + 24, true), rate = d.getUint32(h + 36, true);
        if (end <= start || end * 2 > c.smpl[1] || !rate) continue;
        let data = cache.get(start + ":" + end);
        if (!data) {
          data = new Float32Array(end - start);
          data.forEach((_, i) => data[i] = d.getInt16(c.smpl[0] + (start + i) * 2, true) / 32768);
          cache.set(start + ":" + end, data);
        }
        const root = z.root >= 0 ? z.root : d.getUint8(h + 40);
        const cents = (z.coarse || 0) * 100 + (z.fine || 0) + d.getInt8(h + 41);
        return {data, rate, root, cents, id: start};
      }
    }
  }
  // bytes das amostras que um som usa (cada amostra conta uma vez)
  function size(preset) {
    const used = new Map();
    for (const pz of zones("pbag", "pgen", u16("phdr", preset*38+24), u16("phdr", (preset+1)*38+24), 41))
      for (const z of zones("ibag", "igen", u16("inst", pz.link*22+20), u16("inst", (pz.link+1)*22+20), 53)) {
        const h = c.shdr[0] + z.link * 46;
        used.set(z.link, Math.max(0, d.getUint32(h + 24, true) - d.getUint32(h + 20, true)) * 2);
      }
    return [...used.values()].reduce((a, b) => a + b, 0);
  }
  return {names, find, size};
}

