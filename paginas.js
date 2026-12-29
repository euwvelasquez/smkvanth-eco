// SPDX-License-Identifier: GPL-3.0-only
// © 2026 William Velásquez / VANTH. Menu, Controlador, Midi Suite e Feedback.
var Paginas = (() => {
  const PAGES = ["inicio","instalar","timbres","controlador","midi","manual","feedback","sobre"];
  function show() {
    const id = PAGES.includes(location.hash.slice(1)) ? location.hash.slice(1) : "inicio";
    if (audition && id !== "timbres" && id !== "midi") setPad(sel);
    PAGES.forEach(p => $("pg-" + p).hidden = p !== id);
    document.querySelectorAll("nav a").forEach(a => { const on = a.hash === "#" + id; a.classList.toggle("on", on); on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"); });
    document.title = id === "inicio" ? "SMKVANTH" : "SMKVANTH · " + document.querySelector(`nav a[href="#${id}"]`).textContent;
    scrollTo(0, 0);
    if (id === "inicio") { fit(); panel(); animate(); }
    if (id === "timbres") { Timbres.render(); memory(); }
    if (id === "controlador") controller();
  }

  // --- Controlador ---
  const fill = (id, list) => $(id).replaceChildren(...list.map(([v, t]) => new Option(t, v)));
  const CURVES = [[1,"1 · leve"],[2,"2 · normal"],[3,"3 · pesada"],[4,"Fixa (127)"]];
  fill("s_kCurve", CURVES); fill("s_pCurve", CURVES); fill("s_padCh", Array.from({length:16}, (_, i) => [i + 1, "Canal " + (i + 1)]));
  ["kCurve","pCurve","padCh","pedalFn"].forEach(k => $("s_" + k).onchange = () => { globe[k] = +$("s_" + k).value; store(); panel(); });
  const ccName = i => i < 8 ? "Knob K" + (i + 1) : i < 12 ? "Fader F" + (i - 7) : "sem função";
  function controller() {
    if ($("pg-controlador").hidden) return;
    ["kCurve","pCurve","padCh","pedalFn"].forEach(k => $("s_" + k).value = globe[k]);
    const inputs = access ? [...access.inputs.values()].filter(i => i.state === "connected") : [];
    $("ctlDevice").textContent = inputs.length ? "Conectado: " + inputs.map(i => i.name).join(", ") + ". Modelo na tela: " + model.name + "." : "Nenhum teclado conectado.";
    const list = Object.entries(ccMap).sort((a, b) => a[1] - b[1]);
    $("ccList").replaceChildren(...list.map(([cc, i]) => { const li = document.createElement("li"); li.textContent = "CC " + cc + " → " + ccName(i); return li; }));
    if (!list.length) make("li", $("ccList"), "muted", "Nenhum controle aprendido ainda.");
  }
  $("ctlConnect").onclick = () => $("connect").onclick().then(controller);
  $("ccClear").onclick = () => { Object.keys(ccMap).forEach(k => delete ccMap[k]); try { localStorage.removeItem("smkvanth-cc"); } catch (e) {} controller(); };

  // --- Midi Suite: monitor ---
  let paused = false;
  const noteName = n => NOTES[n % 12] + (Math.floor(n / 12) - 1);
  hooks.midi = d => {
    const [s, a = 0, b = 0] = d, type = s & 240;
    if (paused || s >= 248) return;
    const text = type === 144 && b ? `Nota ${noteName(a)} · força ${b}` : type === 128 || type === 144 ? `Solta ${noteName(a)}` : type === 176 ? `CC ${a} = ${b}`
      : type === 224 ? `Pitch ${((b << 7 | a) - 8192)}` : type === 192 ? `Programa ${a + 1}` : type === 208 ? `Pressão ${a}` : type === 160 ? `Pressão ${noteName(a)} = ${b}` : "Sistema " + [...d].map(x => x.toString(16).padStart(2, "0")).join(" ");
    const li = document.createElement("li"); li.textContent = (s < 240 ? "canal " + ((s & 15) + 1) + " · " : "") + text;
    $("monitor").prepend(li); $("monEmpty").hidden = true;
    while ($("monitor").children.length > 60) $("monitor").lastChild.remove();
  };
  $("monPause").onclick = () => { paused = !paused; $("monPause").textContent = paused ? "Continuar" : "Pausar"; };
  $("monClear").onclick = () => { $("monitor").replaceChildren(); $("monEmpty").hidden = false; };

  // --- Midi Suite: gravador ---
  let take = [], rec = false, t0 = 0, timers = [], playingTake = false;
  const info = () => {
    const n = take.filter(e => e.on).length, s = take.length ? take[take.length - 1].t / 1000 : 0;
    $("recInfo").textContent = rec ? `Gravando… ${n} nota(s).` : take.length ? `${n} nota(s), ${s.toFixed(1)} s.` : "Nada gravado.";
    $("recBtn").textContent = rec ? "Parar gravação" : "Gravar"; $("recBtn").classList.toggle("on", rec);
    $("recPlay").disabled = $("recSave").disabled = rec || !take.length;
    $("recPlay").textContent = playingTake ? "Parar" : "Ouvir";
  };
  hooks.note = (on, note, vel = 0) => {
    if (!rec) return;
    if (!take.length) { if (!on) return; t0 = performance.now(); }
    take.push({on, note:clamp(Math.round(note), 0, 127), vel:clamp(Math.round(vel), 1, 127), t:performance.now() - t0}); info();
  };
  function stopTake() { timers.forEach(clearTimeout); timers = []; if (playingTake) { playingTake = false; allVoices(); } info(); }
  $("recBtn").onclick = () => {
    stopTake(); audio();
    if (rec) { const open = new Set(); take.forEach(e => e.on ? open.add(e.note) : open.delete(e.note)); open.forEach(note => take.push({on:false, note, vel:1, t:performance.now() - t0})); }
    else take = [];
    rec = !rec; info();
  };
  $("recPlay").onclick = () => {
    if (playingTake) return stopTake();
    audio(); playingTake = true;
    timers = take.map(e => setTimeout(() => e.on ? noteOn(e.note, e.vel) : release(e.note), e.t));
    timers.push(setTimeout(stopTake, take[take.length - 1].t + 800)); info();
  };
  // arquivo MIDI formato 0, 480 ticks por tempo, 120 bpm (960 ticks por segundo)
  function smf(events) {
    const varlen = n => { const b = [n & 127]; while (n >>= 7) b.unshift(n & 127 | 128); return b; };
    let last = 0; const body = [0, 255, 81, 3, 7, 161, 32];
    for (const e of events) { const tick = Math.round(e.t * .96); body.push(...varlen(tick - last), e.on ? 144 : 128, e.note, e.on ? e.vel : 0); last = tick; }
    body.push(0, 255, 47, 0);
    const n = body.length;
    return Uint8Array.from([77,84,104,100,0,0,0,6,0,0,0,1,1,224, 77,84,114,107, n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255, ...body]);
  }
  $("recSave").onclick = () => {
    const a = document.createElement("a"), url = URL.createObjectURL(new Blob([smf(take)], {type:"audio/midi"}));
    a.href = url; a.download = "smkvanth.mid"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  $("allOff").onclick = () => { stopTake(); panic(); };

  // --- Feedback ---
  $("fbSend").onclick = () => open("https://github.com/euwvelasquez/smkvanth-eco/issues/new?title=" + encodeURIComponent($("fbTitle").value) + "&body=" + encodeURIComponent($("fbBody").value), "_blank", "noopener");

  // --- links que levam a um trecho de uma pagina ---
  let alvo = "";
  const irPara = () => { const e = alvo && $(alvo); alvo = ""; if (e) e.scrollIntoView({block:"start"}); };
  document.querySelectorAll("a[data-go]").forEach(a => a.addEventListener("click", () => {
    alvo = a.dataset.go;
    if (a.hash === location.hash) irPara();          // sem mudanca de endereco nao ha hashchange
  }));

  // --- arquivo .smkvanth: os pads, os ajustes e os timbres importados ---
  const b64 = a => { let s = ""; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s); };
  const dados = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const aviso = t => $("cfgMsg").textContent = t;
  const partes = () => ({global, globe, arp, rep, scale, chordSet, seq});
  $("cfgSave").onclick = async () => {
    try { await S37.load(); } catch (e) { return aviso("Não carreguei a biblioteca: " + e.message); }
    store();
    const cfg = {smkvanth:1, ...partes(), patterns, slots, pads:snapshot(),
      mine:S37.mine.map(({key, name, sub, type, icon, fx, data}) => ({key, name, sub, type, icon, fx, data:b64(data)}))};
    const a = document.createElement("a"), url = URL.createObjectURL(new Blob([JSON.stringify(cfg)], {type:"application/json"}));
    a.href = url; a.download = "meus-timbres.smkvanth"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    aviso(pads.some(p => p.sound?.startsWith("f:")) ? "Arquivo salvo. Os .sf2 carregados direto num pad não entram nele." : "Arquivo salvo.");
  };
  // de um pad do arquivo, so o que um pad daqui tem, e do mesmo tipo
  const limpa = (p, i) => {
    const base = factory(i), out = {};
    for (const k in base) if (p && k in p && (k === "sound" ? p[k] === null || typeof p[k] === "string" : typeof p[k] === typeof base[k])) out[k] = p[k];
    return out;
  };
  async function abrir(f) {
    let cfg;
    try {
      if (f.size > 8e6) throw 0;
      cfg = JSON.parse(await f.text());
      if (cfg.smkvanth !== 1 || !Array.isArray(cfg.pads)) throw 0;
    } catch (e) { return aviso("Este não é um arquivo .smkvanth válido."); }
    try { await S37.load(); } catch (e) { return aviso("Não carreguei a biblioteca: " + e.message); }
    const nomes = new Map();
    for (const t of Array.isArray(cfg.mine) ? cfg.mine : []) {
      try {
        const igual = S37.mine.find(m => m.name === t.name && b64(m.data) === t.data);
        const novo = igual || S37.add({name:String(t.name), sub:String(t.sub || ""), type:+t.type, icon:+t.icon || 0, fx:+t.fx || 0, data:dados(t.data)});
        nomes.set(t.key, novo.key);
      } catch (e) {}
    }
    const lista = l => Array.isArray(l) ? l.map((p, i) => i < 16 ? limpa(p && {...p, sound:nomes.get(p.sound) || p.sound}, i) : {}) : [];
    [...held.keys()].forEach(lift); audition = "";
    for (const [k, destino] of Object.entries(partes())) for (const c in destino) if (Number.isFinite(cfg[k]?.[c])) destino[c] = cfg[k][c];
    if (Array.isArray(cfg.patterns)) cfg.patterns.forEach((p, i) => { if (patterns[i] && p?.steps?.length === 64) patterns[i] = p; });
    slots.length = 0;
    if (Array.isArray(cfg.slots)) slots.push(...cfg.slots.map(l => l && lista(l)));
    slots[globe.slot] = lista(cfg.pads);
    restorePads(slots[globe.slot]);
    store(); if (ctx) levels(); presetList(); setPad(0); memory(); Timbres.render();
    aviso("Arquivo aberto. Os seus pads estão na biblioteca.");
    location.hash = "timbres";
  }
  $("cfgOpen").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) abrir(f); };
  document.querySelector("#meus .file").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); $("cfgOpen").click(); } };

  addEventListener("hashchange", () => { show(); irPara(); });
  show();
  // a biblioteca carrega depois da pagina, para a barra de espaco e os pads
  setTimeout(() => S37.load().then(() => { presetList(); memory(); Timbres.render(); }, Timbres.fail), 200);
  return {controller, smf};
})();
