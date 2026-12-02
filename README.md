# Nexus Five

Tableau de bord français pour cinq joueurs de League of Legends, en Next.js App Router, TypeScript et Tailwind CSS. La première visite affiche douze matchs de démonstration. Dans **Paramètres**, saisissez vos cinq Riot IDs, votre plateforme, votre fuseau horaire et le samedi ou dimanche à analyser. La configuration est conservée dans ce navigateur.

## Démarrer en local

Installez Node.js 24 et ouvrez un terminal à la racine du dépôt.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Ouvrez http://localhost:3000. Pour connecter votre équipe, renseignez RIOT_API_KEY dans .env.local avec une clé valide du [portail développeur Riot](https://developer.riotgames.com/), puis redémarrez le serveur. Seul le serveur utilise cette clé. Pour vérifier le projet, lancez `npm run typecheck` et `npm run build`.

## Fonctionnement

La route POST /api/riot/weekend résout les Riot IDs avec Account-V1 et croise les historiques Match-V5. Elle contrôle la plateforme, la file 440, les dates locales et la présence des cinq joueurs du même côté. La restriction au week-end est un choix de ce tracker. Les performances proviennent uniquement des matchs retenus. Le KDA moyen correspond à la moyenne des ratios (kills + assists) / max(1, morts) de l’équipe, calculés par match.

Chaque paire de rôles étant présente dans une composition standard, l’analyse distingue les paires de champions pour chaque duo de rôles. Les étiquettes Classique et Exotique décrivent le rôle habituel du champion. Le coach propose un conseil par joueur et par partie. Les morts avant quinze minutes viennent des événements de timeline. Une donnée absente apparaît sous forme de tiret. Les ex æquo figurent ensemble sur les cartes de records.

## Héberger sur Vercel

Importez le dépôt GitHub dans Vercel avec **Add New → Project**. Gardez le preset Next.js et la racine du dépôt. Dans Environment Variables, ajoutez RIOT_API_KEY pour Production, puis choisissez Deploy. Une clé de développement Riot expire généralement après 24 heures. Pour un service public durable, consultez les conditions et le processus d’enregistrement de Riot.

## Renouveler la clé pendant le week-end

1. Dans le projet Vercel, ouvrez **Settings → Environment Variables**.
2. Choisissez **RIOT_API_KEY → Edit**, remplacez sa valeur pour Production et enregistrez.
3. Dans **Deployments**, ouvrez le menu du déploiement de production et choisissez **Redeploy**. Une fois le déploiement prêt, cliquez sur **Actualiser les données** dans le tableau de bord.

## Organisation

- app/page.tsx, layout.tsx et globals.css — page d’accueil, polices locales et thème.
- app/api/riot/weekend/route.ts — point d’entrée serveur.
- components/Dashboard.tsx, TeamSettings.tsx — navigation, résultats et configuration.
- components/AnalysisViews.tsx et AnalysisViews.module.css — historique, synergies et coach.
- lib/types.ts, riot.ts, stats.ts, demo.ts et art.ts — contrats, accès Riot, calculs, exemple et illustrations.
- public/art — bannières et portraits locaux issus de Riot Data Dragon.
- package.json, package-lock.json, next.config.mjs, tsconfig.json, next-env.d.ts, postcss.config.mjs et tailwind.config.ts — dépendances et compilation.
- .env.example et .gitignore — configuration locale et exclusion des secrets.

Nexus Five est un projet indépendant. League of Legends, les champions et les illustrations appartiennent à Riot Games.
