// SPDX-License-Identifier: GPL-3.0-only
// © 2026 William Velásquez / VANTH. FM-1 virtual: motor FM de 6 operadores e painel.
// Funcoes conforme o manual do FM-1; o motor e os sons sao proprios (nao e o firmware do aparelho).
const FM1 = (() => {
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const el = (tag, parent, cls = "", text = "") => { const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.append(e); return e; };

// 32 algoritmos de 6 operadores: "portadoras|modulador>destino|operador com feedback"
const ALGS = ["13|21 43 54 65|6","13|21 43 54 65|2","14|32 21 65 54|6","14|32 21 65 54|6","135|21 43 65|6","135|21 43 65|6",
 "13|21 43 53 65|6","13|21 43 53 65|4","13|21 43 53 65|2","14|32 21 54 64|3","14|32 21 54 64|6","13|21 43 53 63|2","13|21 43 53 63|6",
 "13|21 43 54 64|6","13|21 43 54 64|2","1|21 31 51 43 65|6","1|21 31 51 43 65|2","1|21 31 41 54 65|3","145|32 21 64 65|6",
 "124|31 32 54 64|3","1245|31 32 64 65|3","1345|21 63 64 65|6","1245|32 64 65|6","12345|63 64 65|6","12345|64 65|6",
 "124|32 54 64|6","124|32 54 64|3","136|21 54 43|5","1235|43 65|6","1236|54 43|5","12345|65|6","123456||6"
].map(s => { const [c, m, fb] = s.split("|"); return {carriers:[...c].map(n => n - 1), mods:m ? m.split(" ").map(p => [p[0] - 1, p[1] - 1]) : [], fb:fb - 1}; });

// --- motor (roda no AudioWorklet) ---
function engine() {
  const TAU = Math.PI * 2, SIZE = 4096, SIN = new Float32Array(SIZE + 1);
  for (let i = 0; i <= SIZE; i++) SIN[i] = Math.sin(TAU * i / SIZE);
  const sine = p => { p -= Math.floor(p); return SIN[(p * SIZE) | 0]; };
  const amp = l => l <= 0 ? 0 : Math.pow(2, (l - 99) / 8);
  const speed = (r, up) => .3 * Math.pow(2, r / 7.5) * (up ? 3 : 1);
  const move = (cur, to, r, dt) => cur < to ? Math.min(to, cur + speed(r, true) * dt) : Math.max(to, cur - speed(r, false) * dt);
  // curvas do formato DX7 (nivel, envelope, escala por tecla), conforme o motor aberto msfa (Apache-2.0)
  const LUT = [0,5,9,13,17,20,23,25,27,29,31,33,35,37,39,41,42,43,45,46];
  const EXP = [0,1,2,3,4,5,6,7,8,9,11,14,16,19,23,27,33,39,47,56,66,80,94,110,126,142,158,174,190,206,222,238,250];
  const PIT = [-128,-116,-104,-95,-85,-76,-68,-61,-56,-52,-49,-46,-43,-41,-39,-37,-35,-33,-32, ...Array.from({length:64}, (_, i) => i - 31), 33,34,35,38,40,43,46,49,53,58,65,73,82,92,103,115,127];
  const scaled = l => l >= 20 ? 28 + Math.min(99, l) : LUT[Math.max(0, l | 0)];
  const dxAmp = u => Math.pow(2, (u - 127) / 8);
  function keyScale(note, o) {
    const off = note - o.bp - 17, group = off >= 0 ? Math.floor((off + 1) / 3) : Math.floor((1 - off) / 3), depth = off >= 0 ? o.rd : o.ld, curve = off >= 0 ? o.rc : o.lc;
    const s = curve === 0 || curve === 3 ? (group * depth * 329) >> 12 : (EXP[Math.min(32, group)] * depth * 329) >> 15;
    return curve < 2 ? -s : s;
  }
  function dxMove(cur, to, r, extra, dt) {
    const q = Math.min(63, ((r * 41) >> 6) + extra), v = (4 + (q & 3)) * Math.pow(2, 8 + (q >> 2)) * 8 * 689.0625 / 16777216;
    if (cur > to) return Math.max(to, cur - v * dt);
    if (cur < 40) cur = Math.min(to, 40);
    return Math.min(to, cur + v * dt * (2 + (127 - cur) / 8));
  }
  registerProcessor("fm6", class extends AudioWorkletProcessor {
    constructor(o) {
      super(); this.algs = o.processorOptions.algs; this.voices = []; this.patch = null; this.bend = 0; this.lfo = 0; this.hold = 0; this.sh = 0;
      this.port.onmessage = e => this.message(e.data);
    }
    message(m) {
      if (m.t === "patch") this.patch = m.patch;
      else if (m.t === "bend") this.bend = m.v;
      else if (m.t === "panic") this.voices = [];
      else if (m.t === "off") this.voices.forEach(v => { if (v.note === m.note && !v.off) { v.off = true; v.ops.forEach(o => o.stage = 3); v.ps = 3; } });
      else if (m.t === "on" && this.patch) this.start(m.note, m.vel);
    }
    start(note, vel) {
      const p = this.patch;
      if (p.mono) this.voices = []; else this.voices = this.voices.filter(v => v.note !== note);
      if (this.voices.length >= 12) this.voices.shift();
      if (p.lfo.sync) this.lfo = 0;
      const tn = note + p.transpose - 24, vk = o => 1 - o.kvs / 7 * (1 - Math.pow(vel / 127, 1.5));
      const ops = p.ops.map(p.dx ? (o, i) => {
        const out = Math.max(0, Math.min(127, scaled(o.out) + (o.out ? keyScale(tn, o) : 0)));
        return {i, stage:0, env:scaled(o.l[3]), level:o.out ? dxAmp(out) * vk(o) : 0, phase:p.sync ? 0 : Math.random(), last:0, gain:0,
          extra:(o.rs * Math.min(31, Math.max(0, Math.floor(tn / 3) - 7))) >> 3};
      } : (o, i) => {
        const x = clamp((note - (o.bp + 9)) / 36, -1, 1), depth = x < 0 ? o.ld : o.rd, curve = x < 0 ? o.lc : o.rc, a = Math.abs(x);
        const level = o.out > 0 ? Math.max(0, Math.min(99, o.out + (curve < 2 ? -1 : 1) * depth * (curve % 2 ? a * a : a))) : 0;
        const v = 1 - o.kvs / 7 * (1 - Math.pow(vel / 127, 1.5));
        return {i, stage:0, env:o.l[3], level:amp(level) * v, phase:p.sync ? 0 : Math.random(), last:0, gain:0, rs:Math.pow(2, o.rs * (note - 60) / 96)};
      });
      this.voices.push({note, vel, ops, off:false, age:0, gone:0, ps:0, pe:p.pit.l[3], y1:0, y2:0, e:p.env ? 0 : 1, attacking:true});
    }
    process(_, outputs) {
      const out = outputs[0][0], p = this.patch, n = out.length, dt = n / sampleRate;
      if (!p) return true;
      const alg = this.algs[p.alg], l = p.lfo;
      const before = this.lfo; const sr = Math.max(1, (165 * l.speed) >> 6);
      this.lfo += (p.dx ? .00587 * sr * (sr < 160 ? 11 : 11 + ((sr - 160) >> 4)) : .06 * Math.pow(2, l.speed / 11)) * dt;
      if (Math.floor(before) !== Math.floor(this.lfo)) this.sh = Math.random() * 2 - 1;
      const f = this.lfo - Math.floor(this.lfo);
      const wave = [1 - 4 * Math.abs(f - .5), 1 - 2 * f, 2 * f - 1, f < .5 ? 1 : -1, Math.sin(TAU * f), this.sh][l.wave];
      const fb = p.fb ? (p.dx ? 1 : .6) * Math.pow(2, p.fb - 7) : 0, norm = .22 / Math.sqrt(alg.carriers.length);
      const mods = [0,1,2,3,4,5].map(t => alg.mods.filter(m => m[1] === t).map(m => m[0]));
      const sig = new Float64Array(6);
      for (let k = this.voices.length - 1; k >= 0; k--) {
        const v = this.voices[k]; v.age += dt;
        const fade = l.delay ? Math.min(1, v.age / (l.delay / 33)) : 1;
        const s = v.ps; v.pe = move(v.pe, p.pit.l[s], p.pit.r[s], dt); if (v.ps < 2 && v.pe === p.pit.l[s]) v.ps++;
        const semis = v.note + (p.transpose - 24) + this.bend + (p.dx ? PIT[Math.round(Math.max(0, Math.min(99, v.pe)))] * .375 : (v.pe - 50) * .96) + wave * fade * l.pmd / 99 * [0,.1,.25,.45,.7,1.1,2,4][l.pms];
        const base = 440 * Math.pow(2, (semis - 69) / 12);
        // envelope ADSR do botao ENV (so quando editado)
        let e0 = v.e;
        if (p.env) {
          const [a, d, sus, r] = p.env, t = x => x ? .01 * Math.pow(2, x) : .004;
          if (v.off) v.e *= Math.exp(-dt / (t(r) * (r ? 2 : .5)));
          else if (v.attacking) { v.e += dt / t(a); if (v.e >= 1) { v.e = 1; v.attacking = false; } }
          else v.e += (sus / 8 - v.e) * (1 - Math.exp(-dt / (t(d) * .7)));
        } else v.e = e0 = 1;
        let alive = false;
        if (v.off) v.gone += dt;
        for (const op of v.ops) {
          const o = p.ops[op.i], st = op.stage, target = o.l[st];
          const goal = p.dx ? scaled(target) : target;
          op.env = p.dx ? dxMove(op.env, goal, o.r[st], op.extra, dt) : move(op.env, goal, Math.min(99, o.r[st] * (st ? op.rs : 1)), dt);
          if (st < 2 && op.env === goal) op.stage++;
          const am = 1 - l.amd / 99 * o.ams / 3 * fade * (1 - wave) / 2;
          op.from = op.gain; op.gain = (p.dx ? dxAmp(op.env) : amp(op.env)) * op.level * am;
          let hz = o.fixed ? Math.pow(10, (o.coarse % 4) + o.fine / 100) : base * (o.coarse || .5) * (1 + o.fine / 100);
          op.inc = hz * Math.pow(2, (o.det - 7) * 1.5 / 1200) / sampleRate;
          if (alg.carriers.includes(op.i) && (!v.off || (v.gone < 8 && op.env > (p.dx ? 20 : 6)))) alive = true;
        }
        if (v.off && p.env && v.e < .001) alive = false;
        for (let i = 0; i < n; i++) {
          const x = i / n;
          for (let j = 5; j >= 0; j--) {
            const op = v.ops[j]; let pm = 0;
            for (const m of mods[j]) pm += sig[m] * 2;
            if (j === alg.fb) pm += (v.y1 + v.y2) * .5 * fb;
            op.phase += op.inc; op.phase -= Math.floor(op.phase);
            sig[j] = sine(op.phase + pm) * (op.from + (op.gain - op.from) * x);
            if (j === alg.fb) { v.y2 = v.y1; v.y1 = sig[j]; }
          }
          let sum = 0; for (const c of alg.carriers) sum += sig[c];
          out[i] += sum * norm * (e0 + (v.e - e0) * x);
        }
        if (!alive) this.voices.splice(k, 1);
      }
      return true;
    }
  });
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
}

// --- sons proprios ---
const FXNAMES = {filter:"Filter", reverb:"Reverb", delay:"Delay", dist:"Distortion", chorus:"Chorus", phaser:"Phaser"};
const baseFx = () => [
  {id:"filter", on:0, type:0, cut:80, q:5}, {id:"reverb", on:1, type:1, decay:45, mix:22}, {id:"delay", on:0, decay:35, rate:40, mix:25},
  {id:"dist", on:0, gain:30, tone:60, level:60}, {id:"chorus", on:0, freq:25, depth:40, mix:40}, {id:"phaser", on:0, freq:20, depth:60, mix:50}
];
// operador: [coarse, nivel, r1, r2, r3, r4, l1, l2, l3, detune]
function voice(name, alg, fbk, ops, fx = {}) {
  const p = {name, alg:alg - 1, fb:fbk, sync:1, transpose:24, mono:0, env:null,
    ops:ops.map(([coarse, out, r1, r2, r3, r4, l1, l2, l3, det = 7]) => ({r:[r1,r2,r3,r4], l:[l1,l2,l3,0], det, coarse, fine:0, fixed:0, ams:0, kvs:3, out, ld:0, rd:0, bp:39, lc:0, rc:0, rs:2})),
    pit:{r:[99,99,99,99], l:[50,50,50,50]}, lfo:{wave:0, speed:35, pmd:0, amd:0, delay:0, pms:3, sync:1}, fx:baseFx()};
  for (const id in fx) Object.assign(p.fx.find(f => f.id === id), {on:1}, fx[id]);
  return p;
}
const P = [95,45,28,58,99,82,0], M = [95,55,35,58,99,72,0];   // percussivo
const S = [62,40,30,45,99,95,92], B = [72,50,35,55,99,88,82];  // sustentado
const op = (c, o, e, d) => [c, o, ...e, d];
const VOICES = [
  voice("PIANO 1", 5, 6, [op(1,99,P), op(1,76,M), op(1,86,P,8), op(3,66,M), op(1,78,P,6), op(7,56,M)]),
  voice("E.PIANO", 5, 4, [op(1,99,P), op(1,68,M), op(1,90,P,9), op(1,74,M), op(1,72,P,5), op(14,58,M)], {chorus:{}}),
  voice("SINOS", 5, 2, [op(1,95,[95,32,25,35,99,80,0]), op(3,76,P), op(2,85,P,9), op(7,70,P), op(1,80,P), op(11,60,M)], {reverb:{decay:70, mix:35}}),
  voice("BAIXO", 16, 5, [op(1,99,B), op(1,78,M), op(1,66,M), op(3,56,M), op(0,72,M), op(1,60,M)]),
  voice("METAIS", 22, 6, [op(1,92,S), op(1,80,[55,40,30,50,99,88,85]), op(1,99,S,9), op(1,95,S), op(1,90,S,5), op(1,74,[58,35,30,45,99,85,80])]),
  voice("CORDAS", 2, 5, [op(1,99,[55,40,30,40,99,96,94]), op(1,70,S), op(1,92,[54,40,30,40,99,96,94],10), op(2,62,S), op(3,55,S,4), op(4,48,S)], {chorus:{}}),
  voice("ORGAO", 32, 0, [op(0,90,[99,99,99,75,99,99,99]), op(1,99,[99,99,99,75,99,99,99]), op(2,88,[99,99,99,75,99,99,99]), op(3,78,[99,99,99,75,99,99,99]), op(4,72,[99,99,99,75,99,99,99]), op(8,66,[99,99,99,75,99,99,99])], {chorus:{freq:55}}),
  voice("PAD CALMO", 5, 3, [op(1,99,[58,30,30,32,99,95,92]), op(1,62,[50,30,30,30,99,90,85]), op(1,95,[57,30,30,32,99,95,92],11), op(2,54,S), op(0,85,[58,30,30,32,99,95,92],3), op(1,58,S)], {reverb:{type:1, decay:80, mix:40}}),
  voice("PLUCK", 3, 5, [op(1,99,[99,50,35,60,99,75,0]), op(2,74,[99,60,40,60,99,60,0]), op(1,62,M), op(1,92,[99,55,35,60,99,70,0],9), op(3,68,M), op(1,55,M)], {delay:{}}),
  voice("MARIMBA", 5, 0, [op(1,99,[99,58,40,65,99,70,0]), op(4,70,[99,75,50,65,99,55,0]), op(1,80,[99,55,40,65,99,70,0]), op(10,58,[99,80,50,65,99,40,0]), op(0,0,M), op(1,0,M)]),
  voice("LEAD", 1, 7, [op(1,99,B), op(1,80,B), op(1,88,B,10), op(1,70,B), op(2,60,B), op(1,66,B)], {delay:{mix:18}}),
  voice("FLAUTA", 5, 6, [op(1,99,[60,45,35,55,99,92,90]), op(1,58,S), op(2,60,S), op(1,40,S), op(0,0,S), op(1,0,S)]),
  voice("CLAV", 3, 6, [op(1,99,P), op(3,80,P), op(5,66,M), op(1,85,P), op(1,72,P), op(7,60,M)], {phaser:{}}),
  voice("VIDRO", 5, 1, [op(1,95,P), op(7,72,S), op(2,80,S,10), op(11,58,S), op(1,70,[45,30,30,40,99,92,88],4), op(3,55,S)], {reverb:{type:2, decay:75, mix:38}}),
  voice("ABISMO", 16, 6, [op(0,99,[55,35,30,40,99,92,90]), op(0,72,S), op(1,66,S), op(1,52,S), op(1,58,[30,25,25,30,99,80,70]), op(3,48,S)], {filter:{cut:55}}),
  voice("CORO", 2, 6, [op(1,99,[48,40,30,42,99,96,94]), op(1,56,S), op(2,80,[48,40,30,42,99,96,94],9), op(1,62,S), op(3,44,S), op(1,40,S)], {chorus:{depth:60}, reverb:{mix:35}})
];
const ABOUT = ["Piano elétrico clássico","Piano de sino suave","Sinos brilhantes","Baixo redondo","Metais encorpados","Cordas em conjunto","Órgão de barras","Fundo que respira","Corda beliscada","Barras de madeira","Solo afiado","Sopro doce","Teclado percussivo","Cristal frio","Grave profundo","Vozes sintéticas"];
const INIT = () => voice("INIT VOICE", 1, 0, [op(1,99,[99,99,99,70,99,99,99]), ...Array(5).fill(op(1,0,[99,99,99,70,99,99,99]))]);
// 001-128: os timbres de fabrica (factory.js). 129-144: os sons VANTH.
const DX = Uint8Array.from(atob(FACTORY_DX7), c => c.charCodeAt(0));
function unpack(i) {
  const raw = DX.subarray(i * 128, i * 128 + 128), at = k => raw[102 + k];
  const ops = Array.from({length:6}, (_, n) => {
    const b = raw.subarray((5 - n) * 17, (6 - n) * 17);
    return {r:[...b.subarray(0, 4)], l:[...b.subarray(4, 8)], bp:b[8], ld:b[9], rd:b[10], lc:b[11] & 3, rc:(b[11] >> 2) & 3, rs:b[12] & 7, det:(b[12] >> 3) & 15,
      ams:b[13] & 3, kvs:(b[13] >> 2) & 7, out:b[14], fixed:b[15] & 1, coarse:(b[15] >> 1) & 31, fine:b[16]};
  });
  return {name:String.fromCharCode(...raw.subarray(118, 128)).replace(/\s+$/, ""), dx:1, alg:at(8) & 31, fb:at(9) & 7, sync:(at(9) >> 3) & 1, transpose:at(15), mono:0, env:null, ops,
    pit:{r:[at(0), at(1), at(2), at(3)], l:[at(4), at(5), at(6), at(7)]},
    lfo:{speed:at(10), delay:at(11), pmd:at(12), amd:at(13), sync:at(14) & 1, wave:Math.min(5, (at(14) >> 1) & 7), pms:(at(14) >> 4) & 7}, fx:baseFx()};
}
const FM = 128, TOTAL = FM + VOICES.length;
const factory = i => i < FM ? unpack(i) : VOICES[i - FM] ? structuredClone(VOICES[i - FM]) : INIT();
const names = Array.from({length:TOTAL}, (_, i) => i < FM ? unpack(i).name : VOICES[i - FM].name);
const category = i => i >= FM ? "VANTH" : i >= 96 ? "Percussão e efeitos" : i < 32 ? ["Pianos","Órgãos","Leads","Pads"][i % 4] : i < 64 ? ["Guitarras","Guitarras","Baixos","Baixos"][i % 4] : ["Metais","Sopros","Cordas","Vozes"][i % 4];

// --- estado ---
const RATES = ["1/4","1/8","1/8T","1/16","1/16T","1/32"], BEATS = [1,.5,1/3,.25,1/6,.125];
const MODES = ["Up","Down","Inclusive","Exclusive","Random","Order","Repeat"];
const WAVES = ["Triangle","Saw Down","Saw Up","Square","Sine","S & H"];
const glob = {noteCh:1, fxCh:1, up:2, down:2};
const arp = {on:0, mode:0, oct:1, rate:1, tempo:120, gate:60, swing:50, latch:0};
const seq = {on:0, pattern:0, rate:3, tempo:120, gate:60, swing:50, patterns:Array.from({length:16}, () => Array.from({length:16}, () => []))};
let saved = {}, slot = 0, patch = factory(0), master = 80, octave = 0;
let screen = "home", page = 0, fxSel = 0, grabbed = 0, section = "0", note = "", noteUntil = 0, confirm = false, algUntil = 0;
let ctx, node, ready, out, analyser, fxIn, chain = [], reverbKey = "";
let playing = 0, rec = 0, cursor = 0, stepNow = -1, seqTimer = 0, arpTimer = 0, arpStep = 0, pool = [], keysDown = new Set(), sustain = false;
const sounding = new Set(), held = new Map(), delayed = new Set();

function persist() { try { localStorage.setItem("smkvanth-fm1b", JSON.stringify({saved, glob, patterns:seq.patterns, master})); } catch (e) {} }
function load(i) { slot = (i + TOTAL) % TOTAL; patch = saved[slot] ? structuredClone(saved[slot]) : factory(slot); apply(); rebuild(); keyNames(); }
// as 16 teclas brancas mostram o grupo de 16 onde esta o timbre atual
function keyNames() {
  Object.values(keyEls).forEach(b => {
    if (b.dataset.step === undefined) return;
    const n = Math.floor(slot / 16) * 16 + +b.dataset.step, label = b.querySelectorAll("span");
    b.dataset.slot = n; label[0].textContent = saved[n]?.name || names[n] || ""; label[1].textContent = n < TOTAL ? n + 1 : "";
  });
}

// --- audio e efeitos ---
function init(context) {
  if (ctx) return;
  ctx = context;
  analyser = ctx.createAnalyser(); analyser.fftSize = 1024; out = ctx.createGain(); fxIn = ctx.createGain();
  const limit = ctx.createDynamicsCompressor(); out.connect(limit).connect(analyser).connect(ctx.destination);
  out.gain.value = master / 100; rebuild();
  // no site publicado usa blob:; aberto direto do computador (file://) so o data: funciona
  const code = "(" + engine + ")()";
  const url = location.protocol === "file:" ? "data:text/javascript;charset=utf-8," + encodeURIComponent(code) : URL.createObjectURL(new Blob([code], {type:"text/javascript"}));
  ready = ctx.audioWorklet.addModule(url).then(() => {
    node = new AudioWorkletNode(ctx, "fm6", {numberOfInputs:0, outputChannelCount:[1], processorOptions:{algs:ALGS}});
    node.connect(fxIn); apply();
  }).catch(() => say("Este navegador não abriu o motor FM"));
}
const send = m => { if (node) node.port.postMessage(m); else ready?.then(() => node?.port.postMessage(m)); };
const apply = () => send({t:"patch", patch});
function effect(f) {
  const input = ctx.createGain(), output = ctx.createGain(), stops = [];
  if (!f.on) { input.connect(output); return {input, output, stops}; }
  const wet = ctx.createGain(), dry = ctx.createGain(); wet.connect(output); dry.connect(output); input.connect(dry);
  const mix = v => { wet.gain.value = v; dry.gain.value = 1 - v * .5; };
  const lfo = (hz, depth, target) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz; g.gain.value = depth; o.connect(g).connect(target); o.start(); stops.push(o); };
  if (f.id === "filter") {
    const b = ctx.createBiquadFilter(); b.type = ["lowpass","bandpass","highpass"][f.type]; b.frequency.value = 100 * 200 ** (f.cut / 100); b.Q.value = f.q / 100 * 18 + .5;
    input.connect(b).connect(wet); wet.gain.value = 1; dry.gain.value = 0;
  } else if (f.id === "reverb") {
    const c = ctx.createConvolver(), secs = [.8, 2.6, 1.6][f.type] * (.3 + f.decay / 60), len = Math.round(ctx.sampleRate * secs), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let last = 0; for (let i = 0; i < len; i++) { const r = Math.random() * 2 - 1; last = f.type === 2 ? r : (last + r) / 2; d[i] = last * (1 - i / len) ** 3 * .5; } }
    c.buffer = ir; input.connect(c).connect(wet); mix(f.mix / 100);
  } else if (f.id === "delay") {
    const d = ctx.createDelay(2), back = ctx.createGain(); d.delayTime.value = .05 + (100 - f.rate) / 100 * .7; back.gain.value = f.decay / 100 * .85;
    input.connect(d).connect(wet); d.connect(back).connect(d); mix(f.mix / 100);
  } else if (f.id === "dist") {
    const w = ctx.createWaveShaper(), tone = ctx.createBiquadFilter(), k = 1 + f.gain / 100 * 40;
    w.curve = Float32Array.from({length:1024}, (_, i) => Math.tanh((i / 511.5 - 1) * k)); tone.type = "lowpass"; tone.frequency.value = 500 * 30 ** (f.tone / 100);
    input.connect(w).connect(tone).connect(wet); wet.gain.value = f.level / 100 * .5; dry.gain.value = 0;
  } else if (f.id === "chorus") {
    const d = ctx.createDelay(.1); d.delayTime.value = .018; lfo(.1 + f.freq / 100 * 5, f.depth / 100 * .008, d.delayTime); input.connect(d).connect(wet); mix(f.mix / 100);
  } else {
    let last = input; const hz = .05 + f.freq / 100 * 4;
    for (let i = 0; i < 4; i++) { const a = ctx.createBiquadFilter(); a.type = "allpass"; a.frequency.value = 900; lfo(hz, f.depth / 100 * 800, a.frequency); last = last.connect(a); }
    last.connect(wet); mix(f.mix / 100);
  }
  return {input, output, stops};
}
function rebuild(list = patch.fx) {
  if (!ctx) return;
  fxIn.disconnect(); chain.forEach(e => { e.stops.forEach(o => o.stop()); e.output.disconnect(); });
  chain = list.map(effect);
  chain.reduce((from, e) => { from.connect(e.input); return e.output; }, fxIn).connect(out);
}
let rebuildTimer = 0;
const refx = () => { clearTimeout(rebuildTimer); rebuildTimer = setTimeout(rebuild, 60); };

