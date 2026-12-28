// SPDX-License-Identifier: GPL-3.0-only
// © 2026 William Velásquez / VANTH. SMKVANTH: Ataque e Eco.
const $ = id => document.getElementById(id);
const make = (tag, parent, cls = "", text = "") => { const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.append(e); return e; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ataques de demonstracao, calculados na hora (nenhuma gravacao de terceiros)
const ATTACKS = [
  {name:"Piano",   amps:[1,.5,.33,.25,.2],  decay:4,  noise:.12, len:1.2},
  {name:"Elétrico",amps:[1,.15,0,.3],       decay:3,  noise:.04, len:1.2},
  {name:"Sino",    amps:[.8,0,.6,0,0,.4],   decay:2,  noise:.02, len:1.6},
  {name:"Corda",   amps:[.8,.7,.5,.4,.3,.2],decay:5,  noise:.08, len:1},
  {name:"Madeira", amps:[1,0,.15,0,0,.35],  decay:11, noise:.2,  len:.6},
  {name:"Sopro",   amps:[1,.3,.45,.1],      decay:1,  noise:.1,  len:1.4},
  {name:"Órgão",   amps:[1,.8,.6,.5,0,.4],  decay:.4, noise:.02, len:1.8},
  {name:"Pluck",   amps:[1,.6,.6,.3,.3,.2], decay:14, noise:.3,  len:.5}
];
const ECHOES = [
  {name:"Vision",     text:"sinos claros",     mix:.85, time:2.4, ratio:3.5, index:2.6},
  {name:"Awareness",  text:"íntimo e presente",mix:.6,  time:1.4, ratio:1,   index:1.3},
  {name:"Nature",     text:"madeira, curto",   mix:.45, time:.6,  ratio:2,   index:1.8},
  {name:"Temperance", text:"pad calmo",        mix:1,   time:4.2, ratio:1,   index:.35},
  {name:"Honor",      text:"metal grave",      mix:.9,  time:3.4, ratio:.5,  index:3.2},
  {name:"Vidro",      text:"agudo e frio",     mix:.8,  time:2,   ratio:7,   index:1.2},
  {name:"Abismo",     text:"subgrave",         mix:.9,  time:3,   ratio:.25, index:1},
  {name:"Puro",       text:"só o ataque",      mix:0,   time:1,   ratio:1,   index:0}
];
const DRUMS = ["Bumbo","Caixa","Chimbal","Aberto","Palmas","Tom grave","Tom médio","Tom agudo","Aro","Sino","Prato","Condução","Chocalho","Clave","Surdo","Estalo"];
const LEDS = ["#98283F","#d9483b","#e08a2c","#d9b62c","#3f8f5f","#2a8f9a","#3f62ad","#7a4fb5","#8b8f9a"];
const FMPADS = [0,1,2,3,34,64,66,67];   // timbres de fabrica nos pads 9 a 16
const GRAV = ["cauda","epiano","cordas-ensemble","orgao","upright","vibrafone","violao","metais"];
const ARPMODES = ["Up","Down","Incl","Excl","Random","Order","Repeat"];
const RATES = ["1/4","1/4T","1/8","1/8T","1/16","1/16T","1/32","1/32T"], BEATS = [1,2/3,.5,1/3,.25,1/6,.125,1/12];
const NOTES = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
const SCALES = [["Maior",[0,2,4,5,7,9,11]],["Menor",[0,2,3,5,7,8,10]],["Dórico",[0,2,3,5,7,9,10]],["Lídio",[0,2,4,6,7,9,11]],["Penta M",[0,2,4,7,9]],["Penta m",[0,3,5,7,10]],
  ["Harmônica",[0,2,3,5,7,8,11]],["Hirajoshi",[0,2,3,7,8]],["Espanhola",[0,1,4,5,7,8,10]],["Blues",[0,3,5,6,7,10]],["Tons",[0,2,4,6,8,10]]];
const QUALITY = ["Campo","Maior","Menor","Dim","Aum"], KINDS = ["Tríade","7ª","9ª","11ª","13ª"], SHAPES = [null,[0,4,7,11],[0,3,7,10],[0,3,6,9],[0,4,8,10]];
const MODELS = {
  pro:{name:"SMK-37 PRO", badge:"SMK-37", low:53, keys:37, glow:"#98283F"},
  elite:{name:"SMK-37 Elite", badge:"ELITE", low:53, keys:37, glow:"#b0601f", dark:true},
  smk25:{name:"SMK-25", badge:"SMK-25", low:48, keys:25, glow:"#3f62ad"},
  fm1:{name:"FM-1", badge:"FM-1", low:53, keys:27, glow:"#2a7d75"}
};
// legendas das teclas do SMK-25, na ordem das 25 teclas
const LEG_SC = [...NOTES,"OFF","","","","","TRIAD","7TH","9TH","RAND","OFF","","MAJ","MIN"];
const LEG_ARP = ["UP","DOWN","INCL","EXCL","RAND","ORDER","REPT","OCT+","LATCH","GATE+","GATE-","TAP","SW+","SW-","BPM+","BPM-","SYNC","1/4","1/4T","1/8","1/8T","1/16","16T","1/32","32T"];

// --- estado que fica salvo ---
const newPad = (i, sound, eco) => ({sound, eco, mix:ECHOES[eco].mix, time:ECHOES[eco].time, attack:[90,160,120,200,110,120,150,80][i % 8], release:.5, cut:14000, dist:0, rev:0, delay:0, led:LEDS[0], fm:{vol:1}});
const factory = i => i < 8 ? {...newPad(i, "g:" + GRAV[i], 7), attack:[90,160,120,200,110,120,150,80][i]} : newPad(i, "fm:" + FMPADS[i - 8], 7);
const pads = Array.from({length:16}, (_, i) => factory(i));
const DEFAULTS = {width:.3, room:1.8, sens:.8, shift:0, master:.8, vol1:.85, vol2:.75, rev1:.15, rev2:.35, dtime:.32, dfb:.35};
const global = {...DEFAULTS};
const globe = {slot:0, keyCh:1, padCh:10, kCurve:2, pCurve:2, after:1, pedalFn:0};
const arp = {mode:0, oct:0, gate:60, swing:50, tempo:120, rate:4, latch:0, sync:0};
const rep = {gate:60, swing:50, tempo:120, rate:4, latch:0};
const scale = {base:0, type:0};
const chordSet = {quality:0, kind:0};
const emptyPattern = () => ({mode:0, len:16, steps:Array.from({length:64}, () => []), drum:Array.from({length:16}, () => []), live:[]});
const seq = {pattern:0, gate:60, swing:50, tempo:120, rate:4};
const patterns = Array.from({length:8}, emptyPattern), slots = [];
const FACTORY = JSON.stringify({globe, arp, rep, scale, chordSet, seq});

const fonts = [], sizes = new Map(), hooks = {note(){}, midi(){}, panel(){}};
let audition = "", s37in;
let ctx, out, bus, fx, conv, roomNow = 0, sel = 0, bank = 0, octave = 0, model = MODELS.pro, bend = 0, pedal = false, access;
let chords = [], chordTimer = 0;
let menu = null, holding = null, knobBank = 0, faderBank = 0, padB = 0;
const on = {arp:false, repeat:false, scale:false, chord:false, seq:false};
let pool = [], clock = 0, clockStep = 0, taps = [];
let playing = false, recording = false, stepNow = -1, seqTimer = 0, cursor = -1, page = 0, track = 0, drumEdit = false, liveStart = 0, confirmClear = false, confirmReset = false, liveTimers = [];
const held = new Map(), voices = new Map(), sustained = new Set(), rings = [], ccMap = {}, demos = new Map(), tapped = new Set(), pcDown = new Map();
const isFM = () => model === MODELS.fm1, is25 = () => model === MODELS.smk25, pattern = () => patterns[seq.pattern];

function snapshot() { return JSON.parse(JSON.stringify(pads.map(p => ({...p, sound:p.sound?.startsWith("f:") ? null : p.sound})))); }
function restorePads(list) {
  list?.forEach((p, i) => { if (pads[i] && ECHOES[p?.eco] && (p.sound === null || /^(d|fm):\d+$|^g:[a-z-]+$|^s:.+$/.test(p.sound))) Object.assign(pads[i], factory(i), p); });
}
function store() {
  slots[globe.slot] = snapshot();
  try { localStorage.setItem("smkvanth-v4", JSON.stringify({global, globe, arp, rep, scale, chordSet, seq, patterns, slots})); } catch (e) {}
}

// --- som ---
function audio() {
  if (!ctx) {
    ctx = new AudioContext({sampleRate:44100});   // o motor de timbres trabalha em 44,1 kHz
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    out = ctx.createGain(); out.connect(comp);
    // cadeia: distorcao (seco/molhado) > filtro > saida, delay e sala
    const input = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain(), shaper = ctx.createWaveShaper(), lp = ctx.createBiquadFilter();
    shaper.curve = Float32Array.from({length:1024}, (_, i) => Math.tanh((i / 511.5 - 1) * 12) * .6); lp.type = "lowpass";
    input.connect(dry).connect(lp); input.connect(shaper).connect(wet).connect(lp); lp.connect(out);
    const dSend = ctx.createGain(), delay = ctx.createDelay(2), back = ctx.createGain(); lp.connect(dSend).connect(delay).connect(out); delay.connect(back).connect(delay);
    conv = ctx.createConvolver(); conv.connect(out);
    const rSend = ctx.createGain(); lp.connect(rSend).connect(conv);
    fx = {input, dry, wet, lp, dSend, delay, back, rSend};
    bus = [["vol1","rev1"],["vol2","rev2"]].map(([v, r]) => {
      const gain = ctx.createGain(), send = ctx.createGain(); gain.connect(input); gain.connect(send).connect(conv);
      return {gain, send, v, r};
    });
    s37in = ctx.createGain(); s37in.connect(bus[0].gain);
    levels();
  }
  ctx.resume();
}
function levels() {
  if (!ctx) return;
  const p = pads[sel];
  out.gain.value = global.master;
  fx.lp.frequency.value = p.cut; fx.wet.gain.value = p.dist; fx.dry.gain.value = 1 - p.dist;
  fx.dSend.gain.value = p.delay; fx.delay.delayTime.value = global.dtime; fx.back.gain.value = global.dfb; fx.rSend.gain.value = p.rev;
  bus.forEach(b => { b.gain.gain.value = global[b.v]; b.send.gain.value = global[b.r]; });
  if (roomNow !== global.room) {
    roomNow = global.room;
    const n = Math.round(ctx.sampleRate * roomNow), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3 * .4; }
    conv.buffer = ir;
  }
}
function demo(type, key) {
  const id = type + ":" + key;
  if (!demos.has(id)) {
    const a = ATTACKS[type], rate = 22050, data = new Float32Array(Math.round(rate * a.len)), f = 440 * 2 ** ((key - 69) / 12);
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      let v = (Math.random() * 2 - 1) * a.noise * Math.exp(-t * 90);
      a.amps.forEach((amp, h) => { if (amp && f * (h + 1) < rate / 2) v += amp * Math.sin(2 * Math.PI * f * (h + 1) * t) * Math.exp(-t * a.decay * (1 + h * .6)) * .45; });
      data[i] = v * Math.min(1, i / 40) * Math.min(1, (data.length - i) / 400);
    }
    demos.set(id, {data, rate, root:key, cents:0});
  }
  return demos.get(id);
}
function drum(i, vel = 100) {
  audio();
  const t = ctx.currentTime, level = vel / 127 * .6;
  // [frequencia do corpo, queda, ruido, corte do ruido, duracao]
  const d = [[120,.3,0,0,.35],[190,.6,.8,1500,.2],[0,0,.5,8000,.05],[0,0,.45,7000,.4],[0,0,.9,1200,.14],[100,.6,0,0,.4],[150,.6,0,0,.32],[220,.6,0,0,.26],
    [800,1,.2,3000,.04],[560,1,0,0,.3],[0,0,.6,4000,1.2],[900,1,.25,6000,.7],[0,0,.3,5000,.1],[2400,1,0,0,.06],[70,.8,.1,200,.6],[1500,.3,.4,2500,.05]][i];
  const g = ctx.createGain(); g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(.001, t + d[4]); g.connect(fx.input);
  if (d[0]) { const o = ctx.createOscillator(); o.frequency.setValueAtTime(d[0], t); o.frequency.exponentialRampToValueAtTime(d[0] * d[1], t + d[4]); o.connect(g); o.start(t); o.stop(t + d[4]); }
  if (d[2]) {
    const n = ctx.createBufferSource(), buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * d[4]), ctx.sampleRate), a = buf.getChannelData(0);
    for (let k = 0; k < a.length; k++) a[k] = (Math.random() * 2 - 1) * d[2];
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = d[3]; n.buffer = buf; n.connect(hp).connect(g); n.start(t);
  }
}
function sample(p, key, vel) {
  const [kind, a, b] = p.sound.split(":");
  try { return kind === "d" ? demo(+a, key) : fonts[a].find(+b, key, vel); } catch (e) { return null; }
}
const soundName = p => nameOf(p.sound);
function nameOf(sound) {
  if (!sound) return "vazio";
  if (sound.startsWith("s:")) return sound.slice(sound.indexOf("/") + 1);
  const [kind, a, b] = sound.split(":");
  return kind === "d" ? ATTACKS[a].name : kind === "fm" ? FM1.voiceName(+a) : kind === "g" ? SONS.info(a)?.name || a : fonts[a].names[b];
}
const fmEdit = p => ({...(p.fm.alg !== undefined && {alg:p.fm.alg}), ...(p.fm.fb !== undefined && {fb:p.fm.fb}), ...(p.fm.mono !== undefined && {mono:p.fm.mono})});
let fmReady = "";
function useFM(p) {
  FM1.init(ctx); const id = p.sound + JSON.stringify(p.fm);
  if (fmReady !== id) { fmReady = id; FM1.useExternal(+p.sound.split(":")[1], fmEdit(p)); FM1.route(bus[0].gain); }
}
function noteOn(key, vel = 100) {
  audio(); release(key, true);
  const p = pads[sel], sound = audition || p.sound;
  if (!sound) { $("msg").textContent = "Este pad está vazio. Escolha um ataque abaixo."; return; }
  if (!still.matches) { rings.push({born:performance.now(), life:p.time * 700 + 500, key, vel}); if (rings.length > 40) rings.shift(); animate(); }
  if (sound.startsWith("s:")) return noteLib(sound, key, vel);
  if (sound.startsWith("fm:")) {
    useFM(audition ? {sound, fm:{}} : p); const n = key + Math.round(bend / 100); FM1.note(n, vel, true);
    voices.set(key, {tuned:[], stop() { FM1.note(n, 0, false); }}); hooks.note(true, key, vel); return;
  }
  const grav = sound.startsWith("g:") ? sound.slice(2) : "";
  if (grav && !SONS.loaded(grav)) {   // primeira vez: carrega o arquivo e toca se a tecla seguir apertada
    const wait = {tuned:[], stop() {}}; voices.set(key, wait); say("Carregando…");
    SONS.load(grav).then(() => { say(""); if (voices.get(key) === wait) { voices.delete(key); noteOn(key, vel); } },
      e => { voices.delete(key); $("msg").textContent = "Não carreguei o timbre: " + e.message; });
    return;
  }
  const parts = grav ? SONS.zones(grav, key) : [sample({sound}, key, vel)].filter(Boolean);
  if (!parts.length) { $("msg").textContent = "Este som não tem essa nota. Escolha outro."; return; }
  if (voices.size >= 24) release(voices.keys().next().value, true);
  const t = ctx.currentTime, a = p.attack / 1000, fade = .25, freq = 440 * 2 ** ((key - 69) / 12);
  const level = .5 * (1 - global.sens + global.sens * vel / 127), pan = clamp((key - 64) / 20 * global.width, -1, 1);
  const chain = b => {
    const g = ctx.createGain(), pn = ctx.createStereoPanner();
    g.gain.value = level; pn.pan.value = pan; g.connect(pn).connect(bus[b].gain);
    return g;
  };
  const A = chain(0), real = ctx.createGain(); real.connect(A);
  const tuned = [], chains = [A];
  let tail = p.release;
  for (const z of parts) {
    const src = ctx.createBufferSource();
    if (z.buffer) src.buffer = z.buffer;
    else { const buf = ctx.createBuffer(1, z.data.length, clamp(z.rate, 8000, 96000)); buf.copyToChannel(z.data, 0); src.buffer = buf; }
    src.playbackRate.value = (z.buffer ? 1 : z.rate / src.buffer.sampleRate) * 2 ** (((key - z.root) * 100 + z.cents) / 1200);
    if (z.loop) { src.loop = true; src.loopStart = z.loop[0]; src.loopEnd = z.loop[1]; }
    let last = src;
    if (z.fc) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = z.fc; f.Q.value = .5; last = last.connect(f); }
    if (z.buffer) {
      const env = ctx.createGain(), attack = Math.max(.002, z.a);
      env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(z.gain, t + attack);
      if (z.s < 1) env.gain.setTargetAtTime(z.gain * z.s, t + attack, Math.max(.01, z.d / 6));
      last = last.connect(env); tail = Math.max(tail, Math.min(z.r, 2));
    }
    last.connect(real); tuned.push(src);
  }
  if (!audition && p.mix > 0) {
    real.gain.setValueAtTime(1, t + a); real.gain.linearRampToValueAtTime(1 - p.mix, t + a + fade);
    const B = chain(1);
    tuned.push(...echoOsc(p, freq, t, a, fade, B)); chains.push(B);
  }
  tuned.forEach(x => { x.detune.value = bend; x.start(t); });
  voices.set(key, {tuned, stop(fast) {
    const n = ctx.currentTime, r = fast ? .06 : tail;
    chains.forEach(g => g.gain.setTargetAtTime(0, n, r / 4)); tuned.forEach(x => x.stop(n + r * 2));
  }});
  hooks.note(true, key, vel);
}
function release(key, fast) {
  const v = voices.get(key); if (!v) return;
  v.stop(fast); voices.delete(key); sustained.delete(key); hooks.note(false, key);
}
function echoOsc(p, freq, t, a, fade, dest) {
  const e = ECHOES[p.eco], car = ctx.createOscillator(), mod = ctx.createOscillator(), depth = ctx.createGain(), echo = ctx.createGain();
  car.frequency.value = freq; mod.frequency.value = freq * e.ratio; depth.gain.value = e.index * mod.frequency.value;
  depth.gain.setTargetAtTime(depth.gain.value * .3, t + a, p.time / 2); mod.connect(depth).connect(car.frequency);
  echo.gain.setValueAtTime(0, t); echo.gain.setValueAtTime(0, t + a * .5); echo.gain.linearRampToValueAtTime(p.mix * .45, t + a + fade);
  echo.gain.setTargetAtTime(0, t + a + fade, p.time); car.connect(echo).connect(dest);
  return [car, mod];
}
// timbre da biblioteca: toca no motor do Stage 37; o Eco (se escolhido) e somado por cima
function noteLib(sound, key, vel) {
  const p = pads[sel];
  if (!S37.ready(sound)) {
    const wait = {tuned:[], stop() {}}; voices.set(key, wait); say("Carregando…");
    S37.start(ctx, s37in).then(() => {
      say(""); if (voices.get(key) !== wait) return;
      voices.delete(key);
      if (S37.find(sound)) noteOn(key, vel); else $("msg").textContent = "Este timbre não está mais na biblioteca. Escolha outro.";
    }, e => { voices.delete(key); $("msg").textContent = "Não carreguei a biblioteca: " + e.message; });
    return;
  }
  if (voices.size >= 24) release(voices.keys().next().value, true);
  S37.use(sound); S37.send("bend", bend / 100); S37.send("on", key, Math.round(vel));
  let tuned = [], out2;
  if (!audition && p.mix > 0) {
    const t = ctx.currentTime;
    out2 = ctx.createGain(); out2.gain.value = .5; out2.connect(bus[1].gain);
    tuned = echoOsc(p, 440 * 2 ** ((key - 69) / 12), t, p.attack / 1000, .25, out2);
    tuned.forEach(x => { x.detune.value = bend; x.start(t); });
  }
  voices.set(key, {tuned, stop(fast) {
    S37.send("off", key);
    if (!out2) return;
    const n = ctx.currentTime, r = fast ? .06 : p.release;
    out2.gain.setTargetAtTime(0, n, r / 4); tuned.forEach(x => x.stop(n + r * 2));
  }});
  hooks.note(true, key, vel);
}
const allVoices = () => [...voices.keys()].forEach(k => release(k));

