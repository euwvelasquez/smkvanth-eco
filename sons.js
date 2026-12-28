// SPDX-License-Identifier: GPL-3.0-only
// © 2026 William Velásquez / VANTH. Banco de timbres gravados: cada instrumento so e carregado quando usado.
const SONS = (() => {
  const LIST = [
    {id:"cauda", name:"Piano Cauda", cat:"Pianos", from:"Salamander (CC BY 3.0)"},
    {id:"upright", name:"Piano Upright", cat:"Pianos", from:"VCSL (CC0)"},
    {id:"epiano", name:"E-Piano Tine", cat:"Pianos", from:"GeneralUser GS"},
    {id:"orgao", name:"Órgão Drawbar", cat:"Órgãos", from:"GeneralUser GS"},
    {id:"orgao-rock", name:"Órgão Rock", cat:"Órgãos", from:"GeneralUser GS"},
    {id:"cordas-ensemble", name:"Ensemble", cat:"Cordas", from:"GeneralUser GS"},
    {id:"cordas-lentas", name:"Cordas Lentas", cat:"Cordas", from:"GeneralUser GS"},
    {id:"warm-pad", name:"Warm Pad", cat:"Pads", from:"GeneralUser GS"},
    {id:"coral", name:"Coral", cat:"Vozes", from:"GeneralUser GS"},
    {id:"metais", name:"Metais", cat:"Metais", from:"GeneralUser GS"},
    {id:"vibrafone", name:"Vibrafone", cat:"Percussão e efeitos", from:"GeneralUser GS"},
    {id:"violao", boost:2.2, name:"Violão Nylon", cat:"Guitarras", from:"GeneralUser GS"},
    {id:"baixo", boost:1.5, name:"Baixo Elétrico", cat:"Baixos", from:"GeneralUser GS"}
  ];
  const packs = {}, ready = {}, jobs = {};
  let decoder;
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
  const add = (id, pack) => { packs[id] = pack; };
  // um <script> funciona tanto no site quanto aberto direto do computador
  const script = id => new Promise((done, fail) => {
    if (packs[id]) return done();
    const s = document.createElement("script"); s.src = "som-" + id + ".js"; s.onload = done;
    s.onerror = () => { s.remove(); fail(Error("falta o arquivo som-" + id + ".js")); };
    document.head.append(s);
  });
  function load(id) {
    if (ready[id]) return Promise.resolve(ready[id]);
    return jobs[id] ||= script(id).then(async () => {
      decoder ||= new OfflineAudioContext(1, 1, 44100);
      const buffers = await Promise.all(packs[id].data.map(d => decoder.decodeAudioData(bytes(d))));
      let peak = 0;
      for (const b of buffers) { const a = b.getChannelData(0); for (let i = 0; i < a.length; i += 3) peak = Math.max(peak, Math.abs(a[i])); }
      ready[id] = {zones:packs[id].zones, buffers, norm:.85 / (peak || 1)};
      delete packs[id].data;
      return ready[id];
    }).catch(e => { delete jobs[id]; throw e; });
  }
  const zones = (id, key) => {
    const p = ready[id]; if (!p) return null;
    const k = Math.round(key);
    return p.zones.filter(z => k >= z.lo && k <= z.hi).map(z => ({...z, buffer:p.buffers[z.n], gain:z.gain * p.norm * (info(id)?.boost || 1)}));
  };
  const info = id => LIST.find(x => x.id === id);
  return {LIST, add, load, zones, info, loaded:id => !!ready[id]};
})();
