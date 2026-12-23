#!/usr/bin/env node
/*
 * Boomerz · publie le carrousel du jour sur Instagram (API officielle de Meta).
 * Lancé par .github/workflows/instagram.yml. Ne s'exécute pas sur l'ordinateur de Guillaume.
 *
 * Variables d'environnement :
 *   INSTAGRAM_TOKEN   jeton Meta (secret GitHub, jamais dans le code)
 *   INSTAGRAM_ID      identifiant du compte Instagram (facultatif : retrouvé avec le jeton sinon)
 *   MODE              "publier" (par défaut) ou "test" (tout vérifier, ne rien publier)
 *   DATE_FICHE        AAAA-MM-JJ (facultatif ; par défaut : le plus ancien mot du site pas encore sur Instagram)
 *   PLANIFIE          "oui" pour les déclenchements automatiques : créneau du matin (8 h – 17 h 59) et du soir (18 h – 23 h 59),
 *                     un post maximum par créneau. Les créneaux sont larges car GitHub lance souvent ses tâches avec des heures de retard.
 *   ATTENTE_MAX_MIN   minutes d'attente maximale des images en ligne (30 par défaut)
 *
 * Codes de sortie : 0 = publié, déjà publié ou rien à faire normalement ; 1 = problème (e-mail d'alerte).
 */
const fs = require("fs");
const { SITE, maintenantParis, lireFiche, toutesLesFiches, lireJournal, ecrireJournal, dateFr } = require("./commun");
const { NB_DIAPOS } = require("./gabarit");
const { legende } = require("./legende");

const HOTE = process.env.GRAPH_HOTE || "https://graph.facebook.com";
const VERSION = process.env.GRAPH_VERSION || "v25.0";
const TEST = (process.env.MODE || "publier") === "test";
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

const lignesResume = [];
function dire(texte) { console.log(texte); lignesResume.push(texte); }
function resume() {
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lignesResume.join("\n\n") + "\n");
}
function signalerPublication() { if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, "publie=oui\n"); }
function sortie(code, texte) { if (texte) dire(texte); resume(); process.exit(code); }

/* Appel à l'API Meta ; le jeton passe dans l'en-tête, jamais dans l'adresse (il n'apparaît pas dans les journaux). */
async function api(methode, chemin, params = {}) {
  const jeton = process.env.INSTAGRAM_TOKEN;
  if (!jeton) throw new Error("Le secret INSTAGRAM_TOKEN est absent (GitHub › Settings › Secrets and variables › Actions).");
  const url = new URL(chemin ? `${HOTE}/${VERSION}/${chemin}` : `${HOTE}/${VERSION}/`);
  const options = { method: methode, headers: { Authorization: `Bearer ${jeton}` } };
  if (methode === "GET") Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  else { options.headers["Content-Type"] = "application/x-www-form-urlencoded"; options.body = new URLSearchParams(params).toString(); }
  for (let essai = 1; ; essai++) {
    const r = await fetch(url, options);
    surveillerQuota(r.headers);
    const corps = await r.json().catch(() => ({}));
    if (r.ok && !corps.error) return corps;
    const e = corps.error || {};
    const passager = r.status >= 500 || e.is_transient || [1, 2, 4, 17, 341].includes(e.code);
    if (passager && essai < 3 && methode === "GET") { await pause(20000 * essai); continue; }
    throw new Error(`Meta a répondu ${r.status} sur ${chemin} : ${e.message || JSON.stringify(corps)}${e.code === 190 ? " (jeton invalide ou expiré)" : ""}`);
  }
}

/* Meta renvoie sa consommation (en %) dans des en-têtes : on ralentit avant d'atteindre la limite. */
let pauseQuota = 0;
function surveillerQuota(entetes) {
  let max = 0;
  for (const nom of ["x-app-usage", "x-business-use-case-usage"]) {
    const v = entetes.get(nom);
    if (!v) continue;
    const nombres = (v.match(/"(?:call_count|total_cputime|total_time)"\s*:\s*(\d+)/g) || []).map((x) => Number(x.split(":")[1]));
    max = Math.max(max, ...nombres, 0);
  }
  if (max >= 75) { pauseQuota = 60000; console.log(`Quota Meta utilisé à ${max} % : pause d'une minute entre les appels.`); }
}
async function ralentir() { if (pauseQuota) { await pause(pauseQuota); pauseQuota = 0; } }