// amplia os paineis para a largura da tela, sem passar da altura da janela
function fit() {
  const studio = $("studio"), box = isFM() ? $("fm1") : $("device");
  studio.style.setProperty("--z", 1);
  if (innerWidth <= 860) return;
  const tall = box.getBoundingClientRect().height || 1;
  studio.style.setProperty("--z", clamp(Math.min(studio.clientWidth / 1000, (innerHeight - 24) / tall), 1, 1.4).toFixed(3));
  animate();
}

// --- entrada: tela, computador, MIDI, roda e sequenciador passam por aqui ---
const heldNotes = () => [...new Set([...held.values()].flatMap(h => h.notes))].sort((a, b) => a - b);
const scalePcs = () => on.scale ? SCALES[scale.type][1].map(x => (x + scale.base) % 12) : chords.map(c => c.pc);
function nearest(n) {
  const pcs = scalePcs();
  for (let d = 0; d < 7; d++) for (const m of [n - d, n + d]) if (pcs.includes(m % 12)) return m;
  return n;
}
function expand(key) {
  let n = key + 12 * octave + global.shift;
  if (on.scale) n = nearest(n);
  if (!on.chord) return [n];
  const size = chordSet.kind + 3;
  if (chordSet.quality) {
    const s = SHAPES[chordSet.quality];
    return [...s, 14, 17, 21].slice(0, size).map(x => n + x);
  }
  const list = chords.map(c => c.pc);
  if (!list.includes(n % 12)) { let m = n; while (!list.includes(m % 12)) m--; n = m; }
  const i = list.indexOf(n % 12);
  const notes = [n];
  for (let k = 1; k < size; k++) { let x = notes[k - 1] + 1; while (x % 12 !== list[(i + 2 * k) % 7]) x++; notes.push(x); }
  return notes;
}
function curve(v, c) { return c === 4 ? 127 : Math.round(127 * (v / 127) ** [.6, 1, 1.6][c - 1]); }
const engineOn = () => on.arp || on.repeat;
function press(id, vel = 100, notes, key = id) {
  lift(id);
  if (holding && typeof key === "number" && is25()) return shortcut(key - model.low);
  if (confirmClear && typeof key === "number") return clearConfirm(key);
  if (isFM() && !audition) {
    audio(); FM1.init(ctx); notes ||= [key + 12 * FM1.octave];
    held.set(id, {notes, vel, fm:true}); FM1.down(notes, vel); notes.forEach(n => hooks.note(true, n, vel)); changed(); return;
  }
  notes ||= expand(key);
  const fresh = !held.size;
  held.set(id, {notes, vel});
  if (engineOn()) {
    const cfg = on.arp ? arp : rep;
    if (cfg.latch && fresh) pool = [];
    notes.forEach(n => { if (!pool.includes(n)) pool.push(n); });
    if (!clock) runClock();
  } else notes.forEach(n => noteOn(n, vel));
  record(notes, vel, fresh);
  changed();
}
function lift(id) {
  const h = held.get(id); if (!h) return;
  held.delete(id);
  const left = new Set(heldNotes()), gone = h.notes.filter(n => !left.has(n));
  if (h.fm) { FM1.up(gone); gone.forEach(n => hooks.note(false, n)); changed(); return; }
  if (engineOn()) { if (!(on.arp ? arp : rep).latch) pool = pool.filter(n => left.has(n)); }
  else gone.forEach(n => { if (pedal) sustained.add(n); else release(n); });
  if (recording && playing && pattern().mode === 2) gone.forEach(n => pattern().live.push({t:liveTime(), off:n}));
  if (!held.size && recording && !playing && pattern().mode === 0 && cursor >= 0) { cursor = (cursor + 1) % pattern().len; page = cursor >> 4; panel(); }
  changed();
}
function order() {
  const base = arp.mode === 5 ? pool : [...pool].sort((a, b) => a - b);
  let list = []; for (let o = 0; o <= arp.oct; o++) list.push(...base.map(n => n + 12 * o));
  if (arp.mode === 1) list.reverse();
  if (arp.mode === 2) list = [...list, ...[...list].reverse()];
  if (arp.mode === 3) list = [...list, ...list.slice(1, -1).reverse()];
  return list;
}
const stepMs = (c, i) => 60000 / c.tempo * BEATS[c.rate] * (i % 2 ? 2 - c.swing / 50 : c.swing / 50);
function runClock() {
  if (!engineOn() || !pool.length) { clock = 0; clockStep = 0; return; }
  const c = on.arp ? (arp.sync ? {...arp, tempo:seq.tempo} : arp) : rep, t = stepMs(c, clockStep);
  const list = on.arp ? order() : pool;
  const notes = on.arp && arp.mode !== 6 ? [list[arp.mode === 4 ? Math.floor(Math.random() * list.length) : clockStep % list.length]] : [...list];
  notes.forEach(n => noteOn(n, 100)); setTimeout(() => notes.forEach(n => release(n)), t * c.gate / 100);
  clockStep++; clock = setTimeout(runClock, t);
}
function stopClock() { clearTimeout(clock); clock = clockStep = 0; pool = []; }
function changed() {
  paint(); clearTimeout(chordTimer);
  if (held.size) chordTimer = setTimeout(showChord, 45);
  else $("chord").classList.add("past");
}
function paint() {
  const notes = heldNotes();
  if (isFM() && !audition) return FM1.paint(new Set(notes.map(n => n - 12 * FM1.octave)));
  [...$("mini").children].forEach(b => b.classList.toggle("on", notes.includes(+b.dataset.n)));
  const lit = new Set([...notes, ...sustained].map(n => n - 12 * octave - global.shift));
  [...$("keys").children].forEach(b => b.classList.toggle("on", lit.has(+b.dataset.k)));
}
function setPedal(v) {
  if (isFM()) return FM1.pedal(v);
  pedal = v;
  if (!v) { const keep = new Set(heldNotes()); [...sustained].filter(n => !keep.has(n)).forEach(n => release(n)); paint(); }
}
function panic() {
  stopSeq(); stopClock(); pedal = false; recording = false; held.clear(); tapped.clear(); pcDown.clear();
  FM1.panic(); [...voices.keys()].forEach(k => release(k, true)); S37.send("alloff"); $("chord").classList.add("past"); paint();
}

