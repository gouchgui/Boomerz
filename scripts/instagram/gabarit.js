/*
 * Boomerz · gabarits HTML des visuels Instagram (carrousel 1080 × 1350).
 * Chaque fonction reçoit une fiche (content/jours/<date>.json) et renvoie une page HTML.
 * Couleurs et typographie reprises de assets/style.css.
 */
const { COMPTE, SITE_COURT, dateFr } = require("./commun");

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const RARETES = { commune: "Commune", rare: "Rare", epique: "Épique", legendaire: "Légendaire" };
const COULEURS = { commune: "#8E8E93", rare: "#0071E3", epique: "#7B3FE4", legendaire: "#C98A00" };

const CSS = `
:root{--ink:#1D1D1F;--ink2:#424245;--muted:#6E6E73;--line:#D2D2D7;--soft:#F5F5F7;--blue:#0071E3;--orange:#BF4800;--purple:#7B3FE4;
--font:Inter,"SF Pro Display",-apple-system,"Helvetica Neue",Arial,"Noto Color Emoji",sans-serif}
*{box-sizing:border-box}
html,body{margin:0;width:1080px;height:1350px;overflow:hidden}
body{font-family:var(--font);color:var(--ink);background:#fff;-webkit-font-smoothing:antialiased;font-feature-settings:"ss01","cv11"}
.page{width:1080px;height:1350px;padding:72px 84px 64px;display:flex;flex-direction:column}
.soft{background:var(--soft)} .noir{background:var(--ink);color:#fff}
header{display:flex;justify-content:space-between;align-items:center;font-size:30px}
.logo{display:flex;align-items:center;gap:16px;font-weight:800;letter-spacing:-.03em;font-size:38px}
.logo i{width:56px;height:56px;border-radius:14px;background:var(--ink);color:#fff;display:flex;align-items:center;justify-content:center;font-style:normal;font-weight:900;font-size:36px}
.noir .logo i{background:#fff;color:var(--ink)}
.compteur{color:var(--muted);font-weight:600}
.noir .compteur{color:#A1A1A6}
main{flex:1;min-height:0;margin:28px 0;display:flex;flex-direction:column;justify-content:center;overflow:hidden}
footer{display:flex;justify-content:space-between;align-items:center;font-size:28px;color:var(--muted);font-weight:500}
.noir footer{color:#A1A1A6}
.surtitre{margin:0 0 28px;font-size:40px;font-weight:700;color:var(--orange);letter-spacing:-.01em}
.noir .surtitre{color:#FF9F45}
h1{margin:0;font-weight:800;letter-spacing:-.045em;line-height:.95}
.pill{display:inline-block;color:#fff;font-weight:700;font-size:26px;letter-spacing:.08em;text-transform:uppercase;padding:10px 24px;border-radius:980px}
.glisse{color:var(--blue);font-weight:700}
.carte{background:#fff;border-radius:36px;padding:44px 48px;box-shadow:0 30px 60px rgba(0,0,0,.08)}
.titre{margin:0 0 18px;font-size:26px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
`;

/* Réduit la taille du texte des éléments [data-fit] jusqu'à ce que tout tienne dans <main>. */
const AJUSTE = `<script>
(function(){
  const m=document.querySelector('main'); const els=[...document.querySelectorAll('[data-fit]')];
  let k=1; const base=els.map(e=>parseFloat(getComputedStyle(e).fontSize));
  while(m.scrollHeight>m.clientHeight+1 && k>0.4){k-=0.03; els.forEach((e,i)=>e.style.fontSize=(base[i]*k)+'px');}
  document.body.dataset.pret='1';
})();
</script>`;

function cadre(j, n, total, corps, { fond = "", pied } = {}) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${CSS}</style></head><body>
<div class="page ${fond}">
<header><div class="logo"><i>B</i>Boomerz</div><div class="compteur">${n}/${total}</div></header>
<main>${corps}</main>
<footer>${pied || `<span>${esc(SITE_COURT)}</span><span>${esc(COMPTE)}</span>`}</footer>
</div>${AJUSTE}</body></html>`;
}

/* 1 · Le mot en grand */
function couverture(j, n, t) {
  const c = COULEURS[j.rarete];
  const taille = j.mot.length <= 6 ? 210 : j.mot.length <= 10 ? 170 : 130;
  return cadre(j, n, t, `
<p class="surtitre">Mot du jour · ${esc(dateFr(j.date))}</p>
<h1 data-fit style="font-size:${taille}px">${esc(j.mot)}</h1>
<p data-fit style="margin:36px 0 0;font-size:72px;font-weight:700;letter-spacing:-.03em;color:var(--ink2)">Ça veut dire quoi&nbsp;?</p>
<p data-fit style="margin:40px 0 0;font-size:34px;color:var(--muted)">${esc(j.prononciation || "")}${j.nature ? ` · ${esc(j.nature)}` : ""}</p>
<div style="margin-top:44px"><span class="pill" style="background:${c}">${RARETES[j.rarete]}</span></div>`,
    { fond: "soft", pied: `<span>${esc(COMPTE)}</span><span class="glisse">Glisse pour savoir →</span>` });
}

/* 2 · La définition */
function definition(j, n, t) {
  return cadre(j, n, t, `
