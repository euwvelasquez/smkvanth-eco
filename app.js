// © 2026 William Velásquez / VANTH. SMKVANTH: Ataque e Eco.
const $ = id => document.getElementById(id);
const SCENES = [
  {l:"V", name:"Vision",     text:"Visão: sinos claros que abrem o horizonte.", mix:.85, eco:2.4, attack:90,  ratio:3.5, index:2.6, cut:11000},
  {l:"A", name:"Awareness",  text:"Consciência: um piano elétrico íntimo e presente.", mix:.6, eco:1.4, attack:160, ratio:1, index:1.3, cut:5200},
  {l:"N", name:"Nature",     text:"Natureza: madeira e corda, de eco curto.", mix:.45, eco:.6, attack:120, ratio:2, index:1.8, cut:4200},
  {l:"T", name:"Temperance", text:"Temperança: um pad calmo, sem excesso.", mix:1, eco:4.2, attack:60, ratio:1, index:.35, cut:2600},
  {l:"H", name:"Honor",      text:"Honra: peso e sustentação, como metais graves.", mix:.9, eco:3.4, attack:110, ratio:.5, index:3.2, cut:3200}
].map(s => ({...s, preset:-1}));
const MODELS = {
  pro:{name:"SMK-37 PRO", low:53, keys:37, glow:"#98283F"},
  elite:{name:"SMK-37 Elite", low:53, keys:37, glow:"#b0601f"},
  smk25:{name:"SMK-25 II", low:48, keys:25, glow:"#3f62ad"},
  fm1:{name:"FM-1", low:53, keys:27, glow:"#2a7d75"}
};
let ctx, master, sf2 = null, sel = 0, model = MODELS.pro, bend = 0, pedal = false, access;
let chords = [], chordTimer = 0;
const down = new Set(), tapped = new Map();
const voices = new Map(), sustained = new Set(), demos = new Map(), rings = [], ccMap = {};
const make = (tag, parent, cls = "") => { const e = document.createElement(tag); e.className = cls; parent.append(e); return e; };

// --- som ---
function audio() {
  if (!ctx) { ctx = new AudioContext(); master = ctx.createDynamicsCompressor(); master.connect(ctx.destination); }
  ctx.resume();
}
// ataque de demonstracao, calculado na hora (nenhuma gravacao de terceiros)
function demo(key) {
  if (!demos.has(key)) {
    const rate = 22050, data = new Float32Array(rate * .8), f = 440 * 2 ** ((key - 69) / 12);
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      let s = (Math.random() * 2 - 1) * .12 * Math.exp(-t * 90);
      for (let h = 1; h <= 5 && f * h < rate / 2; h++) s += Math.sin(2 * Math.PI * f * h * t) * Math.exp(-t * (4 + 3 * h)) / (h * 1.6);
      data[i] = s * Math.min(1, i / 40) * Math.min(1, (data.length - i) / 400);
    }
    demos.set(key, {data, rate, root:key, cents:0});
  }
  return demos.get(key);
}
function noteOn(key, vel = 100) {
  audio(); release(key, true); down.add(key); clearTimeout(chordTimer); chordTimer = setTimeout(showChord, 45);
  const p = SCENES[sel];
  let s; try { s = p.preset >= 0 && sf2 ? sf2.find(p.preset, key, vel) : demo(key); } catch (e) { s = null; }
  if (!s) { $("msg").textContent = "Este som não tem essa nota. Escolha outro."; return; }
  if (voices.size >= 24) release(voices.keys().next().value, true);
  const t = ctx.currentTime, a = p.attack / 1000, fade = .25, freq = 440 * 2 ** ((key - 69) / 12);
  const out = ctx.createGain(), lp = ctx.createBiquadFilter();
  out.gain.value = .1 + .35 * vel / 127; lp.type = "lowpass"; lp.frequency.value = p.cut; lp.connect(out).connect(master);
  const src = ctx.createBufferSource(), buf = ctx.createBuffer(1, s.data.length, Math.min(96000, Math.max(8000, s.rate)));
  buf.copyToChannel(s.data, 0); src.buffer = buf;
  src.playbackRate.value = s.rate / buf.sampleRate * 2 ** (((key - s.root) * 100 + s.cents) / 1200);
  const real = ctx.createGain();
  real.gain.setValueAtTime(1, t + a); real.gain.linearRampToValueAtTime(1 - p.mix, t + a + fade); src.connect(real).connect(lp);
  const car = ctx.createOscillator(), mod = ctx.createOscillator(), depth = ctx.createGain(), echo = ctx.createGain();
  car.frequency.value = freq; mod.frequency.value = freq * p.ratio; depth.gain.value = p.index * mod.frequency.value;
  depth.gain.setTargetAtTime(depth.gain.value * .3, t + a, p.eco / 2); mod.connect(depth).connect(car.frequency);
  echo.gain.setValueAtTime(0, t); echo.gain.setValueAtTime(0, t + a * .5); echo.gain.linearRampToValueAtTime(p.mix * .45, t + a + fade);
  echo.gain.setTargetAtTime(0, t + a + fade, p.eco); car.connect(echo).connect(lp);
  const tuned = [src, car, mod];
  tuned.forEach(x => { x.detune.value = bend; x.start(t); });
  voices.set(key, {tuned, stop(fast) { const n = ctx.currentTime; out.gain.setTargetAtTime(0, n, fast ? .02 : .12); tuned.forEach(x => x.stop(n + (fast ? .12 : .8))); }});
  document.querySelector(`#keys [data-k="${key}"]`)?.classList.add("on");
  if (!still.matches) { rings.push({born:performance.now(), life:p.eco * 700 + 500, key, vel}); if (rings.length > 40) rings.shift(); animate(); }
}
function release(key, fast) {
  const v = voices.get(key); if (!v) return;
  v.stop(fast); voices.delete(key); sustained.delete(key);
  document.querySelector(`#keys [data-k="${key}"]`)?.classList.remove("on");
}
function noteOff(key) { down.delete(key); if (!down.size) $("chord").classList.add("past"); if (pedal) sustained.add(key); else release(key); }
function setPedal(down) { pedal = down; if (!down) [...sustained].forEach(k => release(k)); }
function allOff() { pedal = false; down.clear(); tapped.clear(); $("chord").classList.add("past"); [...voices.keys()].forEach(k => release(k, true)); }