// --- sequenciador: Key (16 passos), Drum (16 trilhas) e Live ---
const liveLength = () => pattern().len * 60000 / seq.tempo * BEATS[seq.rate];
const liveTime = () => (performance.now() - liveStart) % liveLength();
function record(notes, vel, fresh) {
  const pt = pattern();
  if (!on.seq && !recording) return;
  if (pt.mode === 2) { if (recording && playing) notes.forEach(n => pt.live.push({t:liveTime(), on:n, vel})); }
  else if (pt.mode === 0) {
    const i = recording && playing ? stepNow : cursor;
    if (i < 0 || (menu !== "seq" && !recording)) return;
    pt.steps[i] = fresh && !playing ? [...notes] : [...new Set([...pt.steps[i], ...notes])];
  }
  store(); if (on.seq) panel();
}
function runSeq() {
  if (!playing) return;
  const pt = pattern();
  stepNow = (stepNow + 1) % pt.len;
  const t = stepMs(seq, stepNow);
  if (pt.mode === 2) {
    if (stepNow === 0) {
      liveStart = performance.now(); liveTimers.forEach(clearTimeout);
      liveTimers = pt.live.map(e => setTimeout(() => { if (e.on !== undefined) noteOn(e.on, e.vel); else release(e.off); }, e.t));
    }
  } else if (pt.mode === 1) pt.drum.forEach((row, i) => { if (row[stepNow]) drum(i); });
  else { const notes = [...pt.steps[stepNow]]; notes.forEach(n => noteOn(n, 100)); setTimeout(() => notes.forEach(n => release(n)), t * seq.gate / 100); }
  seqTimer = setTimeout(runSeq, t);
  if (on.seq && !is25()) paintSteps();
}
function playSeq() { audio(); stopSeq(); playing = true; runSeq(); panel(); }
function stopSeq() {
  playing = false; stepNow = -1; clearTimeout(seqTimer); liveTimers.forEach(clearTimeout); liveTimers = [];
  [...voices.keys()].forEach(n => { if (!heldNotes().includes(n)) release(n); });
}
function clearConfirm(key) {
  confirmClear = false;
  const top = Array.from({length:model.keys}, (_, i) => model.low + i).filter(k => k % 12 === 0).pop();
  if (key === top) { patterns[seq.pattern] = {...emptyPattern(), mode:pattern().mode, len:pattern().len}; store(); say("Padrão apagado"); }
  else say("Nada foi apagado");
  panel();
}
// --- eclipse: o sol e o ataque real; a sombra avanca com a Metamorfose ---
const canvas = $("eclipse"), g = canvas.getContext("2d"), still = matchMedia("(prefers-reduced-motion: reduce)");
let frame = 0;
function draw(now) {
  frame = 0;
  const size = canvas.clientWidth, dpr = devicePixelRatio || 1;
  if (!size) { rings.length = 0; return; }
  if (canvas.width !== Math.round(size * dpr)) canvas.width = canvas.height = Math.round(size * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, size, size);
  const c = size / 2, R = size * .22, glow = model.glow, mix = pads[sel].mix;
  const halo = g.createRadialGradient(c, c, R * .8, c, c, R * (1.5 + pads[sel].time * .12));
  halo.addColorStop(0, glow); halo.addColorStop(1, "transparent");
  g.fillStyle = halo; g.fillRect(0, 0, size, size);
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i], age = (now - r.born) / r.life;
    if (age >= 1) { rings.splice(i, 1); continue; }
    g.globalAlpha = (1 - age) * (.3 + r.vel / 250); g.strokeStyle = r.key % 2 ? "#E5E1D9" : glow; g.lineWidth = 1.5;
    g.beginPath(); g.arc(c, c, R + age * (c - R) * (.55 + (r.key % 12) / 26), 0, 7); g.stroke();
  }
  g.globalAlpha = 1;
  g.fillStyle = "#E5E1D9"; g.beginPath(); g.arc(c - (1 - mix) * R * .2, c + (1 - mix) * R * .08, R, 0, 7); g.fill();
  g.fillStyle = "#0B0D12"; g.beginPath(); g.arc(c, c, R * .95, 0, 7); g.fill();
  g.strokeStyle = glow; g.lineWidth = 1; g.beginPath(); g.arc(c, c, size * .4, 0, 7); g.stroke();
  if (rings.length) animate();
}
function animate() { if (!frame) frame = requestAnimationFrame(draw); }