// --- notas, arpejo e sequenciador ---
const on = (n, v) => { sounding.add(n); send({t:"on", note:n, vel:v}); };
const off = n => { sounding.delete(n); send({t:"off", note:n}); };
function down(notes, vel) {
  notes.forEach(n => {
    held.set(n, vel); delayed.delete(n);
    if (rec && seq.on) write(n);
    if (arp.on) {
      if (arp.latch && !keysDown.size) pool = [];
      if (!pool.includes(n)) pool.push(n);
      keysDown.add(n); if (!arpTimer) runArp();
    } else on(n, vel);
  });
  draw();
}
function up(notes) {
  notes.forEach(n => {
    held.delete(n);
    if (arp.on) { keysDown.delete(n); if (!arp.latch) pool = pool.filter(x => x !== n); }
    else if (sustain) delayed.add(n); else off(n);
  });
  draw();
}
function pedal(v) { sustain = v; if (!v) { delayed.forEach(off); delayed.clear(); } }
const stepTime = (s, i) => 60000 / s.tempo * BEATS[s.rate] * (i % 2 ? 2 - s.swing / 50 : s.swing / 50);
function order() {
  const base = arp.mode === 5 ? pool : [...pool].sort((a, b) => a - b);
  let list = []; for (let o = 0; o < arp.oct; o++) list.push(...base.map(n => n + 12 * o));
  if (arp.mode === 1) list.reverse();
  if (arp.mode === 2) list = [...list, ...[...list].reverse()];
  if (arp.mode === 3) list = [...list, ...list.slice(1, -1).reverse()];
  return list;
}
function runArp() {
  if (!arp.on || !pool.length) { arpTimer = 0; arpStep = 0; return; }
  const list = order(), t = stepTime(arp, arpStep);
  const notes = arp.mode === 6 ? list : [list[arp.mode === 4 ? Math.floor(Math.random() * list.length) : arpStep % list.length]];
  notes.forEach(n => on(n, 100)); setTimeout(() => notes.forEach(off), t * arp.gate / 100);
  arpStep++; arpTimer = setTimeout(runArp, t);
}
function stopArp() { clearTimeout(arpTimer); arpTimer = arpStep = 0; pool = []; keysDown.clear(); }
const steps = () => seq.patterns[seq.pattern];
function write(n) {
  if (playing) { if (stepNow >= 0 && !steps()[stepNow].includes(n)) steps()[stepNow].push(n); }
  else {
    // notas tocadas juntas entram no mesmo passo
    if (held.size > 1) steps()[(cursor + 15) % 16].push(n); else { steps()[cursor] = [n]; cursor = (cursor + 1) % 16; }
  }
  persist();
}
function runSeq() {
  if (!playing) return;
  stepNow = (stepNow + 1) % 16;
  const notes = [...steps()[stepNow]], t = stepTime(seq, stepNow);
  notes.forEach(n => on(n, 100)); setTimeout(() => notes.forEach(off), t * seq.gate / 100);
  seqTimer = setTimeout(runSeq, t); leds(); draw();
}
function stopSeq() { playing = 0; stepNow = -1; clearTimeout(seqTimer); }
function panic() { stopSeq(); stopArp(); rec = 0; held.clear(); delayed.clear(); sounding.clear(); sustain = false; send({t:"panic"}); if (ui) { lights(); leds(); draw(); } }

