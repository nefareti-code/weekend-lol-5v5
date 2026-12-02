import { ROLES, type Match, type Player, type Role } from "./types";

const usualPicks: Record<Exclude<Role, "Inconnu">, string> = {
  Top: "Aatrox Akali Ambessa Aurora Camille Cassiopeia Chogath Darius DrMundo Fiora Gangplank Garen Gnar Gragas Gwen Heimerdinger Illaoi Irelia Jax Jayce Kayle Kennen Kled KSante Malphite Maokai Mordekaiser Nasus Olaf Ornn Pantheon Poppy Quinn Renekton Rengar Riven Rumble Ryze Sett Shen Singed Sion TahmKench Teemo Trundle Tryndamere Udyr Urgot Vayne Vladimir Volibear Warwick MonkeyKing Yone Yorick Zaahen",
  Jungle:
    "Amumu Belveth Brand Briar Diana DrMundo Ekko Elise Evelynn Fiddlesticks Gragas Graves Gwen Hecarim Ivern JarvanIV Jax Karthus Kayn Khazix Kindred LeeSin Lillia Maokai MasterYi Morgana Naafiri Nidalee Nocturne Nunu Olaf Pantheon Poppy Rammus RekSai Rell Rengar Sejuani Shaco Shyvana Skarner Sylas Taliyah Talon Trundle Udyr Vi Viego Volibear Warwick MonkeyKing XinZhao Zac Zaahen Zed Zyra",
  Mid: "Ahri Akali Akshan Anivia Annie AurelionSol Aurora Azir Brand Cassiopeia Corki Diana Ekko Fizz Galio Gragas Heimerdinger Hwei Irelia Jayce Kassadin Katarina Kayle Kennen Leblanc Lissandra Lucian Lux Malphite Malzahar Mel Naafiri Neeko Orianna Pantheon Qiyana Ryze Seraphine Smolder Swain Sylas Syndra Taliyah Talon Tristana TwistedFate Veigar Velkoz Vex Viktor Vladimir Xerath Yasuo Yone Zoe Ziggs Zed",
  ADC: "Aphelios Ashe Caitlyn Corki Draven Ezreal Jhin Jinx Kaisa Kalista Karthus KogMaw Lucian MissFortune Nilah Samira Senna Seraphine Sivir Smolder Swain Tristana Twitch Varus Vayne Xayah Yasuo Yunara Zeri Ziggs",
  Support:
    "Alistar Amumu Ashe Bard Blitzcrank Brand Braum Camille Fiddlesticks Galio Heimerdinger Hwei Janna Karma Leona Lulu Lux Maokai Mel Milio Morgana Nami Nautilus Neeko Pantheon Poppy Pyke Rakan Rell Renata Senna Seraphine Shaco Shen Sona Soraka Swain TahmKench Taric Thresh Veigar Velkoz Xerath Yuumi Zilean Zyra",
};

function normalize(champion: string) {
  return champion.replace(/[^a-z0-9]/gi, "").toLowerCase();
}

const championRoles = new Map<string, Set<Role>>();
for (const [role, picks] of Object.entries(usualPicks)) {
  for (const champion of picks.split(" ")) {
    const key = normalize(champion);
    const roles = championRoles.get(key) ?? new Set<Role>();
    roles.add(role as Role);
    championRoles.set(key, roles);
  }
}

export function classifyPick(champion: string, role: Role) {
  const usual = championRoles.get(normalize(champion));
  if (!usual || role === "Inconnu") return "Non classé";
  return usual.has(role) ? "Classique" : "Exotique";
}

export function coach(player: Player, durationSeconds: number): string {
  const { role, deaths, cs, visionScore, earlyDeaths } = player;
  const minutes = durationSeconds / 60;
  const csPerMinute = minutes > 0 ? cs / minutes : 0;
  if (earlyDeaths !== null && earlyDeaths >= 3)
    return `Après ${earlyDeaths} morts avant 15 min, attends de repérer le jungler adverse avant de franchir la rivière.`;
  if (deaths > 6)
    return `Avec ${deaths} morts sur la partie, attends qu’un allié puisse te couvrir avant de reprendre une zone sans vision.`;
  if (visionScore < 15 && minutes >= 15)
    return `Ton score de vision est de ${visionScore}. Pose une balise sur une entrée de rivière avant le prochain objectif.`;
  if (["Top", "Mid", "ADC"].includes(role) && minutes > 0 && csPerMinute < 5.5)
    return `À ${csPerMinute.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} CS/min, sécurise la prochaine vague de sbires avant de décaler.`;
  if (role === "Jungle")
    return `Avec ${player.assists} assistances, coordonne ton prochain passage avec une lane qui peut rejoindre le dragon.`;
  if (role === "Support")
    return `Avec ${visionScore} de vision, prépare la zone du dragon avec ton jungler une minute avant son apparition.`;
  if (role === "ADC")
    return `Après ${player.kills} éliminations, dépense ton or avant le prochain combat d’objectif.`;
  if (role === "Top")
    return `Avec ${cs} sbires et monstres éliminés, synchronise ta prochaine poussée latérale avec un objectif de l’équipe.`;
  return `Après ${player.assists} assistances, accompagne ton jungler sur sa prochaine prise de vision en rivière.`;
}

type DraftPair = {
  roles: [Role, Role];
  champions: [string, string];
  games: number;
  wins: number;
};
type ChampionSummary = {
  champion: string;
  games: number;
  wins: number;
  byRole: Map<Role, number>;
};
type PlayerSummary = Pick<
  Player,
  "riotId" | "kills" | "deaths" | "assists" | "soloKills" | "earlyDeaths"