// --- campo harmonico ---
function showChord() {
  const found = identify(heldNotes(), chords, $("tonic").value); if (!found) return;
  const d = found.degree >= 0 ? chords[found.degree] : null;
  $("chordName").textContent = found.name; $("chordName").classList.toggle("long", found.name.length > 5);
  $("chordDeg").textContent = d ? "grau " + d.roman : found.kind === "acorde" ? "fora do campo" : found.kind;
  $("chord").classList.remove("past");
  $("sChord").textContent = found.name + (d ? " · grau " + d.roman : "");
  [...$("orbit").querySelectorAll("button")].forEach((b, i) => b.classList.toggle("on", i === found.degree));
}
function playDegree(i) {
  const c = chords[i], root = 53 + (c.pc - 53 % 12 + 12) % 12;
  tapped.add(i); press("d" + i, 90, c.intervals.map(x => root + x));
}
function stopDegree(i) { if (tapped.delete(i)) lift("d" + i); }
function buildField() {
  [...tapped].forEach(stopDegree);
  chords = field($("tonic").value, $("mode").value, $("sevenths").checked);
  $("orbit").querySelectorAll("button").forEach(b => b.remove());
  chords.forEach((c, i) => {
    const b = make("button", $("orbit")), a = (-90 + i * 360 / 7) * Math.PI / 180;
    b.textContent = c.roman.replace("7M", "").replace("7", ""); make("small", b).textContent = c.name;
    b.setAttribute("aria-label", "grau " + c.roman + ", " + c.name);
    b.style.left = 50 + 40 * Math.cos(a) + "%"; b.style.top = 50 + 40 * Math.sin(a) + "%";
    b.onpointerdown = e => { b.releasePointerCapture(e.pointerId); playDegree(i); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = () => stopDegree(i);
    b.onkeydown = e => { if (!e.repeat && (e.key === "Enter" || e.key === " ")) playDegree(i); }; b.onkeyup = () => stopDegree(i);
  });
  $("chordName").textContent = "—"; $("chordName").classList.remove("long"); $("chordDeg").textContent = "toque um acorde";
  try { localStorage.setItem("smkvanth-campo", JSON.stringify([$("tonic").value, $("mode").value, $("sevenths").checked])); } catch (e) {}
}
function setTonics(keep) {
  const list = MODES[$("mode").value].tonics;
  $("tonic").replaceChildren(...list.map(t => new Option(t, t)));
  $("tonic").value = list.find(t => pcOf(t) === pcOf(keep)) || "C";
}

// --- controles: cada knob e um encoder; a funcao muda com o botao ligado ---
const P = (label, obj, k, min, max, step = 1, fmt = v => v, after) => ({label, min, max, step, get:() => obj[k], text:() => String(fmt(obj[k])), set:v => { obj[k] = v; after?.(); }});
const L = (label, obj, k, list, after) => P(label, obj, k, 0, list.length - 1, 1, v => list[v], after);
const ACT = (label, fn, text = "gire") => ({label, min:-1, max:1, step:1, get:() => 0, text:() => text, set:v => { if (v) fn(v); }});
const pct = v => Math.round(v * 100) + "%", hz = v => v >= 1000 ? (v / 1000).toFixed(1) + "k" : Math.round(v), sec = v => v.toFixed(2) + "s", onoff = v => v ? "On" : "Off";
const P1 = () => pads[sel];
const cutoff = () => ({...P("Cutoff", P1(), "cut", 0, 100, 2), get:() => Math.round(Math.log(P1().cut / 300) / Math.log(14000 / 300) * 100), text:() => hz(P1().cut), set:v => { P1().cut = 300 * (14000 / 300) ** (v / 100); }});
const percent = (label, obj, k, after) => P(label, obj, k, 0, 1, .02, pct, after);
const shift = () => P("Transpose", global, "shift", -12, 12, 1, v => (v > 0 ? "+" : "") + v);
function fmParam(label, k, min, max, fallback, fmt) {
  const p = P1(), index = +p.sound.split(":")[1], now = () => p.fm[k] ?? fallback(index);
  return {label, min, max, step:1, get:now, text:() => String(fmt(now())), set:v => { p.fm[k] = v; useFM(p); }};
}
function choose(kind, v) {
  const p = P1(), list = kind === "g" ? SONS.LIST.map(x => "g:" + x.id) : kind === "d" ? ATTACKS.map((_, i) => "d:" + i) : kind === "fm" ? Array.from({length:FM1.count}, (_, i) => "fm:" + i) : fonts.flatMap((f, n) => f.names.map((_, i) => `f:${n}:${i}`));
  if (!list.length) return say("Carregue um .sf2 primeiro");
  const at = list.indexOf(p.sound);
  assign(list[at < 0 ? 0 : (at + v + list.length) % list.length]);
}
function pageKnobs() {
  const p = P1();
  if (is25() && (menu === "arp")) return [L("Mode", arp, "mode", ARPMODES), P("Oct", arp, "oct", 0, 3), P("Latch", arp, "latch", 0, 1, 1, onoff, latched), P("Gate", arp, "gate", 20, 100, 2, v => v + "%"),
    P("Swing", arp, "swing", 50, 75, 1, v => v + "%"), P("Tempo", arp, "tempo", 30, 300), L("Rate", arp, "rate", RATES), shift()];
  switch (menu) {
    case "arp": return [L("Mode", arp, "mode", ARPMODES), P("Octave", arp, "oct", 0, 3), P("Gate", arp, "gate", 20, 100, 2, v => v + "%"), P("Swing", arp, "swing", 50, 75, 1, v => v + "%"),
      P("Tempo", arp, "tempo", 30, 300), L("Rate", arp, "rate", RATES), P("Latch", arp, "latch", 0, 1, 1, onoff, latched), null];
    case "repeat": return [P("Gate", rep, "gate", 20, 100, 2, v => v + "%"), P("Swing", rep, "swing", 50, 75, 1, v => v + "%"), P("Tempo", rep, "tempo", 30, 300), L("Rate", rep, "rate", RATES), P("Latch", rep, "latch", 0, 1, 1, onoff, latched), null, null, null];
    case "scale": return [L("Base", scale, "base", NOTES), L("Escala", scale, "type", SCALES.map(s => s[0])), null, null, null, null, null, null];
    case "chord": return [L("Qualidade", chordSet, "quality", QUALITY), L("Tipo", chordSet, "kind", KINDS), null, null, null, null, null, null];
    case "patch": return [ACT("Gravados", v => choose("g", v)), ACT("SF2", v => choose("f", v)), ACT("Synth FM", v => choose("fm", v)),
      P("Eco", p, "eco", 0, 7, 1, v => ECHOES[v].name, () => { const e = ECHOES[p.eco]; p.mix = e.mix; p.time = e.time; }), ACT("Demos", v => choose("d", v)), null, null, ACT("Salvar", () => { store(); say("Pad salvo"); })];
    case "para": return p.sound?.startsWith("fm:") ? [fmParam("Algoritmo", "alg", 0, 31, FM1.voiceAlg, v => v + 1), fmParam("Feedback", "fb", 0, 7, FM1.voiceFb, v => v), fmParam("Voz", "mono", 0, 1, () => 0, v => v ? "Mono" : "Poly"), percent("Volume", p.fm, "vol", () => { global.vol1 = p.fm.vol; }), null, null, null, null] : Array(8).fill(null);
    case "fx": return [cutoff(), percent("Distorção", p, "dist"), percent("Reverb", p, "rev"), percent("Delay", p, "delay"), null, null, null, null];
    case "seq": return [P("Pattern", seq, "pattern", 0, 7, 1, v => v + 1, () => { cursor = -1; page = 0; drumEdit = false; }), L("Modo", pattern(), "mode", ["Key","Drum","Live"], () => { drumEdit = false; cursor = -1; }),
      P("Step", pattern(), "len", 1, 64, 1, v => v, () => { page = 0; }), P("Gate", seq, "gate", 20, 100, 2, v => v + "%"), P("Swing", seq, "swing", 50, 75, 1, v => v + "%"), P("Tempo", seq, "tempo", 30, 300), L("Rate", seq, "rate", RATES), null];
    case "globe": return [P("Preset", globe, "slot", 0, 7, 1, v => v + 1, () => { restorePads(slots[globe.slot]); panel(); }), P("Canal tecla", globe, "keyCh", 1, 16), P("Canal pad", globe, "padCh", 1, 16),
      P("Curva tecla", globe, "kCurve", 1, 4), P("Curva pad", globe, "pCurve", 1, 4), P("Aftertouch", globe, "after", 0, 1, 1, onoff), L("Pedal", globe, "pedalFn", ["Sustain","Express."]), ACT("Reset", () => { confirmReset = true; say("Aperte > para restaurar tudo"); })];
  }
  if (knobBank) return [percent("Metamorfose", p, "mix"), P("Eco", p, "time", .2, 5, .1, sec), percent("Distorção", p, "dist"), percent("Reverb", p, "rev"), percent("Delay", p, "delay"), P("Delay tempo", global, "dtime", .05, 1, .01, sec), P("Repetições", global, "dfb", 0, .85, .02, pct), shift()];
  return [cutoff(), P("Ataque", p, "attack", 30, 600, 10, v => v + "ms"), P("Release", p, "release", .08, 3, .04, sec), percent("Abertura", global, "width"), P("Sala", global, "room", .3, 5, .1, v => v.toFixed(1) + "s"), percent("Velocity", global, "sens"), shift(), percent("Master", global, "master")];
}
function latched() { if (!(on.arp ? arp : rep).latch) { const now = new Set(heldNotes()); pool = pool.filter(n => now.has(n)); } }
function say(text) { $("sParam").textContent = text; }
function turn(i, dir) {
  const k = pageKnobs()[i]; if (!k) return;
  audio();
  const v = Math.round((k.get() + dir * k.step) * 1000) / 1000;
  k.set(clamp(v, k.min, k.max));
  levels(); store(); panel();
  say(is25() ? String(pageKnobs()[i]?.text() ?? "") : k.label + " " + (pageKnobs()[i]?.text() ?? ""));
}
const angles = Array(8).fill(-135);
for (let i = 0; i < 8; i++) {
  const box = make("div", $("knobs"), "enc"); make("span", box, "", "K" + (i + 1));
  const d = make("div", box); make("em", box); d.tabIndex = 0; d.setAttribute("role", "slider");
  const step = n => { if (!n) return; angles[i] += n * 9; d.style.setProperty("--a", angles[i] + "deg"); turn(i, n); };
  d.style.setProperty("--a", "-135deg");
  d.onpointerdown = e => {
    d.setPointerCapture(e.pointerId); let y = e.clientY;
    d.onpointermove = m => { const n = Math.trunc((y - m.clientY) / 6); if (n) { y -= n * 6; step(Math.sign(n) * Math.min(5, Math.abs(n))); } };
    d.onpointerup = d.onpointercancel = () => d.onpointermove = null;
  };
  d.addEventListener("wheel", e => { e.preventDefault(); step(-Math.sign(e.deltaY || e.deltaX)); }, {passive:false});
  d.onkeydown = e => { const n = {ArrowUp:1, ArrowRight:1, ArrowDown:-1, ArrowLeft:-1}[e.key]; if (n) { e.preventDefault(); step(n); } };
}
const FADERS = [[["vol1","Vol. ataque"],["vol2","Vol. eco"],["rev1","Rev. ataque"],["rev2","Rev. eco"]], [["master","Master"],["width","Abertura"],["sens","Velocity"],["dfb","Repetições"]]];
for (let i = 0; i < 4; i++) {
  const l = make("label", $("faders")), input = make("input", l); make("span", l);
  Object.assign(input, {type:"range", min:0, max:1, step:.01}); input.setAttribute("aria-orientation", "vertical");
  input.oninput = () => { const [k, name] = FADERS[faderBank][i]; global[k] = +input.value; say(name + " " + pct(global[k])); levels(); store(); };
}
function faderPanel() { [...$("faders").children].forEach((l, i) => { const [k, name] = FADERS[faderBank][i]; l.firstChild.value = global[k]; l.lastChild.textContent = name; l.firstChild.setAttribute("aria-label", name); }); }

// rodas
let pitchPos = 0;
function setPitch(v) {
  pitchPos = clamp(v, -1, 1); bend = pitchPos * 200;
  voices.forEach(x => x.tuned.forEach(o => o.detune.value = bend)); S37.send("bend", bend / 100);
  $("pitch").firstChild.style.top = 56 - pitchPos * 50 + "px"; $("pitch").setAttribute("aria-valuenow", Math.round(pitchPos * 100));
}
function setMix(v) {
  pads[sel].mix = clamp(v, 0, 1); $("mix").value = pads[sel].mix;
  $("mod").firstChild.style.top = 106 - pads[sel].mix * 100 + "px"; $("mod").setAttribute("aria-valuenow", Math.round(pads[sel].mix * 100));
  animate();
}
function drag(el, get, set, done) {
  el.onpointerdown = e => {
    el.setPointerCapture(e.pointerId); const y = e.clientY, from = get();
    el.onpointermove = m => set(from + (y - m.clientY) / 100);
    el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; done?.(); };
  };
  el.onkeydown = e => { const d = {ArrowUp:.05, ArrowRight:.05, ArrowDown:-.05, ArrowLeft:-.05}[e.key]; if (d) { e.preventDefault(); set(get() + d); } };
  el.onkeyup = () => done?.();
}
drag($("pitch"), () => pitchPos, setPitch, () => setPitch(0));
drag($("mod"), () => pads[sel].mix, v => { setMix(v); say(is25() ? String(Math.round(pads[sel].mix * 127)) : "Metamorfose " + pct(pads[sel].mix)); store(); });

