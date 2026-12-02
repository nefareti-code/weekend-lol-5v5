import { type Match, type Player, type Role, type TeamConfig } from "./types";

export const demoConfig: TeamConfig = {
  riotIds: ["Kairo#TOP", "Noctis#JGL", "Lyra#MID", "Nox#ADC", "Echo#SUP"],
  region: "EUW1",
  startDate: "2026-11-28",
  endDate: "2026-11-29",
  timeZone: "Europe/Paris",
};

const roster: { role: Role; main: string; alternate: string }[] = [
  { role: "Top", main: "Camille", alternate: "Ornn" },
  { role: "Jungle", main: "Viego", alternate: "Vi" },
  { role: "Mid", main: "Ahri", alternate: "Orianna" },
  { role: "ADC", main: "Jinx", alternate: "Ashe" },
  { role: "Support", main: "Thresh", alternate: "Leona" },
];
const outcomes = [
  true,
  false,
  true,
  true,
  false,
  true,
  false,
  true,
  true,
  false,
  true,
  true,
];
const durations = [
  1882, 1640, 2045, 1510, 2240, 1790, 1895, 2123, 1844, 1920, 1638, 1932,
];
const topSoloKills = [1, 2, 1, 1, 0, 2, 0, 1, 2, 1, 1, 2];
const supportEarlyDeaths = [1, 1, 0, 1, 2, 0, 1, 1, 0, 2, 1, 1];

// Each sample is a complete five-player team. The dashboard derives every demo metric from it.
export const demoMatches: Match[] = outcomes
  .map((win, game) => {
    const durationSeconds = durations[game];
    const day = game < 6 ? 28 : 29;
    const startedAt = Date.UTC(2026, 10, day, 15, (game % 6) * 52);
    const players: Player[] = roster.map(
      ({ role, main, alternate }, position) => {
        const variant = game < 11 && (game + position) % 4 === 0;
        const champion = variant ? alternate : main;
        const baseKills = [3, 4, 5, 6, 1][position];
        const kills =
          position === 3 && game === 11
            ? 19
            : baseKills + ((game + position) % 4) + Number(win);
        const deaths = 2 + ((game + position) % 4) + (win ? 0 : 3);
        const assists = [4, 6, 5, 4, 10][position] + (game % 4) + (win ? 3 : 0);
        const soloKills =
          position === 0
            ? topSoloKills[game]
            : Number(position !== 4 && (game + position) % 3 === 0);
        const earlyDeaths =
          position === 4
            ? supportEarlyDeaths[game]
            : Number((game + 2 * position) % 4 === 0);
        const csPerMin = [6.9, 5.3, 7.1, 8.0, 1.1][position] + (game % 3) / 4;
        return {
          riotId: demoConfig.riotIds[position],
          role,
          champion,
          kills,
          deaths,
          assists,
          soloKills,
          earlyDeaths,
          cs: Math.round((csPerMin * durationSeconds) / 60),
          visionScore: [17, 26, 19, 13, 51][position] + (game % 5),
        };
      },
    );
    return { id: `DEMO_${game + 1}`, startedAt, durationSeconds, win, players };
  })
  .reverse();