// --- parametros dos 4 knobs, conforme a tela ---
const num = (label, o, k, min, max, fmt = v => v, after = apply) => ({label, get:() => o[k], text:() => String(fmt(o[k])), min, max, set:v => { o[k] = v; after(); }});
const pick = (label, o, k, list, after) => num(label, o, k, 0, list.length - 1, v => list[v], after);
const onoff = (label, o, k, after) => pick(label, o, k, ["Off","On"], after);
const NOTE = v => ["A","A#","B","C","C#","D","D#","E","F","F#","G","G#"][v % 12] + (Math.floor((v + 9) / 12) - 1);
function fxParams(f) {
  const n = (label, k, fmt) => num(label, f, k, 0, 100, fmt, refx), sw = onoff("On", f, "on", refx);
  if (f.id === "filter") return [pick("Type", f, "type", ["Low Pass","Band Pass","High Pass"], refx), n("CutOff", "cut", v => Math.round(100 * 200 ** (v / 100)) + "Hz"), n("Q", "q"), sw];
  if (f.id === "reverb") return [pick("Type", f, "type", ["Room","Hall","Plate"], refx), n("Decay", "decay"), n("Mix", "mix"), sw];
  if (f.id === "delay") return [n("Decay", "decay"), n("Rate", "rate"), n("Mix", "mix"), sw];
  if (f.id === "dist") return [n("Gain", "gain"), n("Tone", "tone"), n("Level", "level"), sw];
  return [n("Freq", "freq"), n("Depth", "depth"), n("Mix", "mix"), sw];
}
function pages() {
  if (screen === "fx") return [fxParams(patch.fx[fxSel])];
  if (screen === "env") {
    const d = patch.env || [0,0,8,2];
    return [["Attack","Decay","Sustain","Release"].map((n, i) => ({label:n, min:0, max:8, get:() => d[i], text:() => String(d[i]), set:v => { d[i] = v; patch.env = d; apply(); }}))];
  }
  const l = patch.lfo;
  if (screen === "lfo") return [[pick("Wave", l, "wave", WAVES), num("Speed", l, "speed", 0, 99), num("PMD", l, "pmd", 0, 99), num("AMD", l, "amd", 0, 99)],
    [num("Delay", l, "delay", 0, 99), num("P.Sens", l, "pms", 0, 7), onoff("LFO Sync", l, "sync"), onoff("Osc Sync", patch, "sync")]];
  if (screen === "edit") {
    if (section === "pit") return [patch.pit.r.map((_, i) => num("Rate " + (i + 1), patch.pit.r, i, 0, 99)), patch.pit.l.map((_, i) => num("Level " + (i + 1), patch.pit.l, i, 0, 99))];
    if (section === "glo") return [[num("Algorithm", patch, "alg", 0, 31), num("Feedback", patch, "fb", 0, 7), onoff("Osc Sync", patch, "sync"), num("Transpose", patch, "transpose", 0, 48)]];
    const o = patch.ops[+section], curves = ["-LN","-EX","+LN","+EX"];
    return [o.r.map((_, i) => num("Rate " + (i + 1), o.r, i, 0, 99)), o.l.map((_, i) => num("Level " + (i + 1), o.l, i, 0, 99)),
      [num("Detune", o, "det", 0, 14), num("Coarse", o, "coarse", 0, 31), num("Fine", o, "fine", 0, 99), pick("Mode", o, "fixed", ["Ratio","Fixed"])],
      [num("A.Mod", o, "ams", 0, 3), num("KeyVel", o, "kvs", 0, 7), num("Level", o, "out", 0, 99)],
      [num("L Depth", o, "ld", 0, 99), num("R Depth", o, "rd", 0, 99), num("Break", o, "bp", 0, 99, NOTE)],
      [pick("L Curve", o, "lc", curves), pick("R Curve", o, "rc", curves), num("RateScl", o, "rs", 0, 7)]];
  }
  if (screen === "glo") return [[num("Note Ch", glob, "noteCh", 1, 16), num("FX Ch", glob, "fxCh", 1, 16), num("Bend Up", glob, "up", 1, 24), num("Bend Dn", glob, "down", 1, 24)],
    [{label:"Reset", min:0, max:1, get:() => +confirm, text:() => confirm ? "K4?" : "gire", set:v => { confirm = !!v; if (v) say("Gire K4 para confirmar"); }},
     {label:"Salvar", min:0, max:1, get:() => 0, text:() => "gire", set:v => { if (v) { persist(); say("Ajustes salvos"); } }},
     null,
     {label:"Confirma", min:0, max:1, get:() => 0, text:() => confirm ? "gire" : "-", set:v => { if (v && confirm) { delete saved[slot]; confirm = false; persist(); load(slot); say("Som de fábrica restaurado"); } }}]];
  if (screen === "arp") return [[pick("Mode", arp, "mode", MODES, nil), num("Octave", arp, "oct", 1, 4, v => v, nil), pick("Rate", arp, "rate", RATES, nil), num("Tempo", arp, "tempo", 30, 300, v => v, nil)],
    [num("Gate", arp, "gate", 20, 100, v => v + "%", nil), num("Swing", arp, "swing", 50, 75, v => v + "%", nil), onoff("Latch", arp, "latch", () => { if (!arp.latch) pool = [...keysDown]; })]];
  if (screen === "seq") return [[num("Pattern", seq, "pattern", 0, 15, v => v + 1, () => { cursor = 0; leds(); }),
     {label:"Clear", min:0, max:1, get:() => 0, text:() => "gire", set:v => { if (v) { seq.patterns[seq.pattern] = Array.from({length:16}, () => []); cursor = 0; persist(); leds(); say("Padrão apagado"); } }},
     pick("Rate", seq, "rate", RATES, nil), num("Tempo", seq, "tempo", 30, 300, v => v, nil)],
    [num("Gate", seq, "gate", 20, 100, v => v + "%", nil), num("Swing", seq, "swing", 50, 75, v => v + "%", nil)]];
  // tela inicial: atalho para filtro e reverb; girar liga o efeito
  return [["filter","reverb"].flatMap(id => { const f = patch.fx.find(f => f.id === id); return fxParams(f).slice(1, 3).map(p => ({...p, set:v => { f.on = 1; p.set(v); }})); })];
}
const nil = () => {};
const params = () => { const p = pages(); page = clamp(page, 0, p.length - 1); return p[page]; };
function turn(i, delta) {
  const p = params()[i]; if (!p) return;
  p.set(clamp(p.get() + delta, p.min, p.max)); draw();
}