// pads
function memory() {
  const bars = [...document.querySelectorAll(".memory")];
  const show = (part, over, text) => bars.forEach(m => { m.querySelector("i").style.width = part * 100 + "%"; m.classList.toggle("over", over); m.querySelector("p").textContent = text; });
  if (!S37.loaded()) return show(0, false, "Calculando o espaço usado…");
  const fmLib = S37.lib.filter(t => t.cat === "FM de fábrica");
  const slots = pads.map(p => p.sound?.startsWith("s:") ? S37.find(p.sound) || null : p.sound?.startsWith("fm:") ? fmLib[Math.min(fmLib.length - 1, +p.sound.slice(3))] : null);
  const seen = new Set(); let sf = 0;
  pads.forEach(p => { if (p.sound?.startsWith("f:") && !seen.has(p.sound)) { seen.add(p.sound); sf += sizes.get(p.sound) || 0; } });
  const used = (slots.some(Boolean) ? S37.sizeOf(slots) : 0) + sf, max = S37.max(isFM()), kb = v => Math.ceil(v / 1024);
  const only = pads.filter(p => /^[gd]:/.test(p.sound || "")).length;
  show(Math.min(1, used / max), used > max, `Espaço usado nos pads: ${kb(used)} de ${kb(max)} KB` + (used > max ? ` · passou ${kb(used - max)} KB` : ` · livres ${Math.floor((max - used) / 1024)} KB`)
    + (only ? ` · ${only} pad(s) com som só do navegador, fora da conta` : ""));
}
const stepping = () => on.seq && !is25() && (pattern().mode === 0 || (pattern().mode === 1 && drumEdit));
function paintSteps() {
  if (!stepping()) return;
  [...document.querySelectorAll("#pads .pad>button, #ecos .pad>button")].forEach((b, i) => b.classList.toggle("now", page * 16 + i === stepNow));
}
function pad(parent, small, text, led, active, click) {
  const box = make("div", parent, "pad"), b = make("button", box);
  make("small", b, "", small); b.append(text); b.title = text; b.style.setProperty("--led", led);
  b.classList.toggle("on", active); b.setAttribute("aria-pressed", active); b.onclick = () => { audio(); click(); };
  return b;
}
function renderPads() {
  $("pads").replaceChildren(); $("ecos").replaceChildren();
  const pt = pattern();
  if (stepping()) {
    for (let n = 0; n < 16; n++) {
      const i = page * 16 + n, filled = pt.mode === 1 ? pt.drum[track][i] : pt.steps[i].length;
      const text = i >= pt.len ? "·" : pt.mode === 1 ? (filled ? "●" : "") : pt.steps[i].map(x => NOTES[x % 12]).join(" ");
      const b = pad($(n < 8 ? "pads" : "ecos"), "passo " + (i + 1), text, pads[sel].led, pt.mode === 0 && i === cursor, () => {
        if (i >= pt.len) return;
        if (pt.mode === 1) { pt.drum[track][i] = !pt.drum[track][i]; if (pt.drum[track][i]) drum(track); }
        else if (cursor === i) { pt.steps[i] = []; cursor = -1; }
        else { cursor = i; pt.steps[i].forEach(x => { noteOn(x, 90); setTimeout(() => release(x), 300); }); }
        store(); panel();
      });
      b.classList.toggle("step", !!filled && i < pt.len);
    }
    return paintSteps();
  }
  if (on.seq && !is25() && pt.mode === 1) {
    DRUMS.forEach((name, i) => pad($(i < 8 ? "pads" : "ecos"), "trilha " + (i + 1), name, pads[sel].led, track === i, () => {
      if (track === i) { drumEdit = true; page = 0; say(name + ": marque os passos"); } else { track = i; drum(i, curve(100, globe.pCurve)); say(name + ": clique de novo para editar"); }
      if (recording && playing && stepNow >= 0) { pt.drum[i][stepNow] = true; store(); }
      panel();
    }));
    return;
  }
  const attackPad = i => {
    const p = pads[i];
    const b = pad($("pads"), i + 1, soundName(p), p.sound ? p.led : "var(--line)", i === sel, () => setPad(i));
    b.ondragover = e => { e.preventDefault(); b.classList.add("over"); };
    b.ondragleave = () => b.classList.remove("over");
    b.ondrop = e => { e.preventDefault(); setPad(i); openFont(e.dataTransfer.files[0]); };
    if (p.sound && !is25()) { const x = make("button", b.parentNode, "x", "×"); x.setAttribute("aria-label", "Esvaziar pad " + (i + 1)); x.onclick = () => { p.sound = null; store(); setPad(i); }; }
  };
  const echoPad = (parent, i) => {
    const e = ECHOES[i], b = pad(parent, "eco " + (i + 1), e.name, pads[sel].led, pads[sel].eco === i, () => { Object.assign(pads[sel], {eco:i, mix:e.mix, time:e.time}); store(); setPad(sel); });
    b.title = e.name + ": " + e.text;
  };
  if (is25() && padB) ECHOES.forEach((_, i) => echoPad($("pads"), i));
  else for (let i = bank * 8; i < bank * 8 + 8; i++) attackPad(i);
  if (!is25()) ECHOES.forEach((_, i) => echoPad($("ecos"), i));
  if (is25()) [...$("pads").children].forEach((box, i) => box.firstChild.style.setProperty("--led", i < 4 ? "#2a8f9a" : "#7a4fb5"));
}