<p class="surtitre">« ${esc(j.mot)} », ça veut dire…</p>
<p data-fit style="margin:0;font-size:74px;font-weight:800;letter-spacing:-.035em;line-height:1.05">${esc(j.definition_courte)}.</p>
<p data-fit style="margin:48px 0 0;font-size:38px;line-height:1.4;color:var(--ink2)">${esc(j.definition)}</p>`);
}

/* 3 · L'exemple et la traduction boomer */
function exemple(j, n, t) {
  return cadre(j, n, t, `
<p class="surtitre">En vrai, ça donne quoi ?</p>
<div class="carte"><p class="titre">Dans la bouche d'un ado</p>
<p data-fit style="margin:0;font-size:50px;font-weight:600;font-style:italic;line-height:1.25;letter-spacing:-.02em">« ${esc(j.exemple)} »</p></div>
<div class="carte" style="margin-top:36px;background:var(--ink);color:#fff"><p class="titre" style="color:#A1A1A6">Traduction boomer</p>
<p data-fit style="margin:0;font-size:50px;font-weight:700;line-height:1.25;letter-spacing:-.02em">${esc(j.traduction_boomer)}</p></div>`,
    { fond: "soft" });
}

/* 4 · Comment chaque époque disait la même chose */
function generations(j, n, t) {
  const lignes = j.generations.map((g, i) => {
    const dernier = i === j.generations.length - 1;
    return `<div style="display:flex;gap:32px;padding:22px 0;border-top:2px solid var(--line);align-items:baseline">
<div data-fit style="flex:none;width:230px;font-size:30px;font-weight:700;color:${dernier ? "var(--orange)" : "var(--purple)"};letter-spacing:.02em">${esc(g.epoque)}</div>
<div style="flex:1"><div data-fit style="font-size:42px;font-weight:800;letter-spacing:-.025em;line-height:1.15">${esc(g.dit)}</div>
<div data-fit style="font-size:27px;color:var(--muted);margin-top:6px;line-height:1.3">${esc(g.incarne)}</div></div></div>`;
  }).join("");
  return cadre(j, n, t, `
<p class="surtitre">Avant, on disait…</p>
<div>${lignes}</div>`);
}

/* 5 · Le Trendle du jour, en devinette (réponse sur le site) */
function trendle(j, n, t) {
  const lettres = [...j.trendle.reponse].map(() => `<span style="width:96px;height:112px;border-radius:18px;border:4px solid #48484A;display:inline-block"></span>`).join("");
  const indices = j.trendle.indices.slice(1, 4).map((x, i) => `<li data-fit style="font-size:38px;line-height:1.35;margin-top:${i ? 26 : 0}px;padding-left:12px">${esc(x)}</li>`).join("");
  return cadre(j, n, t, `
<p class="surtitre">Trendle du jour</p>
<p data-fit style="margin:0;font-size:84px;font-weight:800;letter-spacing:-.04em;line-height:1">Devine ce mot&nbsp;:</p>
<div style="display:flex;gap:16px;flex-wrap:wrap;margin:48px 0 52px">${lettres}</div>
<ol style="margin:0;padding-left:44px;color:#E5E5EA">${indices}</ol>
<p data-fit style="margin:56px 0 0;font-size:40px;font-weight:700;color:#FF9F45">Réponse et 5 indices sur ${esc(SITE_COURT)}</p>`,
    { fond: "noir" });
}

/* 6 · Renvoi vers la fiche complète */
function fin(j, n, t) {
  const points = ["D'où vient le mot, et qui l'a lancé", "Le mème d'origine", "Sa généalogie sur cinq générations", "Le quiz et le Trendle du jour"];
  return cadre(j, n, t, `
<p class="surtitre">Tu veux tout savoir ?</p>
<h1 data-fit style="font-size:112px">Fiche complète sur ${esc(SITE_COURT)}</h1>
<ul style="margin:48px 0 0;padding:0;list-style:none">${points.map((p) => `<li data-fit style="font-size:40px;font-weight:600;padding:14px 0;color:var(--ink2)"><span style="color:var(--purple)">✓</span>&nbsp; ${esc(p)}</li>`).join("")}</ul>
<p data-fit style="margin:52px 0 0;font-size:44px;font-weight:800;color:var(--blue)">Lien en bio 👆</p>
<p data-fit style="margin:16px 0 0;font-size:34px;color:var(--muted)">Un nouveau mot chaque matin à 8 h. Abonne-toi, et tu captes.</p>`,
    { fond: "soft" });
}

const DIAPOS = [couverture, definition, exemple, generations, trendle, fin];

/* Renvoie la liste des pages HTML du carrousel. */
function carrousel(j) {
  return DIAPOS.map((f, i) => f(j, i + 1, DIAPOS.length));
}

module.exports = { carrousel, NB_DIAPOS: DIAPOS.length };
