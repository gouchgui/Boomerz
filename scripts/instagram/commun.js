/* Boomerz · outils partagés par les scripts Instagram. */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const config = JSON.parse(fs.readFileSync(path.join(ROOT, "content", "config.json"), "utf8"));
const SITE = config.url_site.replace(/\/$/, "");
const SITE_COURT = SITE.replace(/^https?:\/\//, "");
const COMPTE = "@boomerz.67";
const DOSSIER_IMAGES = path.join(ROOT, "insta");          // insta/<date>/1.jpg … (copié dans dist/ par build.js)
const JOURNAL = path.join(ROOT, "content", "instagram.json");
const FUSEAU = config.fuseau || "Europe/Paris";

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const dateFr = (d) => { const [y, m, j] = d.split("-").map(Number); return `${j} ${MOIS[m - 1]} ${y}`; };

/* Date (AAAA-MM-JJ) et heure à Paris, changement d'heure compris. */
function maintenantParis(quand = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: FUSEAU, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(quand).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, heure: Number(p.hour), minute: Number(p.minute) };
}

function lireFiche(date) {
  const f = path.join(ROOT, "content", "jours", `${date}.json`);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null;
}

function toutesLesFiches() {
  const dir = path.join(ROOT, "content", "jours");
  return fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
}

function lireJournal() {
  return fs.existsSync(JOURNAL) ? JSON.parse(fs.readFileSync(JOURNAL, "utf8")) : { publications: {} };
}
function ecrireJournal(j) { fs.writeFileSync(JOURNAL, JSON.stringify(j, null, 2) + "\n"); }

/* Empreinte du contenu d'une fiche : sert à ne régénérer les visuels que si la fiche a changé. */
function empreinte(fiche, version) {
  const { statut, ...reste } = fiche;
  let h = 2166136261;
  for (const c of JSON.stringify(reste) + version) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16);
}

module.exports = { ROOT, SITE, SITE_COURT, COMPTE, DOSSIER_IMAGES, JOURNAL, dateFr, maintenantParis, lireFiche, toutesLesFiches, lireJournal, ecrireJournal, empreinte };