// botoes: um clique liga e mostra os knobs; o segundo desliga. Segurar = ajuste pelas teclas
const B37 = [["ARP","arp"],["NOTE REPEAT","repeat"],["SCALE","scale"],["CHORD","chord"],["GLOBE","globe"],["BT","bt"],["PATCH","patch"],["PARA","para"],["FX","fx"],["SEQ","seq"],["SEQ PLAY","play"],["SEQ REC","rec"]];
const B25 = [["PLAY","play"],["STOP","stop"],["REC","rec"],["BT","bt"],["ARP","arp"],["SC/CH","scch"],["KNOB-B","knobb"],["PAD-B","padb"]];
function buttonState() {
  const lit = {...on, scch:on.scale || on.chord, globe:menu === "globe", patch:menu === "patch", para:menu === "para", fx:menu === "fx", play:playing, rec:recording, knobb:knobBank, padb:padB};
  [...$("buttons").children].forEach(b => { const a = b.dataset.a; b.classList.toggle("on", !!lit[a]); b.classList.toggle("hold", holding === a); b.setAttribute("aria-pressed", !!lit[a]); });
}
function setOn(a, v) {
  if (on[a] === v) return;
  [...held.keys()].forEach(lift); allVoices();
  on[a] = v;
  if (a === "arp" && v) { on.repeat = false; on.seq = false; stopSeq(); }
  if (a === "repeat" && v) { on.arp = false; on.seq = false; stopSeq(); }
  if (a === "seq") { if (v) { on.arp = on.repeat = false; } else { stopSeq(); recording = false; cursor = -1; drumEdit = false; } }
  stopClock();
}
function button(a) {
  audio();
  if (holding === a) { holding = null; say("Teclas voltam a tocar"); return panel(); }
  holding = null;
  if (a === "bt") { say(is25() ? "bt" : "Bluetooth: só no aparelho físico"); }
  else if (a === "knobb") knobBank ^= 1;
  else if (a === "padb") { padB ^= 1; say(padB ? "Eco" : "Atq"); }
  else if (a === "stop") { stopSeq(); recording = false; }
  else if (a === "rec") {
    recording = !recording;
    if (is25()) { pattern().mode = 2; if (recording) { pattern().live = []; pattern().len = 32; playSeq(); } say(recording ? "REC" : "OK"); }
    else if (recording) { if (pattern().mode === 0 && !playing) cursor = Math.max(0, cursor); if (pattern().mode === 2 && !playing) say("Aperte SEQ PLAY para gravar ao vivo"); }
  } else if (a === "play") {
    if (playing && !is25()) stopSeq(); else { if (is25()) { recording = false; pattern().mode = 2; } playSeq(); }
  } else if (a === "scch") {
    const v = !(on.scale || on.chord); setOn("scale", v); if (!v) setOn("chord", false); say(v ? NOTES[scale.base] : "OFF");
  } else if (a in on) {
    const cfg = a === "arp" ? arp : a === "repeat" ? rep : null;
    if (!on[a]) { setOn(a, true); menu = a; }
    else if (menu !== a) menu = a;
    else if (cfg?.latch) say("Desligue o Latch primeiro");
    else { setOn(a, false); menu = null; }
    if (is25()) say(on[a] ? String(arp.tempo) : "OFF");
  } else {
    if (a === "para" && !P1().sound?.startsWith("fm:")) { setPad(8); say("PARA ajusta o Synth FM: pad 9"); }
    menu = menu === a ? null : a;
  }
  confirmClear = false; confirmReset = false; panel();
}
function shortcut(i) {
  if (holding === "arp") {
    if (i < 7) arp.mode = i;
    else if (i === 7) arp.oct = (arp.oct + 1) % 4;
    else if (i === 8) { arp.latch ^= 1; latched(); }
    else if (i === 9 || i === 10) arp.gate = clamp(arp.gate + (i === 9 ? 10 : -10), 20, 100);
    else if (i === 11) { const now = performance.now(); taps = taps.filter(t => now - t < 2500); taps.push(now); if (taps.length > 1) arp.tempo = clamp(Math.round(60000 / ((now - taps[0]) / (taps.length - 1))), 30, 300); }
    else if (i === 12 || i === 13) arp.swing = clamp(arp.swing + (i === 12 ? 5 : -5), 50, 75);
    else if (i === 14 || i === 15) arp.tempo = clamp(arp.tempo + (i === 14 ? 5 : -5), 30, 300);
    else if (i === 16) arp.sync ^= 1;
    else arp.rate = i - 17;
    say(i < 7 ? ARPMODES[i] : i === 7 ? "o " + arp.oct : i === 8 ? onoff(arp.latch) : i < 11 ? String(arp.gate) : i < 12 || i === 14 || i === 15 ? String(arp.tempo) : i < 14 ? String(arp.swing) : i === 16 ? onoff(arp.sync) : RATES[arp.rate]);
  } else {
    if (i < 12) { scale.base = i; say(NOTES[i]); }
    else if (i === 12) { setOn("scale", false); say("OFF"); }
    else if (i >= 17 && i <= 19) { chordSet.kind = i - 17; chordSet.quality = 0; setOn("chord", true); say(["3","7","9"][i - 17]); }
    else if (i === 20) { chordSet.kind = Math.floor(Math.random() * 3); chordSet.quality = 1 + Math.floor(Math.random() * 4); setOn("chord", true); say("rnd"); }
    else if (i === 21) { setOn("chord", false); say("OFF"); }
    else if (i === 23 || i === 24) { scale.type = i - 23; setOn("scale", true); say(i === 23 ? "Maj" : "Min"); }
    // o campo harmonico da pagina acompanha o tom escolhido no teclado
    const mode = scale.type === 1 ? "menor" : "maior", match = MODES[mode].tonics.find(t => pcOf(t) === scale.base);
    if (match) { $("mode").value = mode; setTonics(match); buildField(); }
  }
  store(); buttonState();
}
function renderButtons() {
  $("buttons").replaceChildren();
  (is25() ? B25 : B37).forEach(([label, a]) => {
    const b = make("button", $("buttons"), "", label); b.dataset.a = a;
    let t = 0, long = false;
    if (is25() && (a === "arp" || a === "scch")) {
      const hold = () => { long = true; holding = a; menu = a === "arp" ? "arp" : menu; if (a === "arp") setOn("arp", true); else setOn("scale", true); say("SEt"); buttonState(); panelKnobs(); };
      b.onpointerdown = () => { long = false; t = setTimeout(hold, 500); };
      b.onpointerup = b.onpointerleave = () => clearTimeout(t);
      b.onclick = e => { clearTimeout(t); if (long) { long = false; return; } if (e.shiftKey) hold(), long = false; else button(a); };
    } else b.onclick = () => button(a);
  });
}
function panelKnobs() {
  const list = pageKnobs();
  [...$("knobs").children].forEach((box, i) => {
    const k = list[i], d = box.children[1];
    box.lastChild.textContent = k ? k.label : "—";
    d.setAttribute("aria-label", "K" + (i + 1) + " " + (k ? k.label : "sem função")); d.setAttribute("aria-valuetext", k ? k.text() : "");
    d.title = k ? k.label + ": " + k.text() : "";
  });
}
const MENUS = {arp:"ARPEJADOR", repeat:"NOTE REPEAT", scale:"SCALE", chord:"CHORD", globe:"GLOBE", patch:"PATCH", para:"PARA · SYNTH FM", fx:"FX", seq:"SEQUENCIADOR"};
function panel() {
  if (isFM()) return;
  const p = P1(), pt = pattern();
  $("sTitle").textContent = menu ? MENUS[menu] : "SMKVANTH";
  $("sName").textContent = nameOf(audition || p.sound);
  $("sInfo").textContent = on.seq && !is25() ? `padrão ${seq.pattern + 1} · ${["Key","Drum","Live"][pt.mode]} · ${pt.len} passos` + (pt.len > 16 ? ` · pág. ${page + 1}` : "") : `pad ${sel + 1} · ataque`;
  $("sEco").textContent = audition ? "ouvindo da biblioteca" : p.sound?.startsWith("fm:") ? "Synth FM de 6 operadores" : `eco: ${ECHOES[p.eco].name} (${ECHOES[p.eco].text})`;
  $("eco").value = p.time; setMix(p.mix); $("preset").value = p.sound || ""; $("padNum").textContent = sel + 1;
  [...$("colors").querySelectorAll("button")].forEach(b => b.classList.toggle("on", b.dataset.c === p.led));
  [...$("banks").children].forEach(b => { b.classList.toggle("on", +b.dataset.bank === bank); b.setAttribute("aria-pressed", +b.dataset.bank === bank); });
  $("kbank").classList.toggle("on", !!knobBank); $("fbank").classList.toggle("on", !!faderBank);
  buttonState(); panelKnobs(); faderPanel(); renderPads(); memory(); animate(); hooks.panel();
  if (p.sound?.startsWith("g:")) SONS.load(p.sound.slice(2)).catch(() => {});
}
function setPad(i) {
  if (i !== sel || audition) { [...held.keys()].forEach(lift); allVoices(); }
  audition = "";
  sel = i; bank = i >> 3; levels(); panel();
}
function presetList() {
  const list = $("preset"); list.replaceChildren(new Option("Vazio", ""));
  const group = (label, options) => { const g = make("optgroup", list); g.label = label; g.append(...options); };
  group("Gravados", SONS.LIST.map(x => new Option(x.name, "g:" + x.id)));
  const fm = Array.from({length:FM1.count}, (_, i) => i);
  group("FM de fábrica M-VAVE", fm.filter(i => i < 128).map(i => new Option(String(i + 1).padStart(3, "0") + " " + FM1.voiceName(i), "fm:" + i)));
  group("FM VANTH", fm.filter(i => i >= 128).map(i => new Option(FM1.voiceName(i), "fm:" + i)));
  group("Demonstração", ATTACKS.map((a, i) => new Option(a.name, "d:" + i)));
  [...S37.CATS, "Seus timbres"].forEach(c => { const l = [...S37.lib, ...S37.mine].filter(t => t.cat === c); if (l.length) group("Biblioteca: " + c, l.map(t => new Option(t.name, t.key))); });
  fonts.forEach((f, n) => group(f.file, f.names.map((name, i) => new Option(name, `f:${n}:${i}`))));
  list.value = pads[sel].sound || "";
}

