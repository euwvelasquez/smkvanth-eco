# Créditos

O código do site SMKVANTH é distribuído sob a **GNU GPL versão 3** (`LICENSE`), sem nenhuma garantia.
Os nomes VANTH e SMKVANTH e a identidade visual da marca não são licenciados junto com o código.

## Biblioteca de timbres e motor de som: Stage 37

Do projeto **Stage 37** 1.2.2, de **William Teclado** (@williamteclado), GPL-3.0-only:
https://github.com/williamteclado/stage37

Arquivos: `banco.js`, `motor.js`, `motor_wasm.js`, `piano.js`, `piano_leve.js`, `pianos.js`, `extras.js`,
`fmini.js`, `fm_fabrica.js`, `fonte-motor.zip`.

Mudança feita aqui em 27/12/2026: `motor.js` (usa o áudio do site e funciona com a página aberta como arquivo).
Em `banco.js`, ver a seção sobre o pendrive. Os demais foram copiados sem alteração. O código-fonte do motor está em `fonte-motor.zip`.

| Parte | Origem | Licença |
| --- | --- | --- |
| Motor, efeitos, conversores, timbres próprios | William Teclado | GPL-3.0-only |
| Sintetizador FMini-1 e 200 timbres; órgão OrganVave | Guilherme Ruppert (o órgão usa o setBfree, de Fredrik Kilander, Robin Gareus, Will Panther e outros) | GPL-3.0 (setBfree: GPL-2.0 ou posterior) |
| Piano elétrico Frodhes | Leonardo Mirabal | GPL-3.0-only |
| Funções de base do sintetizador | Felucca-Engines, de Leo Kuroshita | MIT |
| Ambiência e shimmer | Reverb do Clouds, de Émilie Gillet, na versão de Matthias Puech | MIT |
| Base da plataforma (`base/` no zip) | fm1-base e felucca-bsp | MPL-2.0 |
| 128 timbres "FM de fábrica" | Publicados pela M-VAVE (`app/factory_dx7.inc`) | Apache-2.0 |
| Piano acústico | Salamander Grand Piano, de Alexander Holm | CC BY 3.0 |
| Piano UPRIGHT | VCSL, da Versilian Studios | CC0 1.0 |
| Cordas gravadas | GeneralUser GS 2.0.1, de S. Christian Collins | Licença GeneralUser GS 2.0 |

## Timbres no pendrive

`pendrive_som.js` vem do **Stage 37** 1.3.0 beta 9 (William Teclado, GPL-3.0-only), copiado sem alteração. Ele refaz em
JavaScript o gravador `dd4enc.c` do **fm1-base**, de Charles Vestal (MPL-2.0). `pendrive.js` é do SMKVANTH e segue o
fluxo da tela original. Em `banco.js`, a única mudança é expor a função `passaBaixa`, usada pelo conversor (29/12/2026).

## Sons gravados do SMKVANTH

| Sons | Origem | Licença | O que mudou aqui |
| --- | --- | --- | --- |
| Piano Cauda (`som-cauda.js`) | Salamander Grand Piano V2, de Alexander Holm, pela cópia em github.com/Tonejs/audio | CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/) | uma amostra a cada três semitons, recortada, mono, MP3 |
| Piano Upright (`som-upright.js`) | VCSL, da Versilian Studios; amostras de Simon Dalzell (github.com/sgossner/VCSL) | CC0 1.0 | recortado, mono, MP3 |
| Demais `som-*.js` | GeneralUser GS 2.0.3, de S. Christian Collins (schristiancollins.com) | Licença GeneralUser GS v2.0: uso livre, inclusive em programas, com modificação. O autor avisa que não consegue garantir a origem de todas as amostras | menos amostras, mono, MP3 |
| Timbres FM 001 a 128 do FM-1 (`factory.js`) | Publicados pela M-VAVE em github.com/m-vave/smk37_open (`app/factory_dx7.inc`) | Apache-2.0 (`LICENSE-Apache-2.0.txt`) | só o empacotamento |

Os 16 sons "FM VANTH" são de William Velásquez / VANTH.
