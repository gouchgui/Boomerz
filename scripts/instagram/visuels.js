#!/usr/bin/env node
/*
 * Boomerz · fabrique les visuels du carrousel Instagram (JPEG 1080 × 1350).
 * Un vrai navigateur (Playwright + Chromium) « photographie » les gabarits HTML de gabarit.js.
 *
 * Usage :
 *   node scripts/instagram/visuels.js              toutes les fiches nouvelles ou modifiées (brouillon ou publiée)
 *   node scripts/instagram/visuels.js 2026-12-09   une seule date (forcée)
 *   node scripts/instagram/visuels.js --tout       tout refaire
 * Résultat : insta/<date>/1.jpg … 6.jpg, plus insta/<date>/empreinte.txt.
 * Une fiche « bloque » n'a pas de visuels (son dossier est supprimé s'il existe).
 */
const fs = require("fs");
const path = require("path");
const { DOSSIER_IMAGES, toutesLesFiches, lireFiche, empreinte } = require("./commun");
const { carrousel } = require("./gabarit");

const VERSION = fs.readFileSync(path.join(__dirname, "gabarit.js"), "utf8");

async function main() {
  const args = process.argv.slice(2);
  const tout = args.includes("--tout");
  const dates = args.filter((a) => /^\d{4}-\d{2}-\d{2}$/.test(a));
  const fiches = dates.length ? dates.map((d) => { const f = lireFiche(d); if (!f) throw new Error(`Pas de fiche pour ${d}`); return f; }) : toutesLesFiches();

  const aFaire = [];
  for (const f of fiches) {
    const dossier = path.join(DOSSIER_IMAGES, f.date);
    if (f.statut === "bloque") {
      if (fs.existsSync(dossier)) { fs.rmSync(dossier, { recursive: true }); console.log(`${f.date} : fiche bloquée, visuels supprimés.`); }
      continue;
    }
    const e = empreinte(f, VERSION);
    const fichier = path.join(dossier, "empreinte.txt");
    const aJour = fs.existsSync(fichier) && fs.readFileSync(fichier, "utf8").trim() === e;
    if (aJour && !tout && !dates.length) continue;
    aFaire.push({ f, dossier, e });
  }
  if (!aFaire.length) { console.log("Visuels Instagram : rien à refaire."); return; }

  const { chromium } = require("playwright");
  const navigateur = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const page = await navigateur.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  try {
    for (const { f, dossier, e } of aFaire) {
      fs.rmSync(dossier, { recursive: true, force: true });
      fs.mkdirSync(dossier, { recursive: true });
      const pages = carrousel(f);
      for (let i = 0; i < pages.length; i++) {
        await page.setContent(pages[i], { waitUntil: "load" });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForFunction(() => document.body.dataset.pret === "1");
        await page.screenshot({ path: path.join(dossier, `${i + 1}.jpg`), type: "jpeg", quality: 88 });
      }
      fs.writeFileSync(path.join(dossier, "empreinte.txt"), e + "\n");
      console.log(`${f.date} : ${pages.length} visuels pour « ${f.mot} ».`);
    }
  } finally {
    await navigateur.close();
  }
}

main().catch((err) => { console.error(err.message || err); process.exit(1); });