function assign(sound) {
  allVoices(); audition = "";
  if (sound.startsWith("f:")) { const [, n, i] = sound.split(":"); try { sizes.set(sound, fonts[n].size(+i)); } catch (e) {} }
  pads[sel].sound = sound || null; pads[sel].fm = {vol:pads[sel].fm.vol};
  if (sound.startsWith("g:")) { Object.assign(pads[sel], {eco:7, mix:0}); SONS.load(sound.slice(2)).catch(() => {}); }   // gravado entra puro
  if (sound.startsWith("s:")) Object.assign(pads[sel], {eco:7, mix:0, rev:0});   // a biblioteca ja traz a propria ambiencia
  store(); panel();
}
async function openFont(f) {
  if (!f) return;
  try {
    const parsed = parseSF2(await f.arrayBuffer());
    if (!parsed.names.length) throw Error("sem sons");
    parsed.file = f.name; fonts.push(parsed); presetList(); assign(`f:${fonts.length - 1}:0`);
    $("msg").textContent = `${f.name} aberto. Escolha o som na lista acima.`;
  } catch (err) { $("msg").textContent = "Não consegui abrir este arquivo: " + err.message; }
}

// teclas
function setModel(id) {
  panic(); holding = null; menu = null; Object.keys(on).forEach(k => on[k] = false); knobBank = padB = 0;
  model = MODELS[id]; $("model").value = id; $("badge").textContent = model.badge;
  const fm = isFM(); $("fm1").hidden = !fm;
  ["device", "banks", "colors"].forEach(x => $(x).hidden = fm);
  document.querySelectorAll("#studio .memory, #studio .sound, #studio > p:not(#pc), .control").forEach(x => x.hidden = fm);
  document.documentElement.style.setProperty("--glow", model.glow);
  $("device").classList.toggle("dark", !!model.dark); $("device").classList.toggle("smk25", is25());
  $("octDown").textContent = is25() ? "OCT−" : "OCTAVE −"; $("octUp").textContent = is25() ? "OCT+" : "OCTAVE +";
  audition = ""; hooks.panel();
  if (fm) { fmReady = ""; FM1.restore(); FM1.route(null); fit(); return animate(); }
  $("keys").replaceChildren(); $("legend").replaceChildren();
  if (is25()) [LEG_SC, LEG_ARP].forEach(row => row.forEach(t => make("span", $("legend"), "", t)));
  const notes = Array.from({length:model.keys}, (_, i) => model.low + i), black = k => [1,3,6,8,10].includes(k % 12);
  const w = 100 / notes.filter(k => !black(k)).length; let n = 0;
  for (const k of notes) {
    const b = make("button", $("keys"), black(k) ? "b" : "w");
    b.dataset.k = k; b.setAttribute("aria-label", "nota " + k);
    b.style.width = (black(k) ? w * .66 : w) + "%"; b.style.left = (black(k) ? n * w - w * .33 : n++ * w) + "%";
    b.onpointerdown = e => { b.releasePointerCapture(e.pointerId); press(k, curve(100, globe.kCurve)); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = () => lift(k);
    b.onkeydown = e => { if (!e.repeat && e.key === "Enter") press(k); }; b.onkeyup = () => lift(k);
  }
  renderButtons(); panel(); fit();
  if (is25()) say(String(arp.tempo));
}

// --- teclado do computador ---
const PC = ["KeyZ","KeyS","KeyX","KeyD","KeyC","KeyV","KeyG","KeyB","KeyH","KeyN","KeyJ","KeyM"], PC2 = ["KeyQ","Digit2","KeyW","Digit3","KeyE","KeyR","Digit5","KeyT","Digit6","KeyY","Digit7","KeyU","KeyI","Digit9","KeyO","Digit0","KeyP"];
function pcKey(e, isDown) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (isDown && e.target.matches?.("input[type=search],input[type=text],textarea,select")) return;
  if (e.code === "Space") { e.preventDefault(); e.stopPropagation(); if (!e.repeat) setPedal(isDown); return; }
  const digit = /^Digit([1-7])$/.exec(e.code);
  if (!isDown) {
    const id = pcDown.get(e.code); if (id === undefined) return;
    pcDown.delete(e.code); e.preventDefault();
    if (typeof id === "number") stopDegree(id); else lift(id);
    return;
  }
  if (digit && e.shiftKey) { e.preventDefault(); if (!e.repeat) { pcDown.set(e.code, digit[1] - 1); playDegree(digit[1] - 1); } return; }
  let at = PC.indexOf(e.code), base = is25() ? 48 : 60;
  if (at < 0 && (at = PC2.indexOf(e.code)) >= 0) base += 12;
  if (at < 0) return;
  e.preventDefault(); if (e.repeat) return;
  pcDown.set(e.code, "pc" + e.code); press("pc" + e.code, curve(100, globe.kCurve), null, base + at);
}
addEventListener("keydown", e => pcKey(e, true), true);
addEventListener("keyup", e => pcKey(e, false), true);