> & {
  games: number;
  bestKills: number;
  champion: string;
  role: Role;
};

const byFrequency = <T>(counts: Map<T, number>) =>
  [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
const winrate = (wins: number, games: number) =>
  games ? (100 * wins) / games : 0;
const addKnown = (a: number | null, b: number | null) =>
  a === null || b === null ? null : a + b;

export function summarize(matches: Match[]) {
  const byPlayer = new Map<string, Player[]>();
  const byChampion = new Map<string, ChampionSummary>();
  const draftPairs = new Map<string, DraftPair>();
  let totalKda = 0;
  const wins = matches.filter((match) => match.win).length;
  for (const match of matches) {
    const team = [...match.players].sort(
      (a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role),
    );
    let killsAndAssists = 0;
    let deaths = 0;
    for (const [index, player] of team.entries()) {
      killsAndAssists += player.kills + player.assists;
      deaths += player.deaths;
      const samples = byPlayer.get(player.riotId) ?? [];
      samples.push(player);
      byPlayer.set(player.riotId, samples);
      const entry = byChampion.get(player.champion) ?? {
        champion: player.champion,
        games: 0,
        wins: 0,
        byRole: new Map<Role, number>(),
      };
      entry.games++;
      entry.wins += Number(match.win);
      entry.byRole.set(player.role, (entry.byRole.get(player.role) ?? 0) + 1);
      byChampion.set(player.champion, entry);
      for (const partner of team.slice(index + 1)) {
        if (
          player.role === "Inconnu" ||
          partner.role === "Inconnu" ||
          player.role === partner.role
        )
          continue;
        const key = JSON.stringify([
          player.role,
          partner.role,
          player.champion,
          partner.champion,
        ]);
        const duo =
          draftPairs.get(key) ??
          ({
            roles: [player.role, partner.role],
            champions: [player.champion, partner.champion],
            games: 0,
            wins: 0,
          } satisfies DraftPair);
        duo.games++;
        duo.wins += Number(match.win);
        draftPairs.set(key, duo);
      }
    }
    totalKda += killsAndAssists / Math.max(deaths, 1);
  }
  const players: PlayerSummary[] = [...byPlayer.entries()].map(
    ([riotId, samples]) => {
      const picks = new Map<string, number>();
      const roles = new Map<Role, number>();
      const result: PlayerSummary = {
        riotId,
        games: samples.length,
        kills: 0,
        deaths: 0,
        assists: 0,
        soloKills: 0,
        earlyDeaths: 0,
        bestKills: 0,
        champion: samples[0].champion,
        role: samples[0].role,
      };
      for (const sample of samples) {
        result.kills += sample.kills;
        result.deaths += sample.deaths;
        result.assists += sample.assists;
        result.bestKills = Math.max(result.bestKills, sample.kills);
        result.soloKills = addKnown(result.soloKills, sample.soloKills);
        result.earlyDeaths = addKnown(result.earlyDeaths, sample.earlyDeaths);
        picks.set(sample.champion, (picks.get(sample.champion) ?? 0) + 1);
        roles.set(sample.role, (roles.get(sample.role) ?? 0) + 1);
      }
      return {
        ...result,
        champion: byFrequency(picks)!,
        role: byFrequency(roles)!,
      };
    },
  );

  function record(
    title: string,
    stat: "soloKills" | "bestKills" | "earlyDeaths",
    unit: string,
  ) {
    if (!players.length || players.some((p) => p[stat] === null))
      return {
        title,
        winners: [] as string[],
        value: null,
        unit,
        champion: null as string | null,
      };
    const value = Math.max(...players.map((p) => p[stat]!));
    const leaders = players.filter((p) => value > 0 && p[stat] === value);
    let champion: string | null = null;
    if (leaders.length) {
      const samples = byPlayer.get(leaders[0].riotId)!;
      if (stat === "bestKills")
        champion = samples.find((p) => p.kills === value)!.champion;
      else {
        const contributions = new Map<string, number>();
        for (const p of samples)
          contributions.set(
            p.champion,
            (contributions.get(p.champion) ?? 0) + p[stat]!,
          );
        champion = byFrequency(contributions) ?? null;
      }
    }
    return {
      title,
      winners: leaders.map((p) => p.riotId),
      value,
      unit,
      champion,
    };
  }
  const champions = [...byChampion.values()]
    .map(({ champion, games, wins, byRole }) => {
      const role = byFrequency(byRole)!;
      return {
        champion,
        role,
        games,
        wins,
        winrate: winrate(wins, games),
        pick: classifyPick(champion, role),
      };
    })
    .sort(
      (a, b) =>
        b.games - a.games ||
        b.wins - a.wins ||
        a.champion.localeCompare(b.champion),
    );
  const synergies = [...draftPairs.values()]
    .map((duo) => ({ ...duo, winrate: winrate(duo.wins, duo.games) }))
    .sort((a, b) => b.games - a.games || b.winrate - a.winrate);
  const records = [
    record("Roi du 1v1", "soloKills", "solo kills"),
    record("Le Boucher", "bestKills", "kills en une partie"),
    record("Aimant à Ganks", "earlyDeaths", "morts avant 15 min"),
  ];
  return {
    games: matches.length,
    wins,
    losses: matches.length - wins,
    winrate: winrate(wins, matches.length),
    kda: matches.length ? totalKda / matches.length : 0,
    players,
    champions,
    synergies,
    records,
  };
}
