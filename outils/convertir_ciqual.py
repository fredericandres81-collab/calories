"""Convertit la table Ciqual de l'Anses (fichier Excel .xlsx) en calories-data.js pour la page calories.html.

Usage : python3 -I outils/convertir_ciqual.py "Table Ciqual 2025_FR_2025_11_03.xlsx" calories-data.js

Source : Anses. 2025. Table de composition nutritionnelle des aliments Ciqual (licence Etalab 2.0,
réutilisation libre en citant la source). Téléchargement :
https://entrepot.recherche.data.gouv.fr/dataset.xhtml?persistentId=doi:10.57745/RDMHWY

Valeurs pour 100 g : « traces » et « < x » sont comptés 0 ; « - » (pas de donnée) devient null.
Les aliments sans valeur énergétique sont écartés."""
import json, re, sys
import openpyxl

COLONNES = {  # début du titre de colonne dans le fichier Excel -> clé
    "kcal": "Energie, Règlement UE N° 1169 2011 (kcal",
    "p": "Protéines, N x facteur de Jones",
    "g": "Glucides (g",
    "l": "Lipides (g",
    "su": "Sucres (g",
    "fi": "Fibres alimentaires",
    "ags": "AG saturés",
    "sel": "Sel chlorure de sodium",
    "alc": "Alcool (éthanol)",
}
ORDRE = ["kcal", "p", "g", "l", "su", "fi", "ags", "sel", "alc"]


def nettoie(t):
    return re.sub(r"\s+", " ", str(t or "")).strip()


def valeur(v):
    s = nettoie(v).replace(",", ".")
    if s in ("", "-"):
        return None
    if s == "traces" or s.startswith("<"):
        return 0
    try:
        x = float(s)
    except ValueError:
        return None
    return round(x, 1) if x < 100 else round(x)


def main(source, sortie):
    ws = openpyxl.load_workbook(source, read_only=True)["composition nutritionnelle"]
    lignes = ws.iter_rows(values_only=True)
    titres = [nettoie(t) for t in next(lignes)]
    idx = {}
    for cle, debut in COLONNES.items():
        idx[cle] = next(i for i, t in enumerate(titres) if t.startswith(debut))
    i_nom, i_grp, i_ssgrp = titres.index("alim_nom_fr"), titres.index("alim_grp_nom_fr"), titres.index("alim_ssgrp_nom_fr")

    groupes, aliments = [], []
    for r in lignes:
        nom = nettoie(r[i_nom])
        vals = [valeur(r[idx[c]]) for c in ORDRE]
        if not nom or vals[0] is None:
            continue
        grp = nettoie(r[i_ssgrp]) if nettoie(r[i_ssgrp]) not in ("", "-") else nettoie(r[i_grp])
        grp = grp or "divers"
        if grp not in groupes:
            groupes.append(grp)
        aliments.append([nom, groupes.index(grp)] + vals)
    aliments.sort(key=lambda a: a[0].lower())

    with open(sortie, "w", encoding="utf-8") as f:
        f.write("/* Généré par outils/convertir_ciqual.py — ne pas modifier à la main.\n"
                "   Source : Anses. 2025. Table de composition nutritionnelle des aliments Ciqual (licence Etalab 2.0).\n"
                "   Pour 100 g : [nom, groupe, kcal, protéines, glucides, lipides, sucres, fibres, AG saturés, sel, alcool] */\n")
        f.write("var CIQUAL = {groupes:" + json.dumps(groupes, ensure_ascii=False, separators=(",", ":")) + ",\naliments:[\n")
        f.write(",\n".join(json.dumps(a, ensure_ascii=False, separators=(",", ":")) for a in aliments))
        f.write("\n]};\n")
    print(len(aliments), "aliments,", len(groupes), "groupes ->", sortie)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
