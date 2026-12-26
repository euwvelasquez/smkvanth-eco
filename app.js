// © 2026 William Velásquez / VANTH. SMKVANTH: Ataque e Eco.
const $ = id => document.getElementById(id);
const make = (tag, parent, cls = "") => { const e = document.createElement(tag); e.className = cls; parent.append(e); return e; };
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
const LEDS = ["#98283F","#d9483b","#e08a2c","#d9b62c","#3f8f5f","#2a8f9a","#3f62ad","#7a4fb5","#8b8f9a"];
const newPad = (i, sound, eco) => ({sound, eco, mix:ECHOES[eco].mix, time:ECHOES[eco].time, attack:[90,160,120,200,110,120,150,80][i % 8], release:.5, cut:11000, led:LEDS[0]});
const factory = i => i < 8 ? newPad(i, "d:" + i, i < 5 ? i : [5,6,7][i - 5]) : newPad(i, null, 1);
const pads = Array.from({length:16}, (_, i) => factory(i));
const global = {width:.3, room:1.8, sens:.8, shift:0, master:.8, vol1:.85, vol2:.75, rev1:.15, rev2:.35};
const MODELS = {
  pro:{name:"SMK-37 PRO", badge:"SMK-37", low:53, keys:37, glow:"#98283F"},
  elite:{name:"SMK-37 Elite", badge:"ELITE", low:53, keys:37, glow:"#b0601f", dark:true},
  smk25:{name:"SMK-25 II", badge:"SMK-25", low:48, keys:25, glow:"#3f62ad"},
  fm1:{name:"FM-1", badge:"FM-1", low:53, keys:27, glow:"#2a7d75", dark:true}
};
const fonts = [], sizes = new Map();          // SoundFonts abertos
let ctx, out, bus, conv, roomNow = 0, sel = 0, bank = 0, octave = 0, model = MODELS.pro, bend = 0, pedal = false, access;
let chords = [], chordTimer = 0, loop = [], loopLength = 0, recStart = 0, loopTimers = [], ticker = 0, step = 0;
const mode = {arp:false, repeat:false, scale:false, chord:false, fx:true, play:false, rec:false};
const held = new Map(), voices = new Map(), sustained = new Set(), rings = [], ccMap = {}, demos = new Map(), tapped = new Set();

function store() {
  try { localStorage.setItem("smkvanth-pads", JSON.stringify({pads:pads.map(p => ({...p, sound:p.sound?.startsWith("f:") ? null : p.sound})), global})); } catch (e) {}
}

