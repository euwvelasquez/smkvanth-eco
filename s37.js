// SPDX-License-Identifier: GPL-3.0-only
// © 2026 William Velásquez / VANTH. Liga o site aos timbres e ao motor do Stage 37 (William Teclado, GPL-3.0). Ver CREDITOS.md.
const S37 = (() => {
  const FILES = ["piano","piano_leve","motor_wasm","pianos","extras","fmini","fm_fabrica","banco","motor"];
  const CATS = ["Pianos","Elétricos","Diversos","Synth: pads","Strings","Órgãos","Synth: solos","Synth: baixos","FM de fábrica"];
  const FXD = [50,45,35,0,50,60,60];
  const lib = [], mine = [], byKey = new Map();
  let job, engine, current = "", LEVEL = .72;
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const base64 = a => { let s = ""; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s); };
  const script = f => new Promise((done, fail) => {
    const s = document.createElement("script"); s.src = f + ".js"; s.async = false; s.onload = done;
    s.onerror = () => { s.remove(); fail(Error("falta o arquivo " + f + ".js")); };
    document.head.append(s);
  });
  function register(t, list) {
    let key = "s:" + t.cat + "/" + t.name, n = 2;
    while (byKey.has(key)) key = "s:" + t.cat + "/" + t.name + " #" + n++;
    t.key = key; byKey.set(key, t); list.push(t); return t;
  }
  function build() {
    const B = window.Banco;
    const list = B.library(bytes(PIANO_B64), window.PALCO_FMINI, bytes(PIANO_LEVE_B64));
    for (const e of window.PALCO_EXTRAS) list.push({name:e.name, sub:e.sub, cat:e.cat, type:B.T.SAMPLE, icon:e.icon, fx:e.fx, data:bytes(e.b64)});
    const at = list.findIndex(t => t.name === "PIANO LEVE") + 1 || 1;
    list.splice(at, 0, ...window.PALCO_PIANOS.map(e => ({name:e.name, sub:e.sub, cat:"Pianos", type:B.T.PIANO, icon:0, fx:B.FX.WIDTH, data:bytes(e.b64)})));
    list.push(...B.fmFabrica(bytes(window.PALCO_FM128)));
    list.forEach(t => register(t, lib));
    try {   // timbres que a pessoa importou
      JSON.parse(localStorage.getItem("smkvanth-seus") || "[]").forEach(t => register({...t, cat:"Seus timbres", data:bytes(t.data), key:undefined}, mine));
    } catch (e) {}
  }
  const load = () => job ||= Promise.all(FILES.map(script)).then(build).catch(e => { job = null; throw e; });
  function save() {
    try {
      localStorage.setItem("smkvanth-seus", JSON.stringify(mine.map(({name, sub, type, icon, fx, data}) => ({name, sub, type, icon, fx, data:base64(data)}))));
      return true;
    } catch (e) { return false; }
  }
  function add(t) { t.cat = "Seus timbres"; delete t.key; register(t, mine); save(); return t; }
  function remove(key) {
    const i = mine.findIndex(t => t.key === key);
    if (i >= 0) { mine.splice(i, 1); byKey.delete(key); current = ""; save(); }
  }
  let starting;
  async function start(ctx, dest) {
    await load();
    return starting ||= window.Motor.start(ctx, dest).then(() => { engine = window.Motor; }).catch(e => { starting = null; throw e; });
  }
  const find = key => byKey.get(key);
  const ready = key => !!(engine && byKey.has(key));
  // o motor recebe um timbre por vez, na posicao 0
  function use(key) {
    const t = find(key); if (!t || current === key) return;
    current = key;
    engine.send("alloff");
    engine.bank(window.Banco.buildBank([t, ...Array(7).fill(null)]), [["part",0,0],["part",1,255],["oct",0,0],["oct",1,0],["fx",0,FXD[t.fx] / 100],["tone",0,.5],
      ["level",0,LEVEL],["level",1,0],["release",.25],["reverb2",0,(t.rev >= 0 ? t.rev : 30) / 100],["leslie",0],["eq",0,0],["eq",1,0],["eq",2,0],["bend",0]]);
  }
  const send = (...m) => engine?.send(...m);
  // espaco que os timbres ocupariam no teclado, na conta do firmware do Stage 37
  const sizeOf = slots => window.Banco.sizeOf(slots);
  const max = fm1 => fm1 ? window.Banco.BANK_MAX_FM1 : window.Banco.BANK_MAX;
  return {CATS, lib, mine, load, save, start, find, ready, use, send, add, remove, sizeOf, max, loaded:() => lib.length > 0};
})();
