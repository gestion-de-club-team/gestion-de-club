// =============================================================
// tests/unitaires.test.js : tests UNITAIRES des fonctions utilitaires.
//
// Différence avec recette.js :
//   - recette.js teste l'API complète (il faut MongoDB + le serveur lancé) ;
//   - ici on teste chaque petite fonction SEULE, sans base de données.
//
// On utilise le module de test intégré à Node.js (node:test) :
//   test("description", () => { assert.equal(résultat, attendu); });
//
// Lancer :  npm run test:unitaires
// =============================================================
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

const { Validateur, nettoyerHtml, erreurHttp, estIdValide } = require("../utils/validation");
const { jetonAleatoire, creerLimiteur, echapperRegex } = require("../utils/outils");
const { enregistrerFichier } = require("../utils/fichiers");
const { droitsPourLeClient } = require("../utils/permissions");

// ---------------------------------------------------------------
// 1. validation.js
// ---------------------------------------------------------------
test("nettoyerHtml retire les balises et les scripts", () => {
  assert.equal(nettoyerHtml("<b>Bonjour</b> <script>alert(1)</script>monde"), "Bonjour monde");
});

test("texte : champ obligatoire vide → erreur", () => {
  const v = new Validateur({ titre: "   " });
  v.texte("titre");
  assert.equal(v.erreurs.titre, "Ce champ est obligatoire.");
});

test("texte : espaces nettoyés et longueur min / max", () => {
  const v = new Validateur({ a: "  Club   info  ", b: "x", c: "abcdef" });
  assert.equal(v.texte("a"), "Club info");
  v.texte("b", { min: 2 });
  v.texte("c", { max: 3 });
  assert.equal(v.erreurs.b, "Au moins 2 caractères.");
  assert.equal(v.erreurs.c, "3 caractères maximum.");
  assert.equal(v.erreurs.a, undefined);
});

test("texte : un objet au lieu d'un texte est refusé (injection)", () => {
  const v = new Validateur({ titre: { $gt: "" } });
  v.texte("titre");
  assert.equal(v.erreurs.titre, "Valeur invalide.");
});

test("nom : accepte les accents et tirets, refuse les chiffres", () => {
  const v = new Validateur({ ok: "Jean-Éric O'Neil", ko: "Yosra123" });
  v.nom("ok");
  v.nom("ko");
  assert.equal(v.erreurs.ok, undefined);
  assert.ok(v.erreurs.ko);
});

test("email : mis en minuscules, format vérifié", () => {
  const v = new Validateur({ bon: " Admin@Club.TEST ", mauvais: "pas-un-email" });
  assert.equal(v.email("bon"), "admin@club.test");
  v.email("mauvais");
  assert.equal(v.erreurs.mauvais, "Saisissez une adresse e-mail valide.");
});

test("telephone : facultatif, 8 à 15 chiffres", () => {
  const v = new Validateur({ bon: "+216 22 123 456", court: "123", lettres: "22abc456" });
  assert.equal(v.telephone("vide"), "");
  v.telephone("bon");
  v.telephone("court");
  v.telephone("lettres");
  assert.equal(v.erreurs.vide, undefined);
  assert.equal(v.erreurs.bon, undefined);
  assert.ok(v.erreurs.court);
  assert.ok(v.erreurs.lettres);
});

test("url : https seulement", () => {
  const v = new Validateur({ bon: "https://club.tn", http: "http://club.tn", rien: "abc" });
  v.url("bon");
  v.url("http");
  v.url("rien");
  assert.equal(v.erreurs.bon, undefined);
  assert.ok(v.erreurs.http);
  assert.ok(v.erreurs.rien);
});

test("date : date invalide et date dans le futur", () => {
  const demain = new Date(Date.now() + 86400000).toISOString();
  const v = new Validateur({ bad: "32/13/2020", futur: demain, ok: "2024-01-15" });
  v.date("bad");
  v.date("futur", { pasDansLeFutur: true });
  assert.ok(v.date("ok") instanceof Date);
  assert.equal(v.erreurs.bad, "Saisissez une date valide.");
  assert.equal(v.erreurs.futur, "La date ne peut pas être dans le futur.");
});

test("ordreDates : la fin doit être après le début (T-07)", () => {
  const v = new Validateur({});
  v.ordreDates("debut", new Date("2026-05-02"), "fin", new Date("2026-05-01"));
  assert.ok(v.erreurs.fin);
});

test("entier : nombre entier dans les bornes", () => {
  const v = new Validateur({ a: "10", b: "2.5", c: "99" });
  assert.equal(v.entier("a", { min: 1, max: 50 }), 10);
  v.entier("b");
  v.entier("c", { max: 50 });
  assert.equal(v.erreurs.b, "Saisissez un nombre entier.");
  assert.equal(v.erreurs.c, "Saisissez un nombre entre -Infinity et 50.");
});

test("choix : la valeur doit être dans la liste", () => {
  const v = new Validateur({ ok: "Master", ko: "Bac" });
  assert.equal(v.choix("ok", ["Licence", "Master"]), "Master");
  assert.equal(v.choix("ko", ["Licence", "Master"]), null);
  assert.ok(v.erreurs.ko);
});