// --- som ---
function audio() {
  if (!ctx) {
    ctx = new AudioContext();
    const comp = ctx.createDynamicsCompressor(); out = ctx.createGain(); comp.connect(out).connect(ctx.destination);
    conv = ctx.createConvolver(); conv.connect(comp);
    bus = [["vol1","rev1"],["vol2","rev2"]].map(([v, r]) => {
      const dry = ctx.createGain(), send = ctx.createGain(); dry.connect(comp); dry.connect(send).connect(conv);
      return {dry, send, v, r};
    });
    levels();
  }
  ctx.resume();
}
function levels() {
  if (!ctx) return;
  out.gain.value = global.master;
  bus.forEach(b => { b.dry.gain.value = global[b.v]; b.send.gain.value = mode.fx ? global[b.r] : 0; });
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
function sample(p, key, vel) {
  if (!p.sound) return null;
  const [kind, a, b] = p.sound.split(":");
  try { return kind === "d" ? demo(+a, key) : fonts[a].find(+b, key, vel); } catch (e) { return null; }
}
function soundName(p) {
  if (!p.sound) return "vazio";
  const [kind, a, b] = p.sound.split(":");
  return kind === "d" ? ATTACKS[a].name : fonts[a].names[b];
}
function noteOn(key, vel = 100) {
  audio(); release(key, true);
  const p = pads[sel], e = ECHOES[p.eco], s = sample(p, key, vel);
  if (!s) { $("msg").textContent = p.sound ? "Este som não tem essa nota. Escolha outro." : "Este pad está vazio. Escolha um ataque abaixo."; return; }
  if (voices.size >= 24) release(voices.keys().next().value, true);
  const t = ctx.currentTime, a = p.attack / 1000, fade = .25, freq = 440 * 2 ** ((key - 69) / 12);
  const level = .5 * (1 - global.sens + global.sens * vel / 127), pan = clamp((key - 64) / 20 * global.width, -1, 1);
  const chain = b => {
    const lp = ctx.createBiquadFilter(), g = ctx.createGain(), pn = ctx.createStereoPanner();
    lp.type = "lowpass"; lp.frequency.value = p.cut; g.gain.value = level; pn.pan.value = pan; lp.connect(g).connect(pn).connect(bus[b].dry);
    return {lp, g};
  };
  const A = chain(0), src = ctx.createBufferSource(), buf = ctx.createBuffer(1, s.data.length, clamp(s.rate, 8000, 96000));
  buf.copyToChannel(s.data, 0); src.buffer = buf;
  src.playbackRate.value = s.rate / buf.sampleRate * 2 ** (((key - s.root) * 100 + s.cents) / 1200);
  const real = ctx.createGain(); src.connect(real).connect(A.lp);
  const tuned = [src], chains = [A];
  if (p.mix > 0) {
    real.gain.setValueAtTime(1, t + a); real.gain.linearRampToValueAtTime(1 - p.mix, t + a + fade);
    const B = chain(1), car = ctx.createOscillator(), mod = ctx.createOscillator(), depth = ctx.createGain(), echo = ctx.createGain();
    car.frequency.value = freq; mod.frequency.value = freq * e.ratio; depth.gain.value = e.index * mod.frequency.value;
    depth.gain.setTargetAtTime(depth.gain.value * .3, t + a, p.time / 2); mod.connect(depth).connect(car.frequency);
    echo.gain.setValueAtTime(0, t); echo.gain.setValueAtTime(0, t + a * .5); echo.gain.linearRampToValueAtTime(p.mix * .45, t + a + fade);
    echo.gain.setTargetAtTime(0, t + a + fade, p.time); car.connect(echo).connect(B.lp);
    tuned.push(car, mod); chains.push(B);
  }
  tuned.forEach(x => { x.detune.value = bend; x.start(t); });
  voices.set(key, {tuned, stop(fast) {
    const n = ctx.currentTime, r = fast ? .06 : p.release;
    chains.forEach(c => c.g.gain.setTargetAtTime(0, n, r / 4)); tuned.forEach(x => x.stop(n + r * 2));
  }});
  if (!still.matches) { rings.push({born:performance.now(), life:p.time * 700 + 500, key, vel}); if (rings.length > 40) rings.shift(); animate(); }
}
function release(key, fast) {
  const v = voices.get(key); if (!v) return;
  v.stop(fast); voices.delete(key); sustained.delete(key);
}

// --- entrada: tela, MIDI, roda dos graus e gravacao passam por aqui ---
const heldNotes = () => [...new Set([...held.values()].flatMap(h => h.notes))].sort((a, b) => a - b);
function inScale(n) {
  const pcs = chords.map(c => c.pc);
  while (!pcs.includes(n % 12)) n--;
  return n;
}
function expand(key) {
  let n = key + 12 * octave + global.shift;
  if (mode.scale || mode.chord) n = inScale(n);
  if (!mode.chord) return [n];
  const c = chords.find(c => c.pc === n % 12);
  return c.intervals.map(x => n + x);
}
function press(id, vel = 100, notes) {
  lift(id);
  notes ||= expand(id);
  held.set(id, {notes, vel});
  if (mode.arp || mode.repeat) tick(true); else notes.forEach(n => noteOn(n, vel));
  if (mode.rec) loop.push({t:performance.now() - recStart, on:true, id, vel, notes});
  changed();
}
function lift(id) {
  const h = held.get(id); if (!h) return;
  held.delete(id);
  const still_ = new Set(heldNotes());
  h.notes.filter(n => !still_.has(n)).forEach(n => { if (pedal) sustained.add(n); else release(n); });
  if (mode.rec) loop.push({t:performance.now() - recStart, on:false, id});
  if (!held.size) { clearInterval(ticker); ticker = 0; }
  changed();
}
function tick(first) {
  if (first && ticker) return;
  const run = () => {
    const pool = heldNotes(); if (!pool.length) return;
    [...voices.keys()].forEach(n => release(n));
    if (mode.arp) noteOn(pool[step++ % pool.length], 95); else pool.forEach(n => noteOn(n, 95));
  };
  clearInterval(ticker); step = 0; ticker = setInterval(run, 220); setTimeout(run, 30);
}
function changed() {
  paint(); clearTimeout(chordTimer);
  if (held.size) chordTimer = setTimeout(showChord, 45);
  else { $("chord").classList.add("past"); }
}
function paint() {
  const on = new Set([...heldNotes(), ...sustained].map(n => n - 12 * octave - global.shift));
  [...$("keys").children].forEach(b => b.classList.toggle("on", on.has(+b.dataset.k)));
}
function setPedal(v) { pedal = v; if (!v) { const keep = new Set(heldNotes()); [...sustained].filter(n => !keep.has(n)).forEach(n => release(n)); paint(); } }
function stopLoop() { loopTimers.forEach(clearTimeout); loopTimers = []; [...held.keys()].filter(k => String(k).startsWith("L")).forEach(lift); }
function playLoop() {
  stopLoop(); if (!mode.play || !loop.length) return;
  loopTimers = loop.map(e => setTimeout(() => e.on ? press("L" + e.id, e.vel, e.notes) : lift("L" + e.id), e.t));
  loopTimers.push(setTimeout(playLoop, loopLength));
}
function allOff() {
  pedal = false; mode.play = mode.rec = false; loopTimers.forEach(clearTimeout); loopTimers = []; clearInterval(ticker); ticker = 0;
  held.clear(); tapped.clear(); [...voices.keys()].forEach(k => release(k, true)); $("chord").classList.add("past"); paint(); buttonState();
}

// --- eclipse: o sol e o ataque real; a sombra avanca com a Metamorfose ---
const canvas = $("eclipse"), g = canvas.getContext("2d"), still = matchMedia("(prefers-reduced-motion: reduce)");
let frame = 0;
function draw(now) {
  frame = 0;
  const size = canvas.clientWidth, dpr = devicePixelRatio || 1;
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
// tocar um grau: as notas ficam entre a regiao central do teclado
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

// --- painel ---
const hz = v => v >= 1000 ? (v / 1000).toFixed(1) + " kHz" : Math.round(v) + " Hz";
const pct = v => Math.round(v * 100) + "%";
const KNOBS = [
  {name:"Cutoff",   o:() => pads[sel], k:"cut",     min:300, max:14000, log:true, fmt:hz},
  {name:"Ataque",   o:() => pads[sel], k:"attack",  min:30,  max:600,  fmt:v => Math.round(v) + " ms"},
  {name:"Release",  o:() => pads[sel], k:"release", min:.08, max:3,    fmt:v => v.toFixed(2) + " s"},
  {name:"Abertura", o:() => global,    k:"width",   min:0,   max:1,    fmt:pct},
  {name:"Sala",     o:() => global,    k:"room",    min:.3,  max:5,    fmt:v => v.toFixed(1) + " s"},
  {name:"Velocity", o:() => global,    k:"sens",    min:0,   max:1,    fmt:pct},
  {name:"Tom",      o:() => global,    k:"shift",   min:-12, max:12,   int:true, fmt:v => (v > 0 ? "+" : "") + v + " st"},
  {name:"Master",   o:() => global,    k:"master",  min:0,   max:1,    fmt:pct}
];
const FADERS = [["vol1","Vol. ataque"],["vol2","Vol. eco"],["rev1","Rev. ataque"],["rev2","Rev. eco"]];
const param = text => { $("sParam").textContent = text; };
const pos = k => { const v = k.o()[k.k]; return k.log ? Math.log(v / k.min) / Math.log(k.max / k.min) : (v - k.min) / (k.max - k.min); };
function turn(i, x, quiet) {
  const k = KNOBS[i]; x = clamp(x, 0, 1);
  let v = k.log ? k.min * (k.max / k.min) ** x : k.min + (k.max - k.min) * x;
  if (k.int) v = Math.round(v);
  k.o()[k.k] = v;
  const d = $("knobs").children[i].firstChild;
  d.style.setProperty("--a", -135 + 270 * pos(k) + "deg"); d.setAttribute("aria-valuetext", k.fmt(v));
  if (!quiet) { param(k.name + " " + k.fmt(v)); levels(); store(); paint(); }
}
function drag(el, get, set, done) {
  el.onpointerdown = e => {
    el.setPointerCapture(e.pointerId); const y = e.clientY, from = get();
    el.onpointermove = m => set(from + (y - m.clientY) / 120);
    el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; done?.(); };
  };
  el.onkeydown = e => {
    const d = {ArrowUp:.05, ArrowRight:.05, ArrowDown:-.05, ArrowLeft:-.05}[e.key];
    if (d) { e.preventDefault(); set(get() + d); }
  };
  el.onkeyup = () => done?.();
}
KNOBS.forEach((k, i) => {
  const box = make("div", $("knobs"), "knob"), d = make("div", box); make("span", box).textContent = k.name;
  d.tabIndex = 0; d.setAttribute("role", "slider"); d.setAttribute("aria-label", k.name);
  drag(d, () => pos(k), x => turn(i, x));
  d.addEventListener("wheel", e => { e.preventDefault(); turn(i, pos(k) - Math.sign(e.deltaY) * .04); }, {passive:false});
});
FADERS.forEach(([key, name]) => {
  const l = make("label", $("faders")), input = make("input", l); make("span", l).textContent = name;
  Object.assign(input, {type:"range", min:0, max:1, step:.01, id:key}); input.setAttribute("aria-orientation", "vertical");
  input.oninput = () => { global[key] = +input.value; param(name + " " + pct(global[key])); levels(); store(); };
});

// rodas
let pitchPos = 0;
function setPitch(v) {
  pitchPos = clamp(v, -1, 1); bend = pitchPos * 200;
  voices.forEach(x => x.tuned.forEach(o => o.detune.value = bend));
  $("pitch").firstChild.style.top = 56 - pitchPos * 50 + "px"; $("pitch").setAttribute("aria-valuenow", Math.round(pitchPos * 100));
}
function setMix(v) {
  pads[sel].mix = clamp(v, 0, 1); $("mix").value = pads[sel].mix;
  $("mod").firstChild.style.top = 106 - pads[sel].mix * 100 + "px"; $("mod").setAttribute("aria-valuenow", Math.round(pads[sel].mix * 100));
  animate();
}
drag($("pitch"), () => pitchPos, setPitch, () => setPitch(0));
drag($("mod"), () => pads[sel].mix, v => { setMix(v); param("Metamorfose " + pct(pads[sel].mix)); store(); });

// pads
function memory() {
  let total = 0; const seen = new Set();
  pads.forEach(p => { if (p.sound?.startsWith("f:") && !seen.has(p.sound)) { seen.add(p.sound); total += sizes.get(p.sound) || 0; } });
  const kb = Math.round(total / 1024);
  $("memBar").style.width = Math.min(100, kb / 10.24) + "%";
  $("memText").textContent = `Amostras SF2 nos pads: ${kb} KB. O chip do teclado tem cerca de 1 MB no total; o espaço livre para sons só será conhecido com o firmware.`;
}
function renderPads() {
  $("pads").replaceChildren(); $("ecos").replaceChildren();
  for (let i = bank * 8; i < bank * 8 + 8; i++) {
    const p = pads[i], box = make("div", $("pads"), "pad"), b = make("button", box);
    make("small", b).textContent = i + 1; b.append(soundName(p)); b.title = soundName(p);
    b.style.setProperty("--led", p.sound ? p.led : "var(--line)");
    b.classList.toggle("on", i === sel); b.setAttribute("aria-pressed", i === sel);
    b.onclick = () => { audio(); setPad(i); };
    b.ondragover = e => { e.preventDefault(); b.classList.add("over"); };
    b.ondragleave = () => b.classList.remove("over");
    b.ondrop = e => { e.preventDefault(); setPad(i); openFont(e.dataTransfer.files[0]); };
    if (p.sound) { const x = make("button", box, "x"); x.textContent = "×"; x.setAttribute("aria-label", "Esvaziar pad " + (i + 1)); x.onclick = () => { p.sound = null; store(); setPad(i); }; }
  }
  ECHOES.forEach((e, i) => {
    const b = make("button", make("div", $("ecos"), "pad"));
    make("small", b).textContent = "eco " + (i + 1); b.append(e.name); b.title = e.name + ": " + e.text;
    b.style.setProperty("--led", pads[sel].led);
    b.classList.toggle("on", pads[sel].eco === i); b.setAttribute("aria-pressed", pads[sel].eco === i);
    b.onclick = () => { audio(); Object.assign(pads[sel], {eco:i, mix:e.mix, time:e.time}); store(); setPad(sel); };
  });
  memory();
}
function setPad(i) {
  sel = i; bank = i >> 3; const p = pads[i];
  $("sName").textContent = soundName(p); $("sInfo").textContent = `pad ${i + 1} · ataque`;
  $("sEco").textContent = `eco: ${ECHOES[p.eco].name} (${ECHOES[p.eco].text})`;
  $("eco").value = p.time; setMix(p.mix); $("preset").value = p.sound || ""; $("padNum").textContent = i + 1;
  KNOBS.forEach((_, k) => turn(k, pos(KNOBS[k]), true));
  [...$("colors").querySelectorAll("button")].forEach(b => b.classList.toggle("on", b.dataset.c === p.led));
  [...$("banks").children].forEach(b => { b.classList.toggle("on", +b.dataset.bank === bank); b.setAttribute("aria-pressed", +b.dataset.bank === bank); });
  renderPads(); animate();
}
function presetList() {
  const list = $("preset"); list.replaceChildren(new Option("Vazio", ""), ...ATTACKS.map((a, i) => new Option("Demonstração: " + a.name, "d:" + i)));
  fonts.forEach((f, n) => { const g = make("optgroup", list); g.label = f.file; f.names.forEach((name, i) => g.append(new Option(name, `f:${n}:${i}`))); });
  list.value = pads[sel].sound || "";
}
function assign(sound) {
  if (sound.startsWith("f:")) { const [, n, i] = sound.split(":"); try { sizes.set(sound, fonts[n].size(+i)); } catch (e) {} }
  pads[sel].sound = sound || null; store(); setPad(sel);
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

// botoes
const BUTTONS = [
  ["ARP","arp","Arpejo das notas seguras"],["NOTE REPEAT","repeat","Repete as notas seguras"],["SCALE","scale","Mantém as notas no tom"],["CHORD","chord","Uma tecla toca o acorde do grau"],
  ["GLOBE",null],["BT",null],["PATCH","patch","Restaurar este pad"],["PARA",null],
  ["FX","fx","Liga e desliga a sala"],["SEQ","clear","Apagar a gravação"],["SEQ PLAY","play","Tocar em ciclo"],["SEQ REC","rec","Gravar"]
];
function buttonState() {
  [...$("buttons").children].forEach(b => { if (b.dataset.a in mode) { b.classList.toggle("on", mode[b.dataset.a]); b.setAttribute("aria-pressed", mode[b.dataset.a]); } });
}
function button(a) {
  audio();
  if (a === "patch") { pads[sel] = factory(sel); store(); setPad(sel); return param("Pad restaurado"); }
  if (a === "clear") { mode.play = mode.rec = false; stopLoop(); loop = []; buttonState(); return param("Gravação apagada"); }
  if (a === "rec") {
    mode.rec = !mode.rec;
    if (mode.rec) { mode.play = false; stopLoop(); loop = []; recStart = performance.now(); param("Gravando"); }
    else {
      loopLength = Math.max(200, performance.now() - recStart);
      loop.filter(e => e.on && !loop.some(o => !o.on && o.id === e.id && o.t >= e.t)).forEach(e => loop.push({t:loopLength - 5, on:false, id:e.id}));
      param(loop.length ? "Gravado. Aperte SEQ PLAY" : "Nada foi tocado");
    }
  } else if (a === "play") {
    if (mode.rec) button("rec");
    if (!loop.length) return param("Grave algo primeiro");
    mode.play = !mode.play; if (mode.play) playLoop(); else stopLoop();
  } else {
    [...held.keys()].forEach(lift); tapped.clear(); [...voices.keys()].forEach(n => release(n));
    mode[a] = !mode[a];
    if (a === "arp" && mode.arp) mode.repeat = false;
    if (a === "repeat" && mode.repeat) mode.arp = false;
    levels(); param(BUTTONS.find(b => b[1] === a)[0] + (mode[a] ? " ligado" : " desligado"));
  }
  buttonState();
}
BUTTONS.forEach(([label, a, tip]) => {
  const b = make("button", $("buttons")); b.textContent = label; b.title = tip || "Só no teclado físico";
  if (a) { b.dataset.a = a; b.onclick = () => button(a); } else b.disabled = true;
});
buttonState();

// teclas
function setModel(id) {
  allOff(); model = MODELS[id]; $("model").value = id; $("badge").textContent = model.badge;
  document.documentElement.style.setProperty("--glow", model.glow); $("device").classList.toggle("dark", !!model.dark);
  $("keys").replaceChildren();
  const notes = Array.from({length:model.keys}, (_, i) => model.low + i), black = k => [1,3,6,8,10].includes(k % 12);
  const w = 100 / notes.filter(k => !black(k)).length; let n = 0;
  for (const k of notes) {
    const b = make("button", $("keys"), black(k) ? "b" : "w");
    b.dataset.k = k; b.setAttribute("aria-label", "nota " + k);
    b.style.width = (black(k) ? w * .66 : w) + "%"; b.style.left = (black(k) ? n * w - w * .33 : n++ * w) + "%";
    b.onpointerdown = e => { b.releasePointerCapture(e.pointerId); press(k); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = () => lift(k);
    b.onkeydown = e => { if (!e.repeat && (e.key === "Enter" || e.key === " ")) press(k); }; b.onkeyup = () => lift(k);
  }
  animate();
}

// --- MIDI: apenas escuta; nada e enviado ao teclado ---
function detect(name) {
  if (/fm[- _]?1(?!\d)/i.test(name)) return "fm1";
  if (/elite/i.test(name)) return "elite";
  if (/smk[- _]?37/i.test(name)) return "pro";
  if (/smk[- _]?25/i.test(name)) return "smk25";
  return null;
}
function message(e) {
  const [status, n, v] = e.data, type = status & 240;
  if ((status & 15) === 9) { if (type === 144 && v) setPad(bank * 8 + n % 8); return; }  // pads no canal 10 (suposicao)
  if (type === 144 && v) press(n, v);
  else if (type === 128 || type === 144) lift(n);
  else if (type === 224) setPitch(((v << 7 | n) - 8192) / 8192);
  else if (type === 176) {
    if (n === 64) setPedal(v >= 64);
    else if (n === 120 || n === 123) allOff();
    else if (n === 1) { setMix(v / 127); store(); }
    else {
      // na ordem em que forem mexidos: 8 knobs e depois 4 faders
      if (ccMap[n] === undefined) ccMap[n] = Object.keys(ccMap).length;
      const i = ccMap[n];
      if (i < 8) turn(i, v / 127);
      else if (i < 12) { const el = $(FADERS[i - 8][0]); el.value = v / 127; el.oninput(); }
    }
  }
}
function refresh() {
  allOff();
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
$("eco").oninput = () => { pads[sel].time = +$("eco").value; param("Eco " + pads[sel].time.toFixed(1) + " s"); store(); animate(); };
$("preset").onchange = () => assign($("preset").value);
$("file").onchange = e => { openFont(e.target.files[0]); e.target.value = ""; };
document.querySelector(".file").onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("file").click(); } };
for (const id in MODELS) $("model").append(new Option(MODELS[id].name, id));
$("model").onchange = () => setModel($("model").value);
[...$("banks").children].forEach(b => b.onclick = () => setPad(+b.dataset.bank * 8 + sel % 8));
$("kbank").onclick = $("fbank").onclick = () => setPad((sel + 8) % 16);
$("prev").onclick = () => setPad((sel + 15) % 16);
$("next").onclick = () => setPad((sel + 1) % 16);
function setOctave(d) { [...held.keys()].forEach(lift); octave = clamp(octave + d, -3, 3); param("Oitava " + (octave > 0 ? "+" : "") + octave); paint(); }
$("octDown").onclick = () => setOctave(-1); $("octUp").onclick = () => setOctave(1);
LEDS.forEach((c, i) => {
  const b = make("button", $("colors")); b.style.setProperty("--c", c); b.dataset.c = c; b.setAttribute("aria-label", "cor " + (i + 1));
  b.onclick = () => { pads[sel].led = c; store(); setPad(sel); };
});
for (const id in MODES) $("mode").append(new Option(MODES[id].name, id));
let saved = ["C","maior",false];
try { const s = JSON.parse(localStorage.getItem("smkvanth-campo")); if (MODES[s[1]] && MODES[s[1]].tonics.includes(s[0])) saved = s; } catch (e) {}
$("mode").value = saved[1]; setTonics(saved[0]); $("sevenths").checked = !!saved[2];
$("mode").onchange = () => { setTonics($("tonic").value); buildField(); };
$("tonic").onchange = $("sevenths").onchange = buildField;
buildField();
try {
  const s = JSON.parse(localStorage.getItem("smkvanth-pads"));
  for (const k in global) if (Number.isFinite(s.global[k])) global[k] = s.global[k];
  s.pads.forEach((p, i) => { if (pads[i] && ECHOES[p.eco] && (p.sound === null || ATTACKS[p.sound?.split(":")[1]])) Object.assign(pads[i], p); });
} catch (e) {}
FADERS.forEach(([k]) => $(k).value = global[k]);
addEventListener("blur", () => { [...held.keys()].filter(k => !String(k).startsWith("L")).forEach(lift); tapped.clear(); setPedal(false); setPitch(0); });
addEventListener("resize", animate);
addEventListener("dragover", e => e.preventDefault()); addEventListener("drop", e => e.preventDefault());
presetList(); setModel("pro"); setPad(0); setPitch(0);
