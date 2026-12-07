// =============================================================
// outils.test.js : tests unitaires des fonctions de outils.js
// Lancer :  npm test   (dans le dossier frontend)
// =============================================================
import test from "node:test";
import assert from "node:assert/strict";
import {
  formatDate,
  formatDateCourte,
  formatHeure,
  formatDateHeure,
  jourEtMois,
  versChampDateHeure,
  versChampDate,
  estPasse,
  initiales,
  STATUTS_TACHE,
} from "./outils.js";

const date = new Date(2026, 2, 5, 14, 30); // 5 mars 2026 à 14h30

test("formatDate : date longue en français, « — » si vide", () => {
  assert.equal(formatDate(null), "—");
  assert.match(formatDate(date), /5 mars 2026/);
  assert.match(formatDate(date), /jeudi/);
  assert.doesNotMatch(formatDate(date, false), /jeudi/);
});

test("formatDateCourte : jj/mm/aaaa", () => {
  assert.equal(formatDateCourte(date), "05/03/2026");
  assert.equal(formatDateCourte(""), "—");
});

test("formatHeure et formatDateHeure", () => {
  assert.equal(formatHeure(date), "14:30");
  assert.equal(formatDateHeure(date), "05/03/2026 à 14:30");
  assert.equal(formatDateHeure(null), "—");
});

test("jourEtMois : pour l'étiquette des événements", () => {
  assert.deepEqual(jourEtMois(date), { jour: "05", mois: "MARS" });
});

test("versChampDateHeure / versChampDate : format des <input>", () => {
  assert.equal(versChampDateHeure(date), "2026-03-05T14:30");
  assert.equal(versChampDate(date), "2026-03-05");
  assert.equal(versChampDateHeure(null), "");
});

test("estPasse", () => {
  assert.equal(estPasse("2000-01-01"), true);
  assert.equal(estPasse(Date.now() + 100000), false);
});

test("initiales", () => {
  assert.equal(initiales("yosra", "ftiss"), "YF");
  assert.equal(initiales(), "");
});

test("les libellés existent pour chaque statut de tâche", () => {
  assert.equal(Object.keys(STATUTS_TACHE).length, 6);
  assert.equal(STATUTS_TACHE.a_faire, "À faire");
});
