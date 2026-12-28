// SPDX-License-Identifier: GPL-3.0-only
// © 2026 William Velásquez / VANTH. Pagina Timbres: biblioteca, pads e importacao.
// Os conversores de DX7, SF2 e audio (banco.js) sao do Stage 37, de William Teclado (GPL-3.0).
const Timbres = (() => {
  const OURS = ["Gravados SMKVANTH", "FM VANTH", "Seus timbres"];
  let cat = "Pianos", token = 0, sf2 = null, failed = "";
  const plain = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const kbText = n => n < 1024 ? "menos de 1 KB" : Math.round(n / 1024) + " KB";
  const lib = t => ({sound:t.key, name:t.name, sub:t.sub || "", cat:t.cat, size:kbText(t.data.length)});
  const all = () => [...S37.lib.map(lib),
    ...SONS.LIST.map(x => ({sound:"g:" + x.id, name:x.name, sub:x.cat + " · " + x.from, cat:OURS[0], size:"só no navegador"})),
    ...Array.from({length:FM1.count - 128}, (_, i) => ({sound:"fm:" + (128 + i), name:FM1.voiceName(128 + i), sub:"Synth FM de 6 operadores", cat:OURS[1], size:"menos de 1 KB"})),
    ...S37.mine.map(lib)];
  const hint = t => $("bankHint").textContent = t;

  function play(x) {
    audio(); [...held.keys()].forEach(lift); allVoices(); audition = x.sound; dock(); panel();
    hint("Ouvindo " + x.name + ". Toque nas teclas.");
    const mine = ++token;
    const ready = x.sound.startsWith("s:") ? S37.start(ctx, s37in) : x.sound.startsWith("g:") ? SONS.load(x.sound.slice(2)) : Promise.resolve();
    ready.then(() => {   // uma nota curta para ouvir
      if (mine !== token || held.size || audition !== x.sound) return;
      const note = x.cat === "Synth: baixos" ? 40 : 60;
      noteOn(note, 90); setTimeout(() => { if (mine === token && !heldNotes().includes(note)) release(note); }, 900);
    }, e => hint("Não carreguei o timbre: " + e.message));
  }
  function put(x) {
    audio(); assign(x.sound);
    hint(x.name + " está no pad " + (sel + 1) + ".");
    if (x.sound.startsWith("s:")) S37.start(ctx, s37in).catch(() => {});
  }
  function dock() {
    $("dockName").textContent = audition ? "Ouvindo: " + nameOf(audition) : "Pad " + (sel + 1) + ": " + nameOf(pads[sel].sound);
    $("dockBack").hidden = !audition;
    [...$("tlist").querySelectorAll(".row")].forEach(r => r.classList.toggle("on", r.dataset.sound === (audition || pads[sel].sound)));
  }
  function myPads() {
    $("mypads").replaceChildren(...pads.map((p, i) => {
      const box = document.createElement("div"); box.className = "mp" + (i === sel ? " sel" : "") + (p.sound ? "" : " empty");
      const b = make("button", box); make("small", b, "", "PAD " + (i + 1)); make("b", b, "", p.sound ? nameOf(p.sound) : "livre");
      const t = p.sound?.startsWith("s:") && S37.find(p.sound);
      make("em", b, "", !p.sound ? "" : t ? kbText(t.data.length) : p.sound.startsWith("fm:") ? "Synth FM" : p.sound.startsWith("f:") ? "SF2" : "navegador");
      b.setAttribute("aria-pressed", i === sel); b.onclick = () => { audio(); setPad(i); };
      if (p.sound) { const x = make("button", box, "x", "×"); x.setAttribute("aria-label", "Esvaziar pad " + (i + 1)); x.onclick = () => { p.sound = null; store(); setPad(i); }; }
      return box;
    }));
  }
  function cards(list) {
    const names = [...S37.CATS, ...OURS];
    $("cats").replaceChildren(...names.map(c => {
      const n = list.filter(x => x.cat === c).length, b = document.createElement("button");
      make("b", b, "", c); make("small", b, "", n + (n === 1 ? " timbre" : " timbres"));
      const on = !$("find").value.trim() && c === cat;
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
      b.onclick = () => { cat = c; $("find").value = ""; render(); };
      return b;
    }));
  }
  function render() {
    if ($("pg-timbres").hidden) return;
    const list = all(), q = plain($("find").value.trim());
    cards(list); myPads();
    const shown = list.filter(x => q ? plain(x.name + " " + x.cat + " " + x.sub).includes(q) : x.cat === cat);
    $("tlist").replaceChildren(...shown.map(x => {
      const row = document.createElement("div"); row.className = "row"; row.dataset.sound = x.sound;
      const b = make("button", row, "hear"); make("b", b, "", x.name); make("small", b, "", [x.sub, x.size].filter(Boolean).join(" · ")); b.onclick = () => play(x);
      const p = make("button", row, "put", "Pôr no pad " + (sel + 1)); p.onclick = () => put(x);
      if (x.cat === "Seus timbres") { const d = make("button", row, "del", "Apagar"); d.onclick = () => {
        pads.forEach(pd => { if (pd.sound === x.sound) pd.sound = null; }); if (audition === x.sound) audition = "";
        S37.remove(x.sound); store(); presetList(); panel(); render(); }; }
      return row;
    }));
    if (!shown.length) make("p", $("tlist"), "muted", failed || (!S37.loaded() ? "Carregando a biblioteca…" : cat === "Seus timbres" && !q ? "Importe um arquivo abaixo e ele aparece aqui." : "Nenhum timbre com esse nome."));
    dock();
  }

  // teclas da pagina Timbres
  for (let n = 48, w = 0; n <= 72; n++) {
    const black = [1,3,6,8,10].includes(n % 12), b = make("button", $("mini"), black ? "b" : "w");
    b.dataset.n = n; b.setAttribute("aria-label", "nota " + n);
    b.style.width = 100 / 15 * (black ? .64 : 1) + "%"; b.style.left = 100 / 15 * (black ? w - .32 : w++) + "%";
    b.onpointerdown = e => { b.releasePointerCapture(e.pointerId); press("m" + n, 100, null, n); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = () => lift("m" + n);
    b.onkeydown = e => { if (!e.repeat && e.key === "Enter") press("m" + n, 100, null, n); }; b.onkeyup = () => lift("m" + n);
  }
  $("dockBack").onclick = () => { setPad(sel); hint("As teclas voltaram para o pad " + (sel + 1) + "."); };
  $("find").oninput = render;

  // importar
  const added = (list, text) => {
    cat = "Seus timbres"; $("find").value = ""; presetList(); render(); memory();
    hint(text + (S37.save() ? "" : " O navegador não deixou guardar: vale até fechar a página.")); if (list.length) play(lib(list[0]));
  };
  const fail = e => hint("Não consegui: " + e.message);
  const file = (id, fn) => {
    $(id).onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; hint("Lendo " + f.name + "…"); try { await S37.load(); await fn(f); } catch (err) { fail(err); } };
    $(id).parentNode.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); $(id).click(); } };
  };
  file("f_syx", async f => {
    const v = window.Banco.syxParse(await f.arrayBuffer());
    if (!v.length) return hint("Não achei timbres de DX7 neste arquivo.");
    v.forEach(S37.add); added(v, v.length + " timbres de DX7 entraram em Seus timbres.");
  });
  file("f_sf2", async f => {
    sf2 = window.Banco.sf2Parse(await f.arrayBuffer());
    $("sf2lista").replaceChildren(...sf2.presets.map(p => new Option(p.name, p.i))); $("sf2box").hidden = false;
    hint(sf2.presets.length + " timbres em " + f.name + ". Escolha um e clique em Converter.");
  });
  $("sf2conv").onclick = () => {
    if (!sf2) return;
    hint("Convertendo…");
    setTimeout(() => { try {
      const t = S37.add(window.Banco.comRelease(window.Banco.sf2Convert(sf2, +$("sf2lista").value, +$("sf2kb").value, 2), +$("sf2fim").value));
      added([t], t.name + " convertido: " + kbText(t.data.length) + ".");
    } catch (e) { fail(e); } }, 30);
  };
  file("f_au", async f => {
    const dec = new OfflineAudioContext(1, 1, 44100), a = await dec.decodeAudioData(await f.arrayBuffer());
    const pcm = new Float32Array(a.length);
    for (let c = 0; c < a.numberOfChannels; c++) { const d = a.getChannelData(c); for (let i = 0; i < pcm.length; i++) pcm[i] += d[i] / a.numberOfChannels; }
    let peak = 0, start = 0; for (let i = 0; i < pcm.length; i++) peak = Math.max(peak, Math.abs(pcm[i]));
    if (!peak) return hint("Este áudio está mudo.");
    while (start < pcm.length && Math.abs(pcm[start]) < peak * .02) start++;   // tira o silencio do comeco
    const B = window.Banco, t = S37.add(B.comRelease(B.audioToTimbre(pcm.subarray(Math.max(0, start - 32)), a.sampleRate, f.name.replace(/\.[^.]+$/, ""), +$("aukb").value), +$("aufim").value));
    added([t], t.name + " criado: " + kbText(t.data.length) + ".");
  });
  $("sf2kb").oninput = () => $("sf2kbt").textContent = $("sf2kb").value + " KB";
  $("aukb").oninput = () => $("aukbt").textContent = $("aukb").value + " KB";

  hooks.panel = () => { if (!$("pg-timbres").hidden) { myPads(); dock(); const p = $("tlist").querySelectorAll(".put"); p.forEach(b => b.textContent = "Pôr no pad " + (sel + 1)); } Paginas?.controller(); };
  return {render, fail:e => { failed = "Não carreguei a biblioteca: " + e.message; render(); }};
})();
