#!/usr/bin/env node
/*
 * Boomerz · vérifie chaque semaine que le jeton Instagram marche encore.
 * Le jeton « utilisateur système » n'expire pas, mais il peut être révoqué (mot de passe changé,
 * appli supprimée…). En cas d'échec, le workflow ouvre un ticket et GitHub envoie un e-mail.
 */
const fs = require("fs");

const HOTE = process.env.GRAPH_HOTE || "https://graph.facebook.com";
const VERSION = process.env.GRAPH_VERSION || "v25.0";

async function main() {
  const jeton = process.env.INSTAGRAM_TOKEN;
  if (!jeton) throw new Error("Le secret INSTAGRAM_TOKEN est absent.");
  const h = { Authorization: `Bearer ${jeton}` };
  const chemin = process.env.INSTAGRAM_ID ? `${process.env.INSTAGRAM_ID}?fields=id,username` : "me/assigned_instagram_accounts?fields=id,username";
  const r = await fetch(`${HOTE}/${VERSION}/${chemin}`, { headers: h });
  const corps = await r.json().catch(() => ({}));
  if (!r.ok || corps.error) throw new Error(`Le jeton ne marche plus : ${(corps.error && corps.error.message) || r.status}`);
  const compte = corps.data ? corps.data[0] : corps;
  if (!compte) throw new Error("Le jeton marche, mais ne donne accès à aucun compte Instagram.");
  const lim = await fetch(`${HOTE}/${VERSION}/${compte.id}/content_publishing_limit?fields=quota_usage`, { headers: h }).then((x) => x.json()).catch(() => ({}));
  const texte = `Jeton OK : accès à @${compte.username} (identifiant ${compte.id}).${lim.data ? ` Publications par l'API sur 24 h : ${lim.data[0].quota_usage}.` : ""}`;
  console.log(texte);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, texte + "\n");
}

main().catch((e) => { console.error(e.message); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `**Échec :** ${e.message}\n`); process.exit(1); });
