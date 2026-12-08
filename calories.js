/* Calories et macros : compteur de calories, besoin par jour et carnet de la semaine.
   Données : CIQUAL (calories-data.js), table Ciqual 2025 de l'Anses, valeurs pour 100 g.
   Chaque aliment : [nom, groupe, kcal, protéines, glucides, lipides, sucres, fibres, AG saturés, sel, alcool]. */
var CLES = ["kcal", "p", "g", "l", "su", "fi", "ags", "sel", "alc"];
// Repères d'un adulte pour une journée (étiquetage européen, règlement UE 1169/2011)
var REPERES = { kcal: 2000, p: 50, g: 260, l: 70, su: 90, ags: 20, sel: 6 };
var recette = []; // {nom, g (poids en grammes), v: {kcal, p, g, l, su, fi, ags, sel, alc} pour 100 g}
var CLE_REPAS = "calories-repas-en-cours";
function repasChange() { stocker(CLE_REPAS, recette); } // le repas en cours reste sur l'appareil
function repasPropre(x) { // repas en cours relu de la mémoire : on ne garde que des valeurs simples
  if (!Array.isArray(x)) return [];
  return x.filter(function (a) { return a && typeof a.nom === "string" && a.v && typeof a.v === "object"; }).slice(0, 100).map(function (a) {
    var v = {}; CLES.forEach(function (k) { v[k] = +a.v[k] || 0; });
    return { nom: a.nom.slice(0, 120), g: Math.max(0, +a.g || 0), v: v };
  });
}

