/* Boomerz · légende du post Instagram (courte, avec une question et 5 à 8 hashtags). */
const { SITE_COURT } = require("./commun");

const ACCROCHES = [
  (m) => `Ton ado dit « ${m} » et tu ne comprends rien ? On t'explique 👇`,
  (m) => `« ${m} » : tu l'as entendu sans oser demander ? 🤔`,
  (m) => `Aujourd'hui, on décode « ${m} » pour les boomers 🧓📱`,
  (m) => `Si quelqu'un te dit « ${m} », voilà ce que ça veut dire 👀`,
];
const QUESTIONS = [
  "Tes enfants l'ont déjà dit ?",
  "Tu l'avais déjà entendu, toi ?",
  "Et toi, tu disais quoi à leur âge ?",
  "Tu vas oser le placer au prochain repas de famille ?",
  "Ça te parle, ou c'est du chinois ?",
];

function variante(liste, cle) {
  let h = 0; for (const c of cle) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return liste[h % liste.length];
}

function hashtagDuMot(fiche) {
  const t = fiche.mot.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]/g, "").toLowerCase();
  return t.length >= 2 && !/^\d+$/.test(t) ? `#${t}` : null;
}

function legende(fiche) {
  const tags = [hashtagDuMot(fiche), "#genz", "#boomer", "#argot", "#expression", "#motdujour", "#parents", "#langagedesjeunes"]
    .filter(Boolean).slice(0, 8);
  return [
    variante(ACCROCHES, fiche.date)(fiche.mot),
    "",
    `👉 ${fiche.definition_courte}.`,
    "",
    `Fiche complète (origine, mème, générations, quiz) : lien en bio, ${SITE_COURT}`,
    "",
    variante(QUESTIONS, fiche.slug) + " Dis-le en commentaire 👇",
    "",
    tags.join(" "),
  ].join("\n");
}

module.exports = { legende };
