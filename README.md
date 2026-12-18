# Rassas Stock

Outil de gestion de stock de l'atelier RASSAS Composites : vue d'ensemble, stock, entrées / sorties, inventaire par zone (pensé pour le téléphone), journal, fiches d'entrées et fiches de suivi projet (coût réel).

- **Aucune installation** : site statique (HTML, CSS, JavaScript), sans build. Il fonctionne sur ordinateur et sur téléphone.
- **Base partagée** : les données sont dans un fichier Google Sheets, via un petit script Google (`apps-script/Code.gs`). Tous les appareils lisent et écrivent au même endroit.
- **Hors ligne** : si le réseau coupe, les saisies sont gardées sur l'appareil et envoyées dès le retour de la connexion.

Ce dépôt ne contient aucune donnée de stock : les articles, mouvements et projets viennent uniquement du Google Sheets.

## Mise en ligne (GitHub Pages)

Settings → Pages → Source : *Deploy from a branch* → branche `main`, dossier `/ (root)`. L'outil est alors accessible à l'adresse `https://<compte>.github.io/rassas-stock/`.

## Installer la base partagée

1. Ouvrir le fichier Google Sheets d'inventaire → **Extensions → Apps Script**.
2. Coller le contenu de `apps-script/Code.gs`, remplacer `CHANGEZ-MOI` par le code d'accès de l'atelier, enregistrer.
3. Choisir `testInstallation` → **Exécuter**, puis autoriser l'accès.
4. **Déployer → Nouveau déploiement → Application Web** — Exécuter en tant que : *moi* ; Accès : *tout le monde*. Copier l'adresse en `/exec`.
5. Dans Rassas Stock : **Réglages → Base partagée**, coller l'adresse et le code, puis « Brancher cet appareil ».

Après une modification du script : **Déployer → Gérer les déploiements → Modifier → Nouvelle version** (l'adresse reste la même).

## Organisation du fichier Google Sheets

| Onglet | Rôle |
|---|---|
| Inventaire | Liste des articles (lignes vertes = articles prêts). Colonnes ajoutées : Entrée, Sortie, Quantité totale actualisée, ID outil, Seuil d'alerte |
| Mouvements outil | Journal de toutes les entrées, sorties, retours et comptages |
| Projets outil | Fiches projet |

## Fichiers

| Fichier | Contenu |
|---|---|
| `index.html` | Page de l'application |
| `styles.css` | Styles |
| `app.js` | Application |
| `data.js` | Listes par défaut (zones, catégories, étapes) |
| `apps-script/Code.gs` | Script Google (passerelle avec le fichier) |