function el(id) { return document.getElementById(id); }
function sansAccent(s) { return s.toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/[̀-ͯ]/g, ""); }
function nb(x, dec) { return x.toLocaleString("fr-FR", { maximumFractionDigits: dec, minimumFractionDigits: 0 }); }
function echappe(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
function versV(a) { var v = {}; CLES.forEach(function (k, i) { v[k] = a[2 + i]; }); return v; }

/* ---------- Recherche dans les 3 300 aliments ---------- */
var NOMS = CIQUAL.aliments.map(function (a) { return sansAccent(a[0]); });
var GROUPES = CIQUAL.groupes.map(sansAccent);

function chercher() {
  var q = sansAccent(el("cherche").value.trim());
  var zone = el("resultats");
  if (q.length < 2) { zone.innerHTML = ""; return; }
  var mots = q.split(/[\s,']+/).filter(Boolean);
  var trouves = [];
  CIQUAL.aliments.forEach(function (a, i) {
    var n = NOMS[i], g = GROUPES[a[1]], score = 0;
    for (var k = 0; k < mots.length; k++) {
      var m = mots[k], pos = n.indexOf(m);
      if (pos === -1) {
        if (g.indexOf(m) === -1) return; // le mot peut aussi être le groupe : « dessert », « soupe »…
        continue;
      }
      if (pos === 0) score += 4; else if (/[^a-z0-9]/.test(n.charAt(pos - 1))) score += 2;
    }
    if (/cru|nature|aliment moyen/.test(n)) score += 1; // les produits de base d'abord
    trouves.push({ i: i, score: score - n.length / 100 });
  });
  trouves.sort(function (a, b) { return b.score - a.score; });
  var total = trouves.length;
  trouves = trouves.slice(0, 12);
  if (!total) {
    zone.innerHTML = '<p class="small">Rien trouvé. Essaie un autre mot (ex. « poulet », « tarte », « crème ») ou ajoute la denrée toi-même avec l\'étiquette (en bas de la page).</p>';
    return;
  }
  zone.innerHTML = trouves.map(function (t) {
    var a = CIQUAL.aliments[t.i];
    return '<button type="button" class="cal-choix" data-i="' + t.i + '">' +
      '<span class="cal-choix-nom">' + echappe(a[0]) + '</span>' +
      '<span class="small">' + echappe(CIQUAL.groupes[a[1]]) + " · <strong>" + nb(a[2], 0) + " kcal</strong> / 100 g · P " +
        nb(a[3] || 0, 1) + " · G " + nb(a[4] || 0, 1) + " · L " + nb(a[5] || 0, 1) + "</span></button>";
  }).join("") + (total > 12 ? '<p class="small">' + nb(total, 0) + " aliments trouvés : ajoute un mot pour préciser (ex. « poulet rôti »).</p>" : "");
}

function ajouter(nom, g, v) {
  recette.push({ nom: nom, g: g, v: v });
  afficher(); repasChange();
  var champs = document.querySelectorAll("#lignes input");
  if (champs.length) { champs[champs.length - 1].focus(); champs[champs.length - 1].select(); }
}

/* ---------- Calculs et affichage ---------- */
function calcul(x) {
  var c = {}, k = x.g / 100;
  CLES.forEach(function (cle) { c[cle] = (x.v[cle] || 0) * k; });
  return c;
}
function totaux() {
  var t = { poids: 0 };
  CLES.forEach(function (k) { t[k] = 0; });
  recette.forEach(function (x) { var c = calcul(x); t.poids += x.g; CLES.forEach(function (k) { t[k] += c[k]; }); });
  return t;
}
function ligneTotal(t) {
  return recette.length ? "<tr><th>Total</th><th>" + nb(t.poids, 0) + " g</th><th>" + nb(t.kcal, 0) + "</th><th>" + nb(t.p, 1) +
    "</th><th>" + nb(t.g, 1) + "</th><th>" + nb(t.l, 1) + "</th><th></th></tr>" : "";
}

function afficher() {
  el("lignes").innerHTML = recette.map(function (x, i) {
    var c = calcul(x);
    return "<tr><td>" + echappe(x.nom) + "</td>" +
      '<td><input type="number" min="0" step="any" inputmode="decimal" value="' + x.g + '" data-i="' + i + '" aria-label="Poids de ' + echappe(x.nom) + ' en grammes"></td>' +
      "<td>" + nb(c.kcal, 0) + "</td><td>" + nb(c.p, 1) + "</td><td>" + nb(c.g, 1) + "</td><td>" + nb(c.l, 1) + "</td>" +
      '<td><button type="button" class="cal-suppr" data-i="' + i + '" aria-label="Retirer ' + echappe(x.nom) + '">✕</button></td></tr>';
  }).join("");
  el("vide").hidden = recette.length > 0;
  el("form-carnet").hidden = recette.length === 0;
  var t = totaux();
  el("total").innerHTML = ligneTotal(t);
  bilan(t);
}

function bilan(tot) {
  var zone = el("bilan");
  if (!recette.length || tot.kcal <= 0) { zone.innerHTML = ""; return; }
  var n = 1; // les poids saisis sont ceux du repas
  var por = {}; Object.keys(tot).forEach(function (k) { por[k] = tot[k] / n; });
  // Part de l'énergie apportée par chaque nutriment (4, 4, 9 et 7 kcal par gramme)
  var e = { p: tot.p * 4, g: tot.g * 4, l: tot.l * 9, a: tot.alc * 7 }, eT = e.p + e.g + e.l + e.a || 1;
  var pc = { p: Math.round(e.p / eT * 100), g: Math.round(e.g / eT * 100), a: Math.round(e.a / eT * 100) };
  pc.l = 100 - pc.p - pc.g - pc.a;
  var R = besoinPerso ? { kcal: besoinPerso, p: besoinPerso * 0.15 / 4, g: besoinPerso * 0.50 / 4, l: besoinPerso * 0.35 / 9,
                          su: REPERES.su, ags: besoinPerso * 0.12 / 9, sel: REPERES.sel } : REPERES;
  var de = besoinPerso ? " de ton besoin du jour" : " des repères du jour";
  function rep(v, r) { return Math.round(v / r * 100) + " %" + de; }

  zone.innerHTML =
    '<div class="card cal-bilan">' +
      '<h3>Pour ce repas <span class="small">(' + nb(por.poids, 0) + " g)</span></h3>" +
      '<div class="infos">' +
        info("Énergie", nb(por.kcal, 0) + " kcal", nb(por.kcal * 4.184, 0) + " kJ · " + rep(por.kcal, R.kcal)) +
        info("Protides", nb(por.p, 1) + " g", rep(por.p, R.p)) +
        info("Glucides", nb(por.g, 1) + " g", "dont sucres " + nb(por.su, 1) + " g · " + rep(por.g, R.g)) +
        info("Lipides", nb(por.l, 1) + " g", "dont saturés " + nb(por.ags, 1) + " g · " + rep(por.l, R.l)) +
        info("Fibres", nb(por.fi, 1) + " g", "repère : 30 g par jour") +
        info("Sel", nb(por.sel, 2) + " g", "repère : moins de 5 g par jour") +
      "</div>" +
      "<h3>D'où vient l'énergie ?</h3>" +
      '<div class="cal-barre" role="img" aria-label="Protides ' + pc.p + ' %, glucides ' + pc.g + ' %, lipides ' + pc.l + ' %' + (pc.a ? ", alcool " + pc.a + " %" : "") + '">' +
        barre("p", pc.p) + barre("g", pc.g) + barre("l", pc.l) + barre("a", pc.a) +
      "</div>" +
      '<p class="cal-legende"><span><span class="pt p"></span> Protides ' + pc.p + ' %</span><span><span class="pt g"></span> Glucides ' + pc.g +
        ' %</span><span><span class="pt l"></span> Lipides ' + pc.l + " %</span>" + (pc.a ? '<span><span class="pt a"></span> Alcool ' + pc.a + " %</span>" : "") + "</p>" +
      '<p class="small">' + (tot.poids > 0 ? nb(tot.kcal / tot.poids * 100, 0) + " kcal pour 100 g de préparation. " : "") +
        "</p>" +
    "</div>";
}
function info(t, v, s) {
  return '<div class="info"><span class="info-label">' + t + '</span><span class="info-val">' + v + '</span><span class="small">' + s + "</span></div>";
}
function barre(c, v) { return v > 0 ? '<span class="' + c + '" style="width:' + v + '%">' + (v >= 8 ? v + " %" : "") + "</span>" : ""; }

/* ---------- Événements ---------- */
el("cherche").addEventListener("input", chercher);
el("resultats").addEventListener("click", function (e) {
  var b = e.target.closest(".cal-choix");
  if (!b) return;
  var a = CIQUAL.aliments[+b.dataset.i];
  ajouter(a[0], 100, versV(a));
  el("cherche").value = ""; el("resultats").innerHTML = "";
});
el("lignes").addEventListener("input", function (e) {
  if (e.target.tagName !== "INPUT") return;
  var x = recette[+e.target.dataset.i];
  x.g = Math.max(0, parseFloat(String(e.target.value).replace(",", ".")) || 0);
  // Mettre à jour la ligne et les totaux sans reconstruire le champ en cours de saisie
  var tr = e.target.closest("tr"), c = calcul(x);
  tr.cells[2].textContent = nb(c.kcal, 0); tr.cells[3].textContent = nb(c.p, 1);
  tr.cells[4].textContent = nb(c.g, 1); tr.cells[5].textContent = nb(c.l, 1);
  var t = totaux();
  el("total").innerHTML = ligneTotal(t);
  bilan(t);
  repasChange();
});
el("lignes").addEventListener("click", function (e) {
  var b = e.target.closest(".cal-suppr");
  if (!b) return;
  recette.splice(+b.dataset.i, 1);
  afficher(); repasChange();
});
el("vider").addEventListener("click", function () {
  if (recette.length && !confirm("Effacer tout le repas ?")) return;
  recette = []; afficher(); repasChange();
});
el("imprimer").addEventListener("click", function () { window.print(); });
el("form-perso").addEventListener("submit", function (e) {
  e.preventDefault();
  var f = e.target;
  function v(n) { return Math.max(0, parseFloat(String(f[n].value).replace(",", ".")) || 0); }
  ajouter(f.nom.value.trim() || "Denrée", v("g"), { kcal: v("kcal"), p: v("p"), g: v("gl"), l: v("l"), su: 0, fi: 0, ags: 0, sel: 0, alc: 0 });
  f.reset();
});

/* ---------- Besoin énergétique journalier ----------
   Métabolisme de base (MB, en MJ/jour) :
   - 18 ans et plus : formule de Black et al. (1996), utilisée par l'Anses
       homme 1,083 × P^0,48 × T^0,50 × A^-0,13 ; femme 0,963 × P^0,48 × T^0,50 × A^-0,13
   - 10 à 17 ans : formule de Schofield (1985) avec poids et taille
       garçon 0,068 P + 0,574 T + 2,157 ; fille 0,035 P + 1,948 T + 0,837
   (P en kg, T en m, A en années). Besoin = MB × niveau d'activité physique (NAP). */
var besoinPerso = null; // kcal par jour, si l'élève a fait le calcul (gardé sur le téléphone, voir le carnet)

el("form-besoin").addEventListener("submit", function (e) {
  e.preventDefault();
  calculerBesoin(true);
});
function calculerBesoin(garder) {
  var f = el("form-besoin"), mb = mbFormulaire();
  if (!mb) return;
  var besoin = mb * parseFloat(f.nap.value);
  if (garder) {
    garderBesoin(besoin, parseFloat(String(f.poids.value).replace(",", ".")), false);
    stocker(CLE_BESOIN, historique);
    stocker(CLE_PROFIL, { sexe: f.sexe.value, age: f.age.value, poids: f.poids.value, taille: f.taille.value, nap: f.nap.value });
  } else if (!besoinPerso) besoinPerso = Math.round(besoin);
  afficherBesoin(); afficher(); afficherCarnet();
}
function mbFormulaire() { // métabolisme de base (kcal) d'après les cases, ou null si elles ne sont pas remplies
  var f = el("form-besoin");
  var age = parseFloat(f.age.value), P = parseFloat(String(f.poids.value).replace(",", ".")),
      T = parseFloat(f.taille.value) / 100, h = f.sexe.value === "h";
  if (!(age > 0 && P > 0 && T > 0)) return null;
  var mbMJ = age >= 18
    ? (h ? 1.083 : 0.963) * Math.pow(P, 0.48) * Math.pow(T, 0.5) * Math.pow(age, -0.13)
    : (h ? 0.068 * P + 0.574 * T + 2.157 : 0.035 * P + 1.948 * T + 0.837);
  return mbMJ * 1000 / 4.184;
}
function afficherBesoin() { // affiche le besoin gardé (le plus récent : calculé ou entré à la main)
  var besoin = besoinPerso, mb = mbFormulaire();
  if (!besoin) { el("resultat-besoin").innerHTML = ""; return; }
  var dernier = historique[historique.length - 1], manuel = !!(dernier && dernier.manuel);
  el("form-besoin-manuel").kcal.value = Math.round(besoin);
  function arr(x) { return Math.round(x / 10) * 10; }
  el("resultat-besoin").innerHTML =
    '<div class="card cal-bilan">' +
      "<h3>Ton besoin : " + (manuel ? nb(Math.round(besoin), 0) + " kcal par jour (entré à la main)" : "environ " + nb(arr(besoin), 0) + " kcal par jour") + "</h3>" +
      '<div class="infos">' +
        info("Énergie par jour", nb(manuel ? Math.round(besoin) : arr(besoin), 0) + " kcal", nb(Math.round(besoin * 4.184 / 10) * 10, 0) + " kJ") +
        (mb ? info("Au repos (métabolisme de base)", nb(arr(mb), 0) + " kcal", nb(Math.round(mb * 4.184 / 10) * 10, 0) + " kJ") : "") +
      "</div>" +
      "<h3>Répartition conseillée</h3>" +
      '<div class="infos">' +
        info("Protides (15 %)", nb(Math.round(besoin * 0.15 / 4), 0) + " g", nb(arr(besoin * 0.15), 0) + " kcal") +
        info("Glucides (50 %)", nb(Math.round(besoin * 0.50 / 4), 0) + " g", nb(arr(besoin * 0.50), 0) + " kcal") +
        info("Lipides (35 %)", nb(Math.round(besoin * 0.35 / 9), 0) + " g", nb(arr(besoin * 0.35), 0) + " kcal") +
      "</div>" +
      '<p class="small">Repas conseillés : petit-déjeuner 25 % (' + nb(arr(besoin * 0.25), 0) + " kcal), déjeuner 35 % (" +
        nb(arr(besoin * 0.35), 0) + " kcal), goûter 10 % (" + nb(arr(besoin * 0.10), 0) + " kcal), dîner 30 % (" + nb(arr(besoin * 0.30), 0) + " kcal).</p>" +
      '<p class="small">' + (manuel ? "" : "C'est une estimation : le besoin réel varie d'une personne à l'autre. ") + "Ton besoin est gardé sur ce téléphone : ta recette et ton carnet y sont comparés.</p>" +
      htmlHistorique() +
      '<p><button type="button" class="btn btn-light" id="besoin-oublier">Oublier mon besoin</button></p>' +
    "</div>";
}
function garderBesoin(kcal, poids, manuel) { // nouveau besoin à partir d'aujourd'hui
  var auj = isoJour(new Date()), x = { d: auj, kcal: Math.round(kcal), poids: poids > 0 ? poids : null };
  if (manuel) x.manuel = true;
  historique = historique.filter(function (h) { return h.d !== auj; });
  historique.push(x);
  historique.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
  besoinPerso = x.kcal;
}
el("form-besoin-manuel").addEventListener("submit", function (e) {
  e.preventDefault();
  var k = parseFloat(e.target.kcal.value);
  if (!(k >= 800 && k <= 6000)) return;
  garderBesoin(k, parseFloat(String(el("form-besoin").poids.value).replace(",", ".")), true);
  stocker(CLE_BESOIN, historique);
  afficherBesoin(); afficher(); afficherCarnet();
});
el("resultat-besoin").addEventListener("click", function (e) {
  if (!e.target.closest("#besoin-oublier")) return;
  try { localStorage.removeItem(CLE_BESOIN); localStorage.removeItem(CLE_PROFIL); } catch (err) {}
  besoinPerso = null; historique = []; el("resultat-besoin").innerHTML = ""; el("form-besoin").reset();
  afficher(); afficherCarnet();
});

/* ---------- Carnet : ce que j'ai mangé, jour par jour, et somme de la semaine ----------
   Gardé uniquement sur le téléphone (localStorage), toujours dans un try/catch. */
var CLE_CARNET = "calories-carnet", CLE_BESOIN = "calories-besoin-historique", CLE_PROFIL = "calories-besoin-profil";
// Reprendre une seule fois les données de l'ancienne page « Calories » du site CAP Cuisine (même adresse github.io)
(function () {
  try {
    [["cap-cuisine-carnet-calories", CLE_CARNET], ["cap-cuisine-besoin-historique", CLE_BESOIN], ["cap-cuisine-besoin-profil", CLE_PROFIL]].forEach(function (c) {
      var ancien = localStorage.getItem(c[0]);
      if (ancien !== null && localStorage.getItem(c[1]) === null) localStorage.setItem(c[1], ancien);
    });
  } catch (e) {}
})();
var JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
var REPAS = ["Petit-déjeuner", "Déjeuner", "Goûter", "Dîner", "Autre"];

function lire(cle, defaut) {
  try { var v = localStorage.getItem(cle); return v === null ? defaut : JSON.parse(v); } catch (e) { return defaut; }
}
function stocker(cle, val) {
  try { localStorage.setItem(cle, JSON.stringify(val)); return true; } catch (e) { return false; }
}
function isoJour(d) { // date locale au format 2026-12-07
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function lundiDe(d) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; }
function dateCourte(d) { return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }); }

var carnet = lire(CLE_CARNET, []);
if (!Array.isArray(carnet)) carnet = [];
var lundiAffiche = lundiDe(new Date());
/* Historique du besoin : [{d: date du calcul, kcal, poids}], du plus ancien au plus récent.
   Chaque jour du carnet est comparé au besoin calculé le plus récemment avant ce jour (poids qui change dans l'année). */
var historique = lire(CLE_BESOIN, []);
if (!Array.isArray(historique)) historique = [];
historique = historique.filter(function (h) { return h && typeof h.kcal === "number" && h.kcal > 0 && h.d; });
if (historique.length) besoinPerso = historique[historique.length - 1].kcal;
function besoinLe(iso) {
  if (!historique.length) return null;
  var b = historique[0].kcal; // avant le premier calcul : on prend le premier besoin connu
  historique.forEach(function (h) { if (h.d <= iso) b = h.kcal; });
  return b;
}
function htmlHistorique() {
  if (historique.length < 2) return '<p class="small">Si ton poids change dans l\'année, modifie-le et appuie de nouveau sur « Calculer » : ton carnet utilisera le nouveau besoin à partir de ce jour.</p>';
  return '<h3>Évolution de ton besoin</h3><ul class="cal-jour-liste">' + historique.slice().reverse().map(function (h) {
    return "<li><span>" + new Date(h.d + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) +
      (h.poids ? " · " + nb(h.poids, 1) + " kg" : "") + (h.manuel ? " · entré à la main" : "") + "</span><span><strong>" + nb(Math.round(h.kcal / 10) * 10, 0) + " kcal</strong></span></li>";
  }).join("") + '</ul><p class="small">Modifie ton poids et appuie sur « Calculer » à chaque changement, ou entre ton besoin à la main.</p>';
}
(function () { // remettre les cases du besoin telles que l'élève les a remplies
  var pr = lire(CLE_PROFIL, null), f = el("form-besoin");
  if (!pr || typeof pr !== "object") return;
  ["sexe", "age", "poids", "taille", "nap"].forEach(function (k) { if (pr[k] != null) f[k].value = pr[k]; });
})();

el("form-carnet").jour.value = isoJour(new Date());
el("form-carnet").addEventListener("submit", function (e) {
  e.preventDefault();
  var f = e.target, t = totaux();
  var mange = 1; // les poids saisis sont ceux du repas mangé
  var nom = recette.map(function (x) { return x.nom.split(",")[0]; }).slice(0, 3).join(", ");
  carnet.push({ id: Date.now(), d: f.jour.value || isoJour(new Date()), r: f.repas.value, nom: nom,
    kcal: Math.round(t.kcal * mange), p: +(t.p * mange).toFixed(1), g: +(t.g * mange).toFixed(1), l: +(t.l * mange).toFixed(1) });
  var ok = stocker(CLE_CARNET, carnet);
  el("carnet-ok").textContent = ok ? "Ajouté au carnet (" + nb(Math.round(t.kcal * mange), 0) + " kcal). Appuie sur « Tout effacer » pour noter un autre repas."
                                   : "Impossible de garder le carnet sur ce téléphone (navigation privée ?).";
  lundiAffiche = lundiDe(new Date(f.jour.value + "T12:00"));
  afficherCarnet();
});

function afficherCarnet() {
  var debut = lundiAffiche, fin = new Date(debut); fin.setDate(fin.getDate() + 6);
  el("sem-titre").textContent = "Semaine du " + dateCourte(debut) + " au " + dateCourte(fin);
  var tot = { kcal: 0, p: 0, g: 0, l: 0 }, joursRemplis = 0, besoinJours = 0, cible = 0, html = "";
  for (var k = 0; k < 7; k++) { var dk = new Date(debut); dk.setDate(dk.getDate() + k); cible += besoinLe(isoJour(dk)) || 0; }
  if (!historique.length) cible = null;
  for (var j = 0; j < 7; j++) {
    var d = new Date(debut); d.setDate(d.getDate() + j);
    var iso = isoJour(d);
    var lignes = carnet.filter(function (x) { return x.d === iso; })
      .sort(function (a, b) { return REPAS.indexOf(a.r) - REPAS.indexOf(b.r) || a.id - b.id; });
    if (!lignes.length) continue;
    joursRemplis++;
    var tj = { kcal: 0, p: 0, g: 0, l: 0 };
    lignes.forEach(function (x) { ["kcal", "p", "g", "l"].forEach(function (k) { tj[k] += x[k]; tot[k] += x[k]; }); });
    var bj = besoinLe(iso);
    besoinJours += bj || 0;
    var pc = bj ? " · " + Math.round(tj.kcal / bj * 100) + " % de ton besoin" : "";
    var ecartJour = bj ? '<p class="cal-ecart ' + (tj.kcal > bj ? "plus" : "moins") + '">' + ecart(tj.kcal, bj, "du jour", iso < isoJour(new Date())) + "</p>" : "";
    html += '<div class="card cal-jour"><h3>' + JOURS[j] + " " + dateCourte(d) + ' <span class="cal-jour-total">' + nb(tj.kcal, 0) + " kcal</span></h3>" +
      '<p class="small">' + nb(Math.round(tj.kcal * 4.184), 0) + " kJ · P " + nb(tj.p, 0) + " g · G " + nb(tj.g, 0) + " g · L " + nb(tj.l, 0) + " g" + pc + "</p>" + ecartJour +
      '<ul class="cal-jour-liste">' + lignes.map(function (x) {
        return "<li><span><strong>" + echappe(x.r) + "</strong> · " + echappe(x.nom) + "</span><span>" + nb(x.kcal, 0) + " kcal" +
          ' <button type="button" class="cal-suppr" data-id="' + x.id + '" aria-label="Retirer ' + echappe(x.nom) + ' du carnet">✕</button></span></li>';
      }).join("") + "</ul></div>";
  }
  el("carnet-jours").innerHTML = html;
  if (!joursRemplis) {
    el("carnet-semaine").innerHTML = '<p class="small">Rien dans le carnet pour cette semaine.</p>';
    return;
  }
  el("carnet-semaine").innerHTML = '<div class="card cal-bilan"><h3>Total de la semaine</h3><div class="infos">' +
    info("Énergie", nb(tot.kcal, 0) + " kcal", nb(Math.round(tot.kcal * 4.184), 0) + " kJ" +
      (cible ? " · " + Math.round(tot.kcal / cible * 100) + " % de ton besoin de la semaine (" + nb(Math.round(cible / 10) * 10, 0) + " kcal)" : "")) +
    info("Moyenne par jour", nb(Math.round(tot.kcal / joursRemplis), 0) + " kcal", "sur " + joursRemplis + (joursRemplis > 1 ? " jours remplis" : " jour rempli") +
      (cible ? " · besoin : " + nb(Math.round(cible / 7 / 10) * 10, 0) + " kcal" : "")) +
    info("Protides", nb(tot.p, 0) + " g", "") + info("Glucides", nb(tot.g, 0) + " g", "") + info("Lipides", nb(tot.l, 0) + " g", "") +
    "</div>" + (cible
      ? '<p class="cal-ecart ' + (tot.kcal > cible ? "plus" : "moins") + '">Semaine : ' + ecart(tot.kcal, cible, "de la semaine") + "</p>" +
        '<p class="small">' + (joursRemplis > 1 ? "Sur les " + joursRemplis + " jours remplis" : "Sur le jour rempli") + ", ton besoin était de " +
        nb(Math.round(besoinJours / 10) * 10, 0) + " kcal : " + ecart(tot.kcal, besoinJours, "").replace(/ $/, "") + ".</p>"
      : '<p class="small">Calcule ton besoin (plus bas) pour voir la différence entre ce que tu as mangé et ce dont ton corps a besoin.</p>') + "</div>";
}
function ecart(mange, besoin, quand, passe) { // phrase « il te reste… » ou « … de plus que ton besoin »
  var d = Math.round(mange - besoin);
  if (Math.abs(d) < 10) return "pile ton besoin " + quand;
  if (passe && d < 0) return "il t'a manqué " + nb(-d, 0) + " kcal (" + nb(Math.round(-d * 4.184), 0) + " kJ) par rapport à ton besoin " + quand;
  return d < 0 ? "il te reste " + nb(-d, 0) + " kcal (" + nb(Math.round(-d * 4.184), 0) + " kJ) pour atteindre ton besoin " + quand
               : nb(d, 0) + " kcal (" + nb(Math.round(d * 4.184), 0) + " kJ) de plus que ton besoin " + quand;
}

el("carnet-jours").addEventListener("click", function (e) {
  var b = e.target.closest(".cal-suppr");
  if (!b) return;
  carnet = carnet.filter(function (x) { return String(x.id) !== b.dataset.id; });
  stocker(CLE_CARNET, carnet);
  afficherCarnet();
});
el("sem-prec").addEventListener("click", function () { lundiAffiche.setDate(lundiAffiche.getDate() - 7); afficherCarnet(); });
el("sem-suiv").addEventListener("click", function () { lundiAffiche.setDate(lundiAffiche.getDate() + 7); afficherCarnet(); });
el("carnet-vider").addEventListener("click", function () {
  if (!carnet.length || !confirm("Effacer tout le carnet, toutes les semaines ?")) return;
  carnet = []; stocker(CLE_CARNET, carnet); afficherCarnet();
});

/* ---------- Sauvegarder / récupérer (changer d'appareil) ---------- */
el("sauver").addEventListener("click", function () {
  var donnees = { app: "calories", version: 1, date: new Date().toISOString(), carnet: carnet, historique: historique, profil: lire(CLE_PROFIL, null) };
  var blob = new Blob([JSON.stringify(donnees)], { type: "application/json" });
  var a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "mon-carnet-calories-" + isoJour(new Date()) + ".json";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  el("sauvegarde-msg").textContent = "Fichier « " + a.download + " » enregistré (" + carnet.length + " repas). Garde-le précieusement.";
});
el("recuperer").addEventListener("change", function (e) {
  var fichier = e.target.files[0];
  e.target.value = "";
  if (!fichier) return;
  var lecteur = new FileReader();
  lecteur.onload = function () {
    var d;
    try { d = JSON.parse(lecteur.result); } catch (err) { d = null; }
    if (!d || d.app !== "calories" || !Array.isArray(d.carnet)) {
      el("sauvegarde-msg").textContent = "Ce fichier n'est pas une sauvegarde du carnet."; return;
    }
    // On fusionne : les repas déjà présents (même identifiant) ne sont pas ajoutés deux fois
    var connus = {}; carnet.forEach(function (x) { connus[x.id] = true; });
    var ajoutes = 0;
    d.carnet.forEach(function (x) {
      if (x && x.id && x.d && typeof x.kcal === "number" && !connus[x.id]) {
        carnet.push({ id: x.id, d: String(x.d).slice(0, 10), r: String(x.r || "Autre").slice(0, 20), nom: String(x.nom || "").slice(0, 80),
          kcal: +x.kcal || 0, p: +x.p || 0, g: +x.g || 0, l: +x.l || 0 });
        connus[x.id] = true; ajoutes++;
      }
    });
    if (Array.isArray(d.historique)) {
      d.historique.forEach(function (h) {
        if (h && h.d && typeof h.kcal === "number" && h.kcal > 0 && !historique.some(function (x) { return x.d === h.d; }))
          historique.push(h.manuel ? { d: String(h.d).slice(0, 10), kcal: Math.round(h.kcal), poids: +h.poids || null, manuel: true } : { d: String(h.d).slice(0, 10), kcal: Math.round(h.kcal), poids: +h.poids || null });
      });
      historique.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
      if (historique.length) besoinPerso = historique[historique.length - 1].kcal;
    }
    stocker(CLE_CARNET, carnet); stocker(CLE_BESOIN, historique);
    if (d.profil && typeof d.profil === "object" && lire(CLE_PROFIL, null) === null) {
      stocker(CLE_PROFIL, d.profil);
      var f = el("form-besoin");
      ["sexe", "age", "poids", "taille", "nap"].forEach(function (k) { if (d.profil[k] != null) f[k].value = d.profil[k]; });
    }
    el("sauvegarde-msg").textContent = "Récupéré : " + ajoutes + " repas ajoutés" + (historique.length ? ", besoin retrouvé" : "") + ".";
    afficherBesoin(); afficher(); afficherCarnet();
  };
  lecteur.readAsText(fichier);
});

recette = repasPropre(lire(CLE_REPAS, []));
afficherBesoin();
afficher();
afficherCarnet();