// --- MIDI: apenas escuta; nada e enviado ao teclado ---
function detect(name) {
  if (/fm[- _]?1(?!\d)/i.test(name)) return "fm1";
  if (/elite/i.test(name)) return "elite";
  if (/smk[- _]?37/i.test(name)) return "pro";
  if (/smk[- _]?25/i.test(name)) return "smk25";
  return null;
}
function message(e) {
  const [status, n, v] = e.data, type = status & 240, ch = status & 15;
  hooks.midi(e.data);
  if (isFM()) {
    if ((type === 144 || type === 128) && ch !== FM1.noteChannel) return;
    if (type === 144 && v) press(n, v);
    else if (type === 128 || type === 144) lift(n);
    else if (type === 224) FM1.bend(((v << 7 | n) - 8192) / 8192);
    else if (type === 176) {
      if (n === 64) setPedal(v >= 64);
      else if (n === 120 || n === 123) panic();
      else if (n === 1) FM1.setMod(v / 127);
      else { learn(n); if (ccMap[n] < 5) FM1.cc(ccMap[n], v / 127); }  // 4 knobs e master
    }
    return;
  }
  if (ch === globe.padCh - 1) { if (type === 144 && v) setPad(bank * 8 + n % 8); return; }
  if (type === 144 && v) press(n, curve(v, globe.kCurve));
  else if (type === 128 || type === 144) lift(n);
  else if (type === 224) setPitch(((v << 7 | n) - 8192) / 8192);
  else if (type === 176) {
    if (n === 64) { if (globe.pedalFn) { global.master = v / 127; levels(); } else setPedal(v >= 64); }
    else if (n === 120 || n === 123) panic();
    else if (n === 1) { setMix(v / 127); store(); }
    else {
      // encoders absolutos, na ordem em que forem mexidos: 8 knobs e depois 4 faders
      learn(n);
      const i = ccMap[n];
      if (i < 8) { const k = pageKnobs()[i]; if (k && k.min >= 0) { k.set(Math.round((k.min + (k.max - k.min) * v / 127) / k.step) * k.step); levels(); store(); panel(); say(k.label + " " + (pageKnobs()[i]?.text() ?? "")); } }
      else if (i < 12) { const el = $("faders").children[i - 8].firstChild; el.value = v / 127; el.oninput(); }
    }
  }
}
function learn(n) {
  if (ccMap[n] !== undefined) return;
  ccMap[n] = Object.keys(ccMap).length;
  try { localStorage.setItem("smkvanth-cc", JSON.stringify(ccMap)); } catch (e) {}
  hooks.panel();
}
function refresh() {
  panic();
  const inputs = [...access.inputs.values()].filter(i => i.state === "connected");
  inputs.forEach(i => i.onmidimessage = message);
  const known = inputs.find(i => detect(i.name || ""));
  if (known) setModel(detect(known.name));
  $("status").textContent = !inputs.length ? "Permissão concedida, mas nenhum teclado foi encontrado. Confira o cabo USB."
    : known ? `${known.name} conectado. Se o modelo estiver errado, troque em "Meu teclado".`
    : `${inputs.map(i => i.name).join(", ")} conectado. Escolha o modelo em "Meu teclado".`;
}
$("connect").onclick = async () => {
  audio();
  if (!navigator.requestMIDIAccess) { $("status").textContent = "Este navegador não tem MIDI. Use Chrome ou Edge no computador."; return; }
  try { access = await navigator.requestMIDIAccess(); }
  catch (e) { $("status").textContent = "Permissão de MIDI negada. Libere nas permissões do site e tente de novo."; return; }
  access.onstatechange = refresh; refresh();
};


$("mix").oninput = () => { setMix(+$("mix").value); store(); };
$("eco").oninput = () => { pads[sel].time = +$("eco").value; say("Eco " + pads[sel].time.toFixed(1) + " s"); store(); animate(); };
$("preset").onchange = () => { assign($("preset").value); $("preset").blur(); };
$("file").onchange = e => { openFont(e.target.files[0]); e.target.value = ""; };
document.querySelector(".file").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); $("file").click(); } };
for (const id in MODELS) $("model").append(new Option(MODELS[id].name, id));
$("model").onchange = () => { setModel($("model").value); $("model").blur(); };
[...$("banks").children].forEach(b => b.onclick = () => setPad(+b.dataset.bank * 8 + sel % 8));
$("kbank").onclick = () => { knobBank ^= 1; menu = null; panel(); say("Knobs " + (knobBank ? "9 a 16" : "1 a 8")); };
$("fbank").onclick = () => { faderBank ^= 1; panel(); say("Faders " + (faderBank ? "5 a 8" : "1 a 4")); };
function arrow(dir) {
  if (dir > 0 && confirmReset) {
    confirmReset = false; pads.forEach((p, i) => Object.assign(p, factory(i))); Object.assign(global, DEFAULTS);
    patterns.forEach((_, i) => patterns[i] = emptyPattern()); slots.length = 0;
    const f = JSON.parse(FACTORY); for (const [t, d] of [[globe, f.globe], [arp, f.arp], [rep, f.rep], [scale, f.scale], [chordSet, f.chordSet], [seq, f.seq]]) Object.assign(t, d); store(); levels(); panel(); return say("Tudo restaurado");
  }
  if (on.seq) {
    if (drumEdit && dir < 0 && page === 0) { drumEdit = false; return panel(); }
    const pages = Math.ceil(pattern().len / 16);
    if (pages > 1 && !(dir > 0 && page === pages - 1)) { page = clamp(page + dir, 0, pages - 1); return panel(); }
    if (dir > 0) { confirmClear = true; return say("Apagar: confirme no Dó mais agudo"); }
    return;
  }
  setPad((sel + 16 + dir) % 16);
}
$("prev").onclick = () => arrow(-1); $("next").onclick = () => arrow(1);
function setOctave(v) { [...held.keys()].forEach(lift); octave = clamp(v, -3, 3); say(is25() ? "o " + octave : "Oitava " + (octave > 0 ? "+" : "") + octave); paint(); }
$("octDown").onclick = e => setOctave(e.shiftKey ? 0 : octave - 1); $("octUp").onclick = e => setOctave(e.shiftKey ? 0 : octave + 1);
LEDS.forEach((c, i) => {
  const b = make("button", $("colors")); b.style.setProperty("--c", c); b.dataset.c = c; b.setAttribute("aria-label", "cor " + (i + 1));
  b.onclick = () => { pads[sel].led = c; store(); panel(); };
});
for (const id in MODES) $("mode").append(new Option(MODES[id].name, id));
let saved = ["C","maior",false];
try { const s = JSON.parse(localStorage.getItem("smkvanth-campo")); if (MODES[s[1]] && MODES[s[1]].tonics.includes(s[0])) saved = s; } catch (e) {}
$("mode").value = saved[1]; setTonics(saved[0]); $("sevenths").checked = !!saved[2];
$("mode").onchange = () => { setTonics($("tonic").value); buildField(); };
$("tonic").onchange = $("sevenths").onchange = buildField;
buildField();
try { Object.assign(ccMap, JSON.parse(localStorage.getItem("smkvanth-cc"))); } catch (e) {}
try {
  let s = JSON.parse(localStorage.getItem("smkvanth-v4"));
  if (!s) {   // memoria antiga: os 16 sons VANTH passaram para 129-144
    s = JSON.parse(localStorage.getItem("smkvanth-v3"));
    s?.slots?.forEach(list => list?.forEach(q => { const m = /^fm:(\d+)$/.exec(q?.sound); if (m && +m[1] < 16) q.sound = "fm:" + (128 + +m[1]); }));
  }
  for (const [target, data] of [[global, s.global], [globe, s.globe], [arp, s.arp], [rep, s.rep], [scale, s.scale], [chordSet, s.chordSet], [seq, s.seq]])
    for (const k in target) if (Number.isFinite(data?.[k])) target[k] = data[k];
  s.patterns?.forEach((p, i) => { if (patterns[i] && p.steps?.length === 64) patterns[i] = p; });
  slots.push(...(s.slots || [])); restorePads(slots[globe.slot]);
} catch (e) {}
addEventListener("blur", () => { [...held.keys()].forEach(lift); tapped.clear(); pcDown.clear(); setPedal(false); setPitch(0); });
addEventListener("resize", fit);
addEventListener("dragover", e => e.preventDefault()); addEventListener("drop", e => e.preventDefault());
FM1.build({wake:() => { audio(); FM1.init(ctx); }, keyDown:k => press(k), keyUp:k => lift(k)});
presetList(); setModel("pro"); setPad(0); setPitch(0);