// --- tela ---
function say(text) { note = text; noteUntil = performance.now() + 1800; draw(); }
function drawAlg(g, x, y, w, h) {
  const a = ALGS[patch.alg], depth = a.carriers.map(() => 0), d = [];
  const level = i => { if (a.carriers.includes(i)) return 0; const m = a.mods.filter(m => m[0] === i); return 1 + Math.max(...m.map(m => level(m[1]))); };
  for (let i = 0; i < 6; i++) d[i] = level(i);
  const pos = [], cols = a.carriers.length;
  a.carriers.forEach((c, j) => pos[c] = x + (j + .5) * w / cols);
  for (let lv = 1; lv <= Math.max(...d); lv++) {
    for (let i = 0; i < 6; i++) if (d[i] === lv) {
      const targets = a.mods.filter(m => m[0] === i).map(m => pos[m[1]]), siblings = a.mods.filter(m => m[1] === a.mods.find(m => m[0] === i)[1]).map(m => m[0]);
      pos[i] = targets.reduce((s, v) => s + v, 0) / targets.length + (targets.length > 1 ? 0 : (siblings.indexOf(i) - (siblings.length - 1) / 2) * Math.min(24, w / cols));
    }
  }
  const Y = i => y + h - 14 - d[i] * 30;
  g.strokeStyle = "#1b2a44"; g.lineWidth = 2;
  a.mods.forEach(([m, t]) => { g.beginPath(); g.moveTo(pos[m], Y(m)); g.lineTo(pos[t], Y(t)); g.stroke(); });
  for (let i = 0; i < 6; i++) {
    g.fillStyle = a.carriers.includes(i) ? "#98283F" : "#2c3d5e"; g.fillRect(pos[i] - 10, Y(i) - 10, 20, 20);
    if (i === a.fb) { g.strokeRect(pos[i] - 13, Y(i) - 13, 26, 26); }
    g.fillStyle = "#fff"; g.textAlign = "center"; g.fillText(i + 1, pos[i], Y(i) + 4);
  }
}
function path(g, points) { g.beginPath(); points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
const IVORY = "#E5E1D9";
const accent = () => getComputedStyle(document.documentElement).getPropertyValue("--glow").trim() || "#2a7d75";
function box(g, x, y, w, h, r, fill) { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
function draw() {
  if (!ui) return;
  const c = $("fmScreen"), g = c.getContext("2d"), now = performance.now(), list = params(), hot = accent();
  const px = Math.max(240, Math.round(c.getBoundingClientRect().width * (window.devicePixelRatio || 1)));
  if (c.width !== px) c.width = c.height = px;
  g.setTransform(px / 240, 0, 0, px / 240, 0, 0);
  g.fillStyle = "#08090c"; g.fillRect(0, 0, 240, 240);
  g.textAlign = "left"; g.font = "700 12px 'Space Grotesk',sans-serif"; g.fillStyle = IVORY; g.fillText("SMKVANTH", 8, 17);
  g.textAlign = "right"; g.fillText((playing ? "▶ " : rec ? "● " : "") + "KNOBS " + (page + 1) + "/" + pages().length, 232, 17);
  g.fillStyle = hot; g.fillRect(8, 23, 224, 2);
  const titles = {home:"", fx:"EFEITOS", env:"ENVELOPE", lfo:"LFO", edit:"EDITAR " + (section === "pit" ? "PIT" : section === "glo" ? "GLO" : "OP" + (+section + 1)), glo:"AJUSTES", arp:"ARPEJADOR", seq:"SEQUENCIADOR"};
  g.textAlign = "left"; g.strokeStyle = IVORY; g.lineWidth = 2; g.font = "600 12px 'Space Grotesk',sans-serif"; g.fillStyle = IVORY;
  if (titles[screen]) g.fillText(titles[screen], 8, 42);
  if (now < algUntil) { g.fillText("ALGORITMO " + String(patch.alg + 1).padStart(2, "0"), 8, 42); g.font = "600 11px sans-serif"; drawAlg(g, 10, 48, 220, 120); }
  else if (screen === "home") {
    box(g, 6, 32, 228, 70, 8, "#171b24"); g.fillStyle = hot; g.fillRect(6, 36, 3, 62);
    g.fillStyle = IVORY; g.font = "600 27px 'Space Grotesk',sans-serif"; g.fillText(patch.name, 18, 66, 210);
    g.font = "500 12px sans-serif"; g.fillText(slot >= FM ? ABOUT[slot - FM] : category(slot) + " · fábrica M-VAVE", 18, 88, 210);
    box(g, 6, 108, 228, 34, 8, "#171b24"); g.fillStyle = IVORY; g.font = "600 12px 'Space Grotesk',sans-serif"; g.fillText("nº " + String(slot + 1).padStart(3, "0"), 16, 130);
    g.textAlign = "right"; g.fillText("algoritmo " + (patch.alg + 1), 224, 130);
    if (analyser) { const data = new Uint8Array(analyser.fftSize); analyser.getByteTimeDomainData(data); g.strokeStyle = hot; path(g, Array.from({length:225}, (_, i) => [8 + i, 158 + (data[i * 3] - 128) * .25])); }
  }
  else if (screen === "fx") patch.fx.forEach((f, i) => {
    const x = 8 + (i % 3) * 76, y = 50 + Math.floor(i / 3) * 58;
    box(g, x, y, 72, 46, 6, f.on ? hot : "#2b303b"); g.fillStyle = IVORY; g.textAlign = "center"; g.font = "600 11px sans-serif"; g.fillText(FXNAMES[f.id], x + 36, y + 27);
    if (i === fxSel && (grabbed || Math.floor(now / 350) % 2)) { g.beginPath(); g.arc(x + 36, y + 52, 3.5, 0, 7); g.fill(); }
  });
  else if (screen === "env") { const [a, d, s, r] = patch.env || [0,0,8,2], y = 160 - s * 12; path(g, [[10,160],[20 + a * 6,60],[30 + a * 6 + d * 6,y],[170,y],[175 + r * 6,160]]); if (!patch.env) g.fillText("gire um knob para ligar", 50, 55); }
  else if (screen === "lfo") { const w = patch.lfo.wave; path(g, Array.from({length:221}, (_, i) => { const f = (i / 74) % 1; const v = [1 - 4 * Math.abs(f - .5), 1 - 2 * f, 2 * f - 1, f < .5 ? 1 : -1, Math.sin(6.283 * f), Math.sin(Math.floor(i / 18) * 91)][w]; return [10 + i, 108 - v * 45]; })); g.fillText(WAVES[w], 8, 172); }
  else if (screen === "edit" && section === "glo") { g.font = "600 11px sans-serif"; drawAlg(g, 10, 48, 220, 122); }
  else if (screen === "edit") {
    const e = section === "pit" ? patch.pit : patch.ops[+section]; let x = 10; const Y = l => 165 - l * 1.1, pts = [[x, Y(e.l[3])]];
    [0,1,2].forEach(i => { x += 10 + (99 - e.r[i]) * .5; pts.push([x, Y(e.l[i])]); }); pts.push([Math.max(x, 170), Y(e.l[2])], [Math.max(x, 170) + 10 + (99 - e.r[3]) * .5, Y(e.l[3])]); path(g, pts);
  } else if (screen === "seq") steps().forEach((s, i) => { const x = 10 + (i % 8) * 28, y = 60 + Math.floor(i / 8) * 46; box(g, x, y, 24, 36, 5, i === stepNow ? IVORY : s.length ? hot : "#2b303b"); if (!playing && rec && i === cursor) g.strokeRect(x, y, 24, 36); });
  else if (screen === "arp") { g.textAlign = "center"; g.font = "600 28px 'Space Grotesk',sans-serif"; g.fillText(MODES[arp.mode], 120, 100); g.font = "500 13px sans-serif"; g.fillText(arp.on ? "ligado · " + arp.tempo + " BPM" : "desligado", 120, 128); }
  else { g.textAlign = "center"; g.fillText(page ? "K1 restaura · K2 salva" : "canais MIDI e pitch bend", 120, 108); }
  g.textAlign = "center";
  list.forEach((p, i) => {
    const x = 30 + i * 60, part = p ? (p.get() - p.min) / (p.max - p.min || 1) : 0, a0 = Math.PI * .75, span = Math.PI * 1.5;
    g.lineWidth = 4; g.strokeStyle = "#2b303b"; g.beginPath(); g.arc(x, 201, 20, a0, a0 + span); g.stroke();
    if (!p) return;
    g.strokeStyle = hot; g.beginPath(); g.arc(x, 201, 20, a0, a0 + span * part + .01); g.stroke();
    g.fillStyle = IVORY; g.font = "600 9px 'Space Grotesk',sans-serif"; g.fillText(p.text(), x, 204, 34); g.fillText(p.label, x, 233, 56);
  });
  if (now < noteUntil) { box(g, 6, 144, 228, 24, 6, hot); g.fillStyle = IVORY; g.font = "600 12px sans-serif"; g.fillText(note, 120, 160, 218); }
  [...$("fmKnobs").children].forEach((k, i) => { const em = k.querySelector("em"), t = list[i] ? list[i].label : "—"; if (em.textContent !== t) em.textContent = t; });
}

// --- painel ---
let ui = false, keyEls = {}, picking = false, external = false;
const BLACK = {54:"OP1",56:"OP2",58:"OP3",61:"OP4",63:"OP5",66:"OP6",68:"PIT",70:"GLO",73:"MONO",75:"POLY",78:""};
function lights() {
  const lit = {fx:screen === "fx", sel:grabbed, env:screen === "env", lfo:screen === "lfo", edit:screen === "edit", glo:screen === "glo", home:screen === "home", arp:arp.on, seq:seq.on, play:playing, rec};
  $("fmButtons").querySelectorAll("button").forEach(b => { b.classList.toggle("on", !!lit[b.dataset.a]); b.setAttribute("aria-pressed", !!lit[b.dataset.a]); });
  for (const [id, sign] of [["fmDown", -1], ["fmUp", 1]]) {
    const b = $(id), n = octave * sign;
    b.classList.toggle("on", n >= 3); b.classList.toggle("slow", n === 1); b.classList.toggle("fast", n === 2);
  }
}
function leds() {
  Object.entries(keyEls).forEach(([n, b]) => {
    const white = !(n in BLACK), i = white ? +b.dataset.step : -1;
    b.classList.toggle("step", seq.on && white && steps()[i].length > 0); b.classList.toggle("now", seq.on && white && i === stepNow);
    if (white) b.classList.toggle("cur", +b.dataset.slot === slot);
    b.classList.toggle("sel", screen === "edit" && ({"OP1":"0","OP2":"1","OP3":"2","OP4":"3","OP5":"4","OP6":"5","PIT":"pit","GLO":"glo","MONO":patch.mono ? section : "", "POLY":patch.mono ? "" : section}[BLACK[n]] === section));
  });
}
function paint(notes) { Object.entries(keyEls).forEach(([n, b]) => b.classList.toggle("on", notes.has(+n))); }
function go(s) { screen = screen === s ? "home" : s; page = 0; grabbed = 0; confirm = false; algUntil = 0; }
function press(a) {
  if (["fx","env","lfo","edit","glo"].includes(a)) go(a);
  else if (a === "home") { go("home"); screen = "home"; }
  else if (a === "sel") { if (screen !== "fx") say("SEL só funciona dentro de FX"); else grabbed = grabbed ? 0 : 1; }
  else if (a === "arp") {
    if (arp.on && screen !== "arp") { screen = "arp"; page = 0; }
    else if (seq.on) say("Desligue o SEQ primeiro");
    else { arp.on = arp.on ? 0 : 1; if (arp.on) { held.forEach((_, n) => off(n)); screen = "arp"; page = 0; } else { stopArp(); [...sounding].forEach(off); screen = "home"; } }
  } else if (a === "seq") {
    if (seq.on && screen !== "seq") { screen = "seq"; page = 0; }
    else if (arp.on) say("Desligue o ARP primeiro");
    else { seq.on = seq.on ? 0 : 1; if (seq.on) { screen = "seq"; page = 0; cursor = 0; } else { stopSeq(); rec = 0; [...sounding].forEach(off); screen = "home"; } }
  } else if (a === "play") {
    if (!seq.on) say("Ligue o SEQ primeiro"); else if (playing) { stopSeq(); [...sounding].forEach(off); } else { playing = 1; runSeq(); }
  } else if (a === "rec") {
    if (!seq.on) say("Ligue o SEQ primeiro"); else { rec = rec ? 0 : 1; if (rec && !playing) cursor = 0; }
  }
  lights(); leds(); draw();
}
function setOctave(v) { octave = clamp(v, -3, 3); lights(); say("Oitava " + (octave > 0 ? "+" : "") + octave); }
function knob(parent, name, hint, onStep) {
  const box = el("div", parent, "enc"); el("span", box, "", name);
  const d = el("div", box); el("em", box, "", hint); d.tabIndex = 0; d.setAttribute("role", "slider"); d.setAttribute("aria-label", name);
  let angle = -135;
  const step = (n, e) => { if (!n) return; angle += n * 9; d.style.setProperty("--a", angle + "deg"); onStep(n, e); };
  d.onpointerdown = e => {
    d.setPointerCapture(e.pointerId); let y = e.clientY;
    d.onpointermove = m => { const n = Math.trunc((y - m.clientY) / 5); if (n) { y -= n * 5; step(n, m); } };
    d.onpointerup = d.onpointercancel = () => d.onpointermove = null;
  };
  d.addEventListener("wheel", e => { e.preventDefault(); step(-Math.sign(e.deltaY || e.deltaX), e); }, {passive:false});
  d.onkeydown = e => { const n = {ArrowUp:1, ArrowRight:1, ArrowDown:-1, ArrowLeft:-1}[e.key]; if (n) { e.preventDefault(); step(n, e); } };
  d.style.setProperty("--a", angle + "deg");
}
// hooks: keyDown(n) / keyUp(n) passam pelo mesmo caminho do MIDI e da roda
function build(hooks) {
  try {
    const now = JSON.parse(localStorage.getItem("smkvanth-fm1b")), s = now || JSON.parse(localStorage.getItem("smkvanth-fm1"));
    // sons gravados antes dos timbres de fabrica: os 16 primeiros eram os VANTH, hoje em 129-144
    saved = now ? s.saved || {} : Object.fromEntries(Object.entries(s.saved || {}).map(([k, v]) => [+k < 16 ? +k + FM : +k, v])); Object.assign(glob, s.glob); if (s.patterns?.length === 16) seq.patterns = s.patterns; if (s.master >= 0) master = s.master; patch = saved[0] ? structuredClone(saved[0]) : factory(0);
  } catch (e) {}
  const left = $("fmLeft"), K = $("fmKnobs"), wake = () => hooks.wake();
  knob(left, "MASTER", "volume geral", n => { wake(); master = clamp(master + n * 3, 0, 100); if (out) out.gain.value = master / 100; say("Volume " + master + "%"); persist(); });
  let acc = 0; const slow = n => { acc += n; const s = Math.trunc(acc / 3); acc -= s * 3; return s; };   // giro mais lento para listas
  knob(left, "SELECT", "página / efeito", n => { const s = slow(n); if (!s) return; if (screen === "fx") {
      const to = clamp(fxSel + s, 0, 5);
      if (grabbed && to !== fxSel) { [patch.fx[fxSel], patch.fx[to]] = [patch.fx[to], patch.fx[fxSel]]; rebuild(); }
      fxSel = to;
    } else page = clamp(page + s, 0, pages().length - 1); draw(); });
  knob(left, "PRESETS", "timbre", n => { const s = slow(n); if (!s) return; wake(); load(slot + s); screen = "home"; lights(); leds(); draw(); });
  knob(left, "ALGORITHM", "algoritmo", (n, e) => { const s = slow(n); if (!s) return; wake();
    if (e.shiftKey) { patch.transpose = clamp(patch.transpose + s, 12, 36); say("Transpose " + (patch.transpose - 24)); }
    else { patch.alg = clamp(patch.alg + s, 0, 31); algUntil = performance.now() + 2500; }
    apply(); draw(); });
  for (let i = 0; i < 4; i++) knob(K, "KNOB " + (i + 1), "", n => { wake(); algUntil = 0; const p = params()[i]; turn(i, p && p.max - p.min <= 14 ? slow(n) : n); });
  $("fmDown").onclick = e => setOctave(e.shiftKey ? 0 : octave - 1); $("fmUp").onclick = e => setOctave(e.shiftKey ? 0 : octave + 1);
  [["FX","fx","efeitos"],["SEL","sel","move efeito"],["ENV","env","envelope"],["LFO","lfo","modulação"],["EDIT","edit","operadores"],["GLO","glo","ajustes gerais"],["HOME","home","tela inicial"],["SAVE","save","segure: salva"],["ARP","arp","arpejador"],["SEQ","seq","16 passos"],["PLAY","play","toca / para"],["REC","rec","grava passos"]].forEach(([label, a, hint]) => {
    const b = el("button", $("fmButtons"), "", label); el("small", b, "", hint); b.dataset.a = a;
    if (a === "save" || a === "home") {
      // SAVE: segurar para gravar. HOME: toque volta; segurar e o Bluetooth no aparelho
      let t = 0, held_ = false;
      const start = () => { held_ = false; b.classList.add("on"); t = setTimeout(() => { held_ = true; if (a === "save") { saved[slot] = structuredClone(patch); persist(); say("Som " + (slot + 1) + " salvo"); } else say("Bluetooth: só no aparelho"); }, 700); };
      const end = cancel => { if (!t) return; clearTimeout(t); t = 0; b.classList.remove("on"); if (!held_ && !cancel) { if (a === "home") press("home"); else say("Segure SAVE para gravar"); } lights(); };
      b.onpointerdown = start; b.onpointerup = () => end(false); b.onpointerleave = b.onpointercancel = () => end(true);
      b.onkeydown = e => { if (!e.repeat && (e.key === "Enter" || e.key === " ")) start(); }; b.onkeyup = () => end(false);
    } else b.onclick = () => { wake(); press(a); };
  });
  const keys = $("fmKeys"), notes = Array.from({length:27}, (_, i) => 53 + i), w = 100 / 16; let n = 0;
  for (const k of notes) {
    const black = k in BLACK, b = el("button", keys, black ? "b" : "w"); keyEls[k] = b; el("i", b);
    if (black) el("span", b, "", BLACK[k]); else { b.dataset.step = n; b.dataset.slot = n; el("span", b, "name", names[n]); el("span", b, "", n + 1); }
    b.setAttribute("aria-label", BLACK[k] || "nota " + k);
    b.style.width = w * .82 + "%"; b.style.left = (black ? n * w - w * .41 : n++ * w + w * .09) + "%";
    let playingKey = false;
    const start = () => {
      wake(); const label = BLACK[k];
      if (picking && !black) { if (+b.dataset.slot >= TOTAL) return; load(+b.dataset.slot); screen = "home"; lights(); leds(); draw(); }
      if (screen === "edit" && label) {
        if (label === "MONO" || label === "POLY") { patch.mono = label === "MONO" ? 1 : 0; apply(); say(label === "MONO" ? "Modo mono" : "Modo poly, 12 vozes"); }
        else section = {OP1:"0",OP2:"1",OP3:"2",OP4:"3",OP5:"4",OP6:"5",PIT:"pit",GLO:"glo"}[label];
        page = 0; leds(); draw(); return;
      }
      playingKey = true; hooks.keyDown(k); leds();
    };
    const end = () => { if (playingKey) { playingKey = false; hooks.keyUp(k); } };
    b.onpointerdown = e => { b.releasePointerCapture(e.pointerId); start(); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = end;
    b.onkeydown = e => { if (!e.repeat && (e.key === "Enter" || e.key === " ")) start(); }; b.onkeyup = end;
  }
  [...$("fmPick").children].forEach(b => b.onclick = () => { picking = b.dataset.pick === "1"; [...$("fmPick").children].forEach(x => x.classList.toggle("on", x === b)); });
  ui = true; keyNames(); lights(); leds(); draw();
  setInterval(() => { if (!$("fm1").hidden) draw(); }, 70);
}

// usados pelos pads "Synth FM" do SMK
function useExternal(index, edit) {
  const p = factory(index); Object.assign(p, edit); external = true; rebuild([]); send({t:"patch", patch:p});
}
function restore() { if (external) { external = false; send({t:"panic"}); rebuild(); apply(); } }
function route(dest) { if (ctx) { analyser.disconnect(); analyser.connect(dest || ctx.destination); } }

return {build, init, down, up, pedal, panic, paint, useExternal, restore, route,
  note:(n, v, isOn) => send(isOn ? {t:"on", note:n, vel:v} : {t:"off", note:n}),
  voiceName:i => names[i] || "INIT " + (i + 1), voiceAlg:i => factory(i).alg, voiceFb:i => factory(i).fb, count:TOTAL, category,
  select:i => { load(i); screen = "home"; if (ui) { lights(); leds(); draw(); } },
  bend:v => send({t:"bend", v:v * (v > 0 ? glob.up : glob.down)}),
  setMod:v => { patch.lfo.pmd = Math.round(v * 99); apply(); },
  cc:(i, v) => { if (i === 4) { master = Math.round(v * 100); if (out) out.gain.value = v; return; } const p = params()[i]; if (p) { p.set(Math.round(p.min + (p.max - p.min) * v)); draw(); } },
  get octave() { return octave; }, get noteChannel() { return glob.noteCh - 1; }};
})();