async function compteInstagram() {
  if (process.env.INSTAGRAM_ID) {
    const c = await api("GET", process.env.INSTAGRAM_ID, { fields: "id,username" });
    return { id: c.id, username: c.username };
  }
  const r = await api("GET", "me/assigned_instagram_accounts", { fields: "id,username" });
  const c = (r.data || [])[0];
  if (!c) throw new Error("Le jeton ne donne accès à aucun compte Instagram : vérifie que le compte est bien choisi au moment de générer le jeton.");
  return { id: c.id, username: c.username };
}

async function imagesEnLigne(date, attenteMax) {
  const urls = Array.from({ length: NB_DIAPOS }, (_, i) => `${SITE}/insta/${date}/${i + 1}.jpg`);
  const fin = Date.now() + attenteMax * 60000;
  for (;;) {
    const etats = await Promise.all(urls.map(async (u) => {
      try { const r = await fetch(u, { method: "HEAD", cache: "no-store" }); return r.ok && /image\/jpeg/.test(r.headers.get("content-type") || ""); }
      catch { return false; }
    }));
    if (etats.every(Boolean)) return urls;
    const manque = urls.filter((_, i) => !etats[i]);
    if (Date.now() >= fin) throw new Error(`Images introuvables en ligne après ${attenteMax} min : ${manque.join(", ")}`);
    console.log(`${manque.length} image(s) pas encore en ligne, nouvel essai dans 2 min…`);
    await pause(120000);
  }
}

/* Attend que Meta ait fini de préparer les médias. Un seul appel pour tous à la fois, toutes les 20 s,
   pour ne pas épuiser le quota d'appels (cause des échecs « Application request limit reached »). */
async function attendreConteneurs(ids) {
  await pause(10000);
  for (let i = 0; i < 18; i++) {
    await ralentir();
    const r = await api("GET", "", { ids: ids.join(","), fields: "status_code,status" });
    const etats = ids.map((id) => (r[id] || {}).status_code);
    const refus = ids.find((id) => ["ERROR", "EXPIRED"].includes((r[id] || {}).status_code));
    if (refus) throw new Error(`Meta a refusé un média (${r[refus].status_code}) : ${r[refus].status || ""}`);
    if (etats.every((e) => e === "FINISHED")) return;
    await pause(20000);
  }
  throw new Error("Meta n'a pas fini de traiter les images après 6 minutes.");
}

/* Garde-fou anti-doublon : un post de moins de 20 h qui contient déjà le mot du jour. */
async function dejaSurInstagram(compteId, fiche) {
  const r = await api("GET", `${compteId}/media`, { fields: "id,caption,timestamp,permalink", limit: "5" });
  return (r.data || []).find((m) => (m.caption || "").includes(`« ${fiche.mot} »`) && Date.now() - new Date(m.timestamp).getTime() < 20 * 3600000);
}

/* Premier mot du site : tout ce qui a été publié depuis part sur Instagram, dans l'ordre. */
const DEBUT = "2026-11-10";

