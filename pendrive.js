// SPDX-License-Identifier: GPL-3.0-only
// SMKVANTH: converte um timbre de SoundFont (.sf2) em um arquivo .s37, que o teclado toca direto do pendrive.
// O conversor (pendrive_som.js) e o fluxo desta tela vêm do Stage 37 1.3.0 beta 9, de William Teclado (GPL-3.0).
(function () {
  const $ = id => document.getElementById(id);
  let sf = null, busy = false, url = "";
  const say = t => { $("penmsg").textContent = t; };
  let job;   // o conversor usa o banco.js, que o s37.js carrega junto com a biblioteca
  const tools = () => job ||= S37.load().then(() => new Promise((done, fail) => {
    const s = document.createElement("script");
    s.src = "pendrive_som.js"; s.onload = done;
    s.onerror = () => { s.remove(); fail(Error("falta o arquivo pendrive_som.js")); };
    document.head.append(s);
  })).catch(e => { job = null; throw e; });
  function list() {
    const q = $("penbusca").value.toLowerCase(), L = $("penlista");
    L.innerHTML = "";
    for (const p of sf.presets) {
      if (!p.name.toLowerCase().includes(q)) continue;
      const o = document.createElement("option");
      o.value = p.i;
      o.textContent = String(p.bank).padStart(3, "0") + ":" + String(p.preset).padStart(3, "0") + "  " + p.name;
      L.appendChild(o);
    }
    if (L.options.length) L.selectedIndex = 0;
  }
  function clear() {
    $("penpronto").textContent = "";
    if (url) { URL.revokeObjectURL(url); url = ""; }
  }
  $("f_pen").addEventListener("change", async e => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f || busy) return;
    sf = null; $("penbox").hidden = true; clear();
    say(`Lendo ${f.name}…`);
    try { await tools(); } catch (err) { say("Não consegui abrir o conversor: " + err.message); return; }
    try {
      sf = window.Banco.sf2Parse(await f.arrayBuffer());
      if (!sf.presets.length) throw new Error("vazio");
      $("penbusca").value = "";
      list();
      $("penbox").hidden = false;
      say(`${sf.presets.length} ${sf.presets.length === 1 ? "timbre" : "timbres"} em ${f.name}.`);
    } catch (err) {
      sf = null;
      say(`Não consegui ler ${f.name}: não é um SoundFont .sf2, está danificado ou é grande demais para este aparelho.`);
    }
  });
  $("penbusca").addEventListener("input", () => { if (sf) list(); });
  $("penfaz").addEventListener("click", async () => {
    const v = $("penlista").value;
    if (!sf || busy) return;
    if (v === "") { say("Escolha um timbre da lista."); return; }
    busy = true; $("penfaz").disabled = true; clear();
    try {
      const r = await window.PendriveSom.sf2(sf, +v, {}, x => {
        say(`Fazendo o arquivo: ${Math.round(x * 100)}%`);
        return new Promise(ok => setTimeout(ok));
      });
      const a = document.createElement("a");
      url = URL.createObjectURL(new Blob([r.dados], { type: "application/octet-stream" }));
      a.href = url;
      a.download = (r.nome.trim().replace(/[\\/:*?"<>|]/g, "-") || "timbre") + ".s37";
      a.className = "btn main";
      a.textContent = `Baixar ${a.download} (${(r.dados.length / 1048576).toFixed(1).replace(".", ",")} MB)`;
      $("penpronto").appendChild(a);
      a.click();
      say("Pronto. Copie o arquivo para o pendrive.");
    } catch (err) {
      say("Não consegui converter este timbre: " + (err && err.message || err));
    }
    busy = false; $("penfaz").disabled = false;
  });
})();
