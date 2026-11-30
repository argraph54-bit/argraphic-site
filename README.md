# ARGraphic

Site vitrine d'**ARGraphic**, designer web pour l'univers des boissons (domaines viticoles, brasseries, coffee shops, bars, marques de boissons).
Intégration HTML / CSS / JS (vanilla, sans dépendance) de la maquette Figma « AR GRAPHIC ».

## Lancer en local

Aucune installation nécessaire, PowerShell suffit :

```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1
```

Puis ouvrir <http://localhost:5500>. (Port différent : `-Port 8080`.)

## Structure

```
index.html            page unique
404.html              page d'erreur
assets/css/style.css  styles + responsive + mode mouvement réduit
assets/js/main.js     animations au scroll, langue Fr/En, formulaire
assets/img/           visuels exportés de la maquette (optimisés)
serve.ps1             serveur statique local
```

## Animations (notes de la maquette)

| Note Figma | Implémentation |
|---|---|
| Animation carrousel automatique | Bandeau des univers en défilement infini (pause au survol) |
| Scroll animation card 1 à 8, cartes entassées | Section « sticky » : les 8 cartes arrivent une à une et s'empilent |
| Split comme la page « Choose card end » | Les cartes s'écartent en grille 4×2 (2×4 sur mobile) |
| Bouton devis + effacement de « Choisissez votre univers ! » | Titre effacé (clip-path) puis apparition du bouton « Demander un devis » |
| Effet de lumière sur ARGraphic | Reflet lumineux qui balaie le logo + halo |
| Tarifs / Contact à gauche, Devis à droite, ARGraphic disparaît, footer apparaît | Sorties latérales, flou + zoom du logo, footer qui monte au scroll |

`prefers-reduced-motion` et l'absence de JavaScript affichent une version statique complète.

## Formulaire de contact

Le formulaire valide les champs côté client. **Aucun service d'envoi n'est branché** : renseigner l'URL d'un service (Formspree, Netlify Forms, API…) dans l'attribut `data-endpoint` de la balise `<form>` avant la mise en production. Sans cet attribut, un message « démo » s'affiche.

## Déploiement

- `CI` (à chaque PR) : validation HTML, syntaxe JS, ressources manquantes, poids des images, smoke test.
- `Déploiement GitHub Pages` : publication automatique à chaque push sur `main`.