async function main() {
  const maintenant = maintenantParis();
  const journal = lireJournal();

  /* Deux créneaux par jour : le matin (8 h) et le soir (18 h), heure de Paris. */
  let creneau = null;
  if (process.env.PLANIFIE === "oui") {
    if (maintenant.heure >= 8 && maintenant.heure < 18) creneau = `${maintenant.date} matin`;
    else if (maintenant.heure >= 18) creneau = `${maintenant.date} soir`;
    else sortie(0, `Il est ${maintenant.heure} h à Paris : hors créneau, le prochain déclenchement publiera.`);
    if (Object.values(journal.publications).some((p) => p.creneau === creneau)) sortie(0, `Déjà un post sur le créneau « ${creneau} ».`);
  }

  /* Sans date imposée : le plus ancien mot publié sur le site et pas encore sur Instagram. */
  let date = process.env.DATE_FICHE;
  if (!date) {
    const enAttente = toutesLesFiches().filter((f) => f.statut === "publie" && f.date >= DEBUT && f.date <= maintenant.date && !journal.publications[f.date]);
    if (enAttente.length) {
      date = enAttente[0].date;
      if (enAttente.length > 1) console.log(`${enAttente.length} mots en attente de publication sur Instagram.`);
    } else {
      dire(`## Instagram · ${dateFr(maintenant.date)}`);
      const auj = lireFiche(maintenant.date);
      if (creneau && creneau.endsWith("soir")) sortie(0, "Instagram est à jour : rien à publier ce soir.");
      if (!auj) sortie(1, `Pas de fiche pour le ${maintenant.date} : rien n'est publié. La préparation de la veille a sans doute échoué.`);
      if (auj.statut === "bloque") sortie(0, `La fiche du jour (« ${auj.mot} ») est bloquée : rien n'est publié, comme prévu.`);
      if (auj.statut !== "publie") sortie(TEST ? 0 : 1, `La fiche du jour (« ${auj.mot} ») est encore en « ${auj.statut} » : rien n'est publié. La mise en ligne de la nuit a sans doute échoué.`);
      sortie(0, "Instagram est à jour : le mot du jour est déjà publié.");
    }
  }
  dire(`## Instagram · fiche du ${dateFr(date)}${TEST ? " · MODE TEST (rien ne sera publié)" : ""}`);

  if (journal.publications[date] && !TEST) sortie(0, `Déjà publié le ${date} : ${journal.publications[date].lien || journal.publications[date].id}.`);

  const fiche = lireFiche(date);
  if (!fiche) sortie(1, `Pas de fiche pour le ${date} (content/jours/${date}.json) : rien n'est publié. La préparation de la veille a sans doute échoué.`);
  if (fiche.statut === "bloque") sortie(0, `La fiche du ${date} (« ${fiche.mot} ») est bloquée : rien n'est publié, comme prévu.`);
  if (fiche.statut !== "publie") sortie(TEST ? 0 : 1, `La fiche du ${date} (« ${fiche.mot} ») est encore en « ${fiche.statut} » : rien n'est publié. La mise en ligne de la nuit a sans doute échoué.`);

  const texte = legende(fiche);
  dire(`**Mot :** ${fiche.mot}\n\n**Légende :**\n\n\`\`\`\n${texte}\n\`\`\``);

  const compte = await compteInstagram();
  dire(`**Compte Instagram :** @${compte.username} (identifiant ${compte.id}). Le jeton fonctionne.`);

  const urls = await imagesEnLigne(date, TEST ? 0 : Number(process.env.ATTENTE_MAX_MIN || 30));
  dire(`**Visuels en ligne :**\n\n${urls.map((u) => `<img src="${u}" width="216"> `).join("")}`);

  const existant = await dejaSurInstagram(compte.id, fiche);
  if (existant) {
    if (!TEST) { journal.publications[date] = { id: existant.id, lien: existant.permalink, mot: fiche.mot, publie_le: existant.timestamp, creneau: creneau || "manuel", note: "retrouvé sur Instagram" }; ecrireJournal(journal); signalerPublication(); }
    sortie(0, `Un post sur « ${fiche.mot} » existe déjà sur Instagram (${existant.permalink}) : pas de doublon.`);
  }

  if (TEST) sortie(0, "**Test réussi :** tout est prêt, rien n'a été publié.");

  const enfants = [];
  for (const u of urls) { await ralentir(); enfants.push((await api("POST", `${compte.id}/media`, { image_url: u, is_carousel_item: "true" })).id); }
  await attendreConteneurs(enfants);
  await ralentir();
  const carrousel = await api("POST", `${compte.id}/media`, { media_type: "CAROUSEL", children: enfants.join(","), caption: texte });
  await attendreConteneurs([carrousel.id]);
  await ralentir();
  let post;
  try {
    post = await api("POST", `${compte.id}/media_publish`, { creation_id: carrousel.id });
  } catch (err) {
    /* Meta répond parfois par une erreur alors que le post est bien parti : on vérifie avant de crier à l'échec. */
    console.log(`Réponse de Meta à la publication : ${err.message}. Vérification sur Instagram dans 2 minutes…`);
    await pause(120000);
    const retrouve = await dejaSurInstagram(compte.id, fiche).catch(() => null);
    if (!retrouve) throw err;
    journal.publications[date] = { id: retrouve.id, lien: retrouve.permalink, mot: fiche.mot, publie_le: retrouve.timestamp, creneau: creneau || "manuel", note: "publié malgré une réponse d'erreur de Meta" };
    ecrireJournal(journal);
    signalerPublication();
    sortie(0, `**Publié :** « ${fiche.mot} » ${retrouve.permalink} (Meta avait répondu par une erreur, mais le post est bien en ligne).`);
  }
  let lien = "";
  try { lien = (await api("GET", post.id, { fields: "permalink" })).permalink || ""; } catch { /* le lien est un bonus */ }

  journal.publications[date] = { id: post.id, lien, mot: fiche.mot, publie_le: new Date().toISOString(), creneau: creneau || "manuel" };
  ecrireJournal(journal);
  signalerPublication();
  sortie(0, `**Publié :** « ${fiche.mot} » ${lien}`);
}

main().catch((err) => sortie(1, `**Échec :** ${err.message || err}`));