test("liste : supprime les doublons, refuse les valeurs inconnues", () => {
  const v = new Validateur({ ok: ["a", "b", "a"], ko: ["a", "z"] });
  assert.deepEqual(v.liste("ok", ["a", "b"]), ["a", "b"]);
  v.liste("ko", ["a", "b"]);
  assert.ok(v.erreurs.ko);
});

test("caseCochee et booleen", () => {
  const v = new Validateur({ oui: "on", non: "false" });
  assert.equal(v.caseCochee("oui"), true);
  assert.equal(v.caseCochee("non"), false);
  assert.ok(v.erreurs.non);
  assert.equal(v.booleen("oui"), true);
  assert.equal(v.booleen("absent"), false);
});

test("motDePasse : 8 caractères, une lettre et un chiffre", () => {
  const v = new Validateur({ fort: "Club2026!", court: "a1", sansChiffre: "abcdefgh" });
  v.motDePasse("fort");
  v.motDePasse("court");
  v.motDePasse("sansChiffre");
  assert.equal(v.erreurs.fort, undefined);
  assert.ok(v.erreurs.court);
  assert.ok(v.erreurs.sansChiffre);
});

test("aDesErreurs et repondre renvoient un statut 400", () => {
  const v = new Validateur({});
  assert.equal(v.aDesErreurs(), false);
  v.texte("titre");
  assert.equal(v.aDesErreurs(), true);
  // Faux objet « res » d'Express pour vérifier la réponse
  const res = { status(c) { this.code = c; return this; }, json(d) { this.corps = d; return this; } };
  v.repondre(res);
  assert.equal(res.code, 400);
  assert.deepEqual(res.corps.erreurs, { titre: "Ce champ est obligatoire." });
});

test("erreurHttp crée une erreur avec un statut", () => {
  const e = erreurHttp(403, "Interdit", { champ: "x" });
  assert.equal(e.statut, 403);
  assert.equal(e.message, "Interdit");
  assert.deepEqual(e.erreurs, { champ: "x" });
});

test("estIdValide reconnaît un identifiant MongoDB", () => {
  assert.equal(estIdValide("65a1b2c3d4e5f60718293a4b"), true);
  assert.equal(estIdValide("123"), false);
  assert.equal(estIdValide(42), false);
});

// ---------------------------------------------------------------
// 2. outils.js
// ---------------------------------------------------------------
test("jetonAleatoire : hexadécimal, bonne longueur, jamais deux fois le même", () => {
  const a = jetonAleatoire();
  assert.match(a, /^[a-f0-9]{48}$/);
  assert.equal(jetonAleatoire(8).length, 16);
  assert.notEqual(a, jetonAleatoire());
});

test("creerLimiteur : bloque après N essais pour la même clé", () => {
  const depasse = creerLimiteur(3, 10);
  assert.equal(depasse("ip1"), false);
  assert.equal(depasse("ip1"), false);
  assert.equal(depasse("ip1"), false);
  assert.equal(depasse("ip1"), true); // 4e essai : bloqué
  assert.equal(depasse("ip2"), false); // une autre clé n'est pas touchée
});

test("echapperRegex : les caractères spéciaux sont échappés", () => {
  assert.equal(echapperRegex("a.b*c"), "a\\.b\\*c");
  assert.ok(new RegExp(echapperRegex("(test)")).test("(test)"));
});

// ---------------------------------------------------------------
// 3. fichiers.js : vérification du VRAI type de fichier (T-08)
// ---------------------------------------------------------------
const dossierTemp = fs.mkdtempSync(path.join(os.tmpdir(), "club-test-"));

test("enregistrerFichier accepte un vrai PDF et lui donne un nom aléatoire", () => {
  const file = { originalname: "mon cv.pdf", buffer: Buffer.from("%PDF-1.4 contenu"), size: 16 };
  const r = enregistrerFichier(file, ["pdf"], dossierTemp, "cv");
  assert.match(r.fichier, /^[a-f0-9]{32}\.pdf$/);
  assert.ok(fs.existsSync(path.join(dossierTemp, r.fichier)));
});

test("enregistrerFichier refuse un .exe renommé en .pdf", () => {
  const file = { originalname: "virus.pdf", buffer: Buffer.from("MZ\x90\x00"), size: 4 };
  assert.throws(() => enregistrerFichier(file, ["pdf"], dossierTemp, "cv"), (e) => e.statut === 400);
});

test.after(() => fs.rmSync(dossierTemp, { recursive: true, force: true }));

// ---------------------------------------------------------------
// 4. permissions.js : ce qu'on envoie au navigateur
// ---------------------------------------------------------------
test("droitsPourLeClient retire les fonctions (non envoyables en JSON)", () => {
  const droits = { administrer: true, peutGererDepartement: () => true, peutAiderDepartement: () => true, peutVoirDepartement: () => true, peutAnnoncerDepartement: () => true };
  assert.deepEqual(droitsPourLeClient(droits), { administrer: true });
});