// --- eclipse: o sol e o ataque real; a sombra avanca com a Metamorfose ---
const canvas = $("eclipse"), g = canvas.getContext("2d"), still = matchMedia("(prefers-reduced-motion: reduce)");
let frame = 0;
function draw(now) {
  frame = 0;
  const size = canvas.clientWidth, dpr = devicePixelRatio || 1;
  if (canvas.width !== Math.round(size * dpr)) canvas.width = canvas.height = Math.round(size * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, size, size);
  const c = size / 2, R = size * .22, glow = model.glow, mix = SCENES[sel].mix;
  const halo = g.createRadialGradient(c, c, R * .8, c, c, R * (1.5 + SCENES[sel].eco * .12));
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

// --- tela ---
function store() { try { localStorage.setItem("smkvanth-eco", JSON.stringify(SCENES.map(s => [s.mix, s.eco]))); } catch (e) {} }
function setScene(i) {
  sel = i; const s = SCENES[i];
  $("mix").value = s.mix; $("eco").value = s.eco; $("preset").value = s.preset; $("scene").textContent = s.text;
  [...$("scenes").children].forEach((b, j) => { b.classList.toggle("on", i === j); b.setAttribute("aria-pressed", i === j); });
  animate();
}
function setModel(id) {
  allOff(); model = MODELS[id];
  document.documentElement.style.setProperty("--glow", model.glow);
  $("keys").replaceChildren();
  const notes = Array.from({length:model.keys}, (_, i) => model.low + i), black = k => [1,3,6,8,10].includes(k % 12);
  const w = 100 / notes.filter(k => !black(k)).length; let n = 0;
  for (const k of notes) {
    const b = make("button", $("keys"), black(k) ? "b" : "w");
    b.dataset.k = k; b.setAttribute("aria-label", "nota " + k);
    b.style.width = (black(k) ? w * .66 : w) + "%"; b.style.left = (black(k) ? n * w - w * .33 : n++ * w) + "%";
    b.onpointerdown = e => { b.releasePointerCapture(e.pointerId); noteOn(k); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = () => noteOff(k);
    b.onkeydown = e => { if (!e.repeat && (e.key === "Enter" || e.key === " ")) noteOn(k); }; b.onkeyup = () => noteOff(k);
  }
  [...$("models").children].forEach(b => { b.classList.toggle("on", b.dataset.m === id); b.setAttribute("aria-pressed", b.dataset.m === id); });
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
  if ((status & 15) === 9) { if (type === 144 && v) setScene(n % 5); return; }  // pads no canal 10 (suposicao)
  if (type === 144 && v) noteOn(n, v);
  else if (type === 128 || type === 144) noteOff(n);
  else if (type === 224) { bend = ((v << 7 | n) - 8192) / 8192 * 200; voices.forEach(x => x.tuned.forEach(o => o.detune.value = bend)); }
  else if (type === 176) {
    if (n === 64) setPedal(v >= 64);
    else if (n === 120 || n === 123) allOff();
    else if (n !== 1) {
      // o primeiro knob girado vira Metamorfose; o segundo, Eco
      if (!ccMap[n]) ccMap[n] = ["mix","eco"][Object.keys(ccMap).length];
      const id = ccMap[n]; if (!id) return;
      const el = $(id); el.value = +el.min + (el.max - el.min) * v / 127; el.oninput();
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
    : known ? `${known.name} conectado. Se o modelo estiver errado, escolha abaixo das teclas.`
    : `${inputs.map(i => i.name).join(", ")} conectado. Escolha o modelo abaixo das teclas.`;
}
$("connect").onclick = async () => {
  audio();
  if (!navigator.requestMIDIAccess) { $("status").textContent = "Este navegador não tem MIDI. Use Chrome ou Edge no computador."; return; }
  try { access = await navigator.requestMIDIAccess(); }
  catch (e) { $("status").textContent = "Permissão de MIDI negada. Libere nas permissões do site e tente de novo."; return; }
  access.onstatechange = refresh; refresh();
};

$("mix").oninput = () => { SCENES[sel].mix = +$("mix").value; store(); animate(); };
$("eco").oninput = () => { SCENES[sel].eco = +$("eco").value; store(); animate(); };
$("preset").onchange = () => { SCENES[sel].preset = +$("preset").value; };
$("file").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const parsed = parseSF2(await f.arrayBuffer());
    if (!parsed.names.length) throw Error("sem sons");
    allOff(); sf2 = parsed; SCENES.forEach(s => s.preset = -1);
    $("preset").replaceChildren(new Option("Demonstração", -1), ...sf2.names.map((n, i) => new Option(n, i)));
    $("msg").textContent = "SoundFont aberto. Escolha o ataque de cada Cena.";
  } catch (err) { $("msg").textContent = "Não consegui abrir este arquivo: " + err.message; }
  e.target.value = "";
};
SCENES.forEach((s, i) => {
  const b = make("button", $("scenes"));
  b.textContent = s.l; make("small", b).textContent = s.name; b.title = s.name; b.setAttribute("aria-label", "Cena " + s.name);
  b.onclick = () => { audio(); setScene(i); };
});

// --- campo harmonico ---
function showChord() {
  const found = identify([...down], chords, $("tonic").value); if (!found) return;
  const d = found.degree >= 0 ? chords[found.degree] : null;
  $("chordName").textContent = found.name; $("chordName").classList.toggle("long", found.name.length > 5);
  $("chordDeg").textContent = d ? "grau " + d.roman : found.kind === "acorde" ? "fora do campo" : found.kind;
  $("chord").classList.toggle("past", !down.size);
  [...$("orbit").querySelectorAll("button")].forEach((b, i) => b.classList.toggle("on", i === found.degree));
}
// tocar um grau: as notas ficam entre a regiao central do teclado
function playDegree(i) {
  stopDegree(i);
  const c = chords[i], root = 53 + (c.pc - 53 % 12 + 12) % 12, notes = c.intervals.map(x => root + x);
  tapped.set(i, notes); notes.forEach(n => noteOn(n, 90));
}
function stopDegree(i) { const notes = tapped.get(i); if (notes) { tapped.delete(i); notes.forEach(noteOff); } }
function buildField() {
  [...tapped.keys()].forEach(stopDegree);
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
for (const id in MODES) $("mode").append(new Option(MODES[id].name, id));
let saved = ["C","maior",false];
try { const s = JSON.parse(localStorage.getItem("smkvanth-campo")); if (MODES[s[1]] && MODES[s[1]].tonics.includes(s[0])) saved = s; } catch (e) {}
$("mode").value = saved[1]; setTonics(saved[0]); $("sevenths").checked = !!saved[2];
$("mode").onchange = () => { setTonics($("tonic").value); buildField(); };
$("tonic").onchange = $("sevenths").onchange = buildField;
buildField();
for (const id in MODELS) { const b = make("button", $("models")); b.textContent = MODELS[id].name; b.dataset.m = id; b.onclick = () => setModel(id); }
try { JSON.parse(localStorage.getItem("smkvanth-eco")).forEach(([m, e], i) => { if (SCENES[i] && m >= 0 && m <= 1 && e >= .2 && e <= 5) Object.assign(SCENES[i], {mix:m, eco:e}); }); } catch (e) {}
addEventListener("blur", allOff); addEventListener("resize", animate);
setModel("pro"); setScene(0);
