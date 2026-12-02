/** Server-side Riot API client. Import only from the weekend Route Handler. */
import { REGIONS, ROLES } from "./types";
import type { Match, Player, Role, TeamConfig, WeekendResponse } from "./types";

export class RiotError extends Error {
  constructor(
    public status: number,
    message: string,
    public retryAfter?: number,
  ) {
    super(message);
  }
}

const cache = new Map<string, { expires: number; value: unknown }>();
const inFlight = new Map<string, Promise<unknown>>();
const cooldown = new Map<string, number>();
let nextRequestAt = 0;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function remember(key: string, value: unknown, ttl: number) {
  // A warm Vercel instance may serve several teams. Bound retained DTOs.
  if (cache.size >= 300) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { value, expires: Date.now() + ttl });
}

async function riot<T>(
  cluster: string,
  path: string,
  ttl: number,
  absent: string,
  project: (json: unknown) => T,
): Promise<T> {
  const token = process.env.RIOT_API_KEY;
  if (!token)
    throw new RiotError(
      503,
      "Ajoutez RIOT_API_KEY aux variables d’environnement du serveur, puis redémarrez ou redéployez le projet.",
    );
  const key = cluster + path;
  const item = cache.get(key);
  if (item && Date.now() < item.expires) return item.value as T;
  const pending = inFlight.get(key);
  if (pending) return pending as Promise<T>;
  if (inFlight.size >= 30)
    throw new RiotError(
      429,
      "Plusieurs synchronisations sont en cours. Réessayez dans quelques secondes.",
      5,
    );
  const request = async () => {
    const scheduled = Math.max(Date.now(), nextRequestAt);
    nextRequestAt = scheduled + 85;
    await sleep(scheduled - Date.now());
    const remaining = Math.ceil(
      ((cooldown.get(cluster) ?? 0) - Date.now()) / 1000,
    );
    if (remaining > 0)
      throw new RiotError(
        429,
        `Limite de requêtes Riot atteinte. Réessayez dans ${remaining} s.`,
        remaining,
      );
    let response: Response;
    try {
      response = await fetch(`https://${cluster}.api.riotgames.com${path}`, {
        headers: { "X-Riot-Token": token },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      throw new RiotError(
        502,
        "Le serveur Riot ne répond pas. Réessayez dans quelques instants.",
      );
    }
    if (response.status === 401 || response.status === 403)
      throw new RiotError(
        503,
        "La clé Riot a expiré ou son accès est refusé. Mettez RIOT_API_KEY à jour sur le serveur.",
      );
    if (response.status === 404) throw new RiotError(404, absent);
    if (response.status === 429) {
      const header = Number(response.headers.get("Retry-After"));
      const seconds =
        Number.isFinite(header) && header > 0 ? Math.ceil(header) : 30;
      cooldown.set(cluster, Date.now() + seconds * 1000);
      throw new RiotError(
        429,
        `Limite de requêtes Riot atteinte. Réessayez dans ${seconds} s.`,
        seconds,
      );
    }
    if (!response.ok)
      throw new RiotError(
        502,
        "Riot ne peut pas traiter la demande pour le moment. Réessayez plus tard.",
      );
    let value: T;
    try {
      value = project(await response.json());
    } catch {
      throw new RiotError(
        502,
        "Les données reçues de Riot sont incomplètes. Réessayez plus tard.",
      );
    }
    remember(key, value, ttl);
    return value;
  };
  const task = request();
  inFlight.set(key, task);
  try {
    return await task;
  } finally {
    inFlight.delete(key);
  }
}

interface Participant {
  puuid: string;
  participantId: number;
  teamId: number;
  teamPosition: string;
  individualPosition: string;
  championName: string;
  win: boolean;
  kills: number;
  deaths: number;
  assists: number;
  totalMinionsKilled: number;
  neutralMinionsKilled: number;
  visionScore: number;
  challenges?: { soloKills?: number };
}

interface Details {
  queueId: number;
  gameStartTimestamp: number;
  gameDuration: number;
  participants: Participant[];
}

function readDetails(json: unknown): Details {
  const info = (json as { info: Details }).info;
  if (
    !Array.isArray(info.participants) ||
    !Number.isFinite(info.gameStartTimestamp) ||
    !(info.gameDuration > 0)
  )
    throw new Error("Missing match details");
  return info;
}

function readEarlyDeaths(json: unknown): Record<number, number> {
  type Event = { type: string; timestamp: number; victimId?: number };
  const frames = (json as { info: { frames: { events: Event[] }[] } }).info
    .frames;
  if (!Array.isArray(frames) || !frames.length)
    throw new Error("Missing timeline");
  const counts: Record<number, number> = {};
  for (const frame of frames) {
    for (const event of frame.events) {
      if (
        event.type === "CHAMPION_KILL" &&
        event.timestamp < 900000 &&
        event.victimId
      ) {
        counts[event.victimId] = (counts[event.victimId] ?? 0) + 1;
      }
    }
  }
  return counts;
}

const DAY = 86400000;
const roleMap: Record<string, Role> = {
  TOP: "Top",
  JUNGLE: "Jungle",
  MIDDLE: "Mid",
  BOTTOM: "ADC",
  UTILITY: "Support",
};

function readDate(value: unknown): number {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new RiotError(
      400,
      "Choisissez une date de début et une date de fin.",
    );
  const ms = Date.parse(value + "T00:00:00Z");
  if (!(ms >= 0) || new Date(ms).toISOString().slice(0, 10) !== value)
    throw new RiotError(400, "Une des dates sélectionnées est invalide.");
  return ms;
}

export function parseTeam(body: unknown): TeamConfig {
  if (!body || typeof body !== "object")
    throw new RiotError(400, "Configuration d’équipe invalide.");
  const config = body as Partial<TeamConfig>;
  if (
    typeof config.region !== "string" ||
    !Object.hasOwn(REGIONS, config.region)
  )
    throw new RiotError(400, "Sélectionnez une région prise en charge.");
  if (!Array.isArray(config.riotIds) || config.riotIds.length !== 5)
    throw new RiotError(400, "Saisissez les Riot IDs des cinq joueurs.");
  const riotIds = config.riotIds.map((id) => {
    if (
      typeof id !== "string" ||
      id.length > 80 ||
      /[\u0000-\u001f\u007f]/.test(id)
    )
      throw new RiotError(400, "Un Riot ID est invalide.");
    const parts = id
      .trim()
      .split("#")
      .map((part) => part.trim());
    if (parts.length !== 2 || parts.some((part) => !part))
      throw new RiotError(
        400,
        "Chaque Riot ID doit suivre le format GameName#TagLine.",
      );
    return parts.join("#");
  });
  if (
    new Set(riotIds.map((id) => id.normalize("NFC").toLowerCase())).size !== 5
  )
    throw new RiotError(400, "Les cinq Riot IDs doivent être distincts.");
  const start = readDate(config.startDate);
  const end = readDate(config.endDate);
  const startDay = new Date(start).getUTCDay();
  const endDay = new Date(end).getUTCDay();
  if (
    ![0, 6].includes(startDay) ||
    ![0, 6].includes(endDay) ||
    end < start ||
    end - start > DAY
  )
    throw new RiotError(
      400,
      "Choisissez le samedi, le dimanche ou les deux jours du même week-end.",
    );
  if (
    typeof config.timeZone !== "string" ||
    !config.timeZone ||
    config.timeZone.length > 80
  )
    throw new RiotError(400, "Fuseau horaire manquant ou invalide.");
  try {
    new Intl.DateTimeFormat("fr-FR", { timeZone: config.timeZone });
  } catch {
    throw new RiotError(400, "Fuseau horaire inconnu.");
  }
  return {
    riotIds,
    region: config.region,
    startDate: config.startDate!,
    endDate: config.endDate!,
    timeZone: config.timeZone,
  };
}

function localDay(ms: number, formatter: Intl.DateTimeFormat): string {
  const parts = formatter.formatToParts(ms);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

async function matchHistory(
  cluster: string,
  puuid: string,
  startTime: number,
  endTime: number,
): Promise<Set<string>> {
  const ids = new Set<string>();
  for (let start = 0; start < 1000; start += 100) {
    const params = new URLSearchParams({
      queue: "440",
      startTime: String(startTime),
      endTime: String(endTime),
      start: String(start),
      count: "100",
    });
    const page = await riot(
      cluster,
      `/lol/match/v5/matches/by-puuid/${encodeURIComponent(puuid)}/ids?${params}`,
      60000,
      "Historique Riot introuvable pour un membre de l’équipe.",
      (json) => {
        if (!Array.isArray(json) || !json.every((id) => typeof id === "string"))
          throw new Error("Missing match IDs");
        return json as string[];
      },
    );
    for (const id of page) ids.add(id);
    if (page.length < 100) return ids;
  }
  throw new RiotError(
    422,
    "L’historique dépasse la limite par synchronisation. Sélectionnez une seule journée.",
  );
}

export async function fetchWeekend(
  config: TeamConfig,
): Promise<WeekendResponse> {
  const cluster = REGIONS[config.region].toLowerCase();
  const accounts = await Promise.all(
    config.riotIds.map(async (id) => {
      const [name, tag] = id.split("#");
      const path =
        "/riot/account/v1/accounts/by-riot-id/" +
        encodeURIComponent(name) +
        "/" +
        encodeURIComponent(tag);
      const puuid = await riot(
        cluster,
        path,
        DAY,
        `Joueur introuvable : ${id}. Vérifiez le nom, le tag et la région.`,
        (json) => {
          const account = json as { puuid?: string };
          if (!account?.puuid || typeof account.puuid !== "string")
            throw new Error("Missing PUUID");
          return account.puuid;
        },
      );
      return { id, puuid };
    }),
  );
  if (new Set(accounts.map((account) => account.puuid)).size !== 5)
    throw new RiotError(400, "Deux Riot IDs correspondent au même compte.");
  // A UTC margin covers all IANA offsets and DST changes. The final comparison
  // uses each match's actual local start date, with both selected dates inclusive.
  const startTime = Math.max(0, (readDate(config.startDate) - DAY) / 1000);
  const endTime = (readDate(config.endDate) + 2 * DAY) / 1000;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: config.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const histories = await Promise.all(
    accounts.map(({ puuid }) =>
      matchHistory(cluster, puuid, startTime, endTime),
    ),
  );
  const ids = [...histories[0]].filter(
    (id) =>
      id.startsWith(config.region + "_") &&
      histories.every((history) => history.has(id)),
  );
  const matches: Match[] = [];
  const warnings = new Set<string>();
  async function loadMatch(id: string) {
    const path = "/lol/match/v5/matches/" + encodeURIComponent(id);
    const info = await riot(
      cluster,
      path,
      DAY,
      "Les détails de cette partie ne sont plus disponibles sur Riot.",
      readDetails,
    );
    const playedOn = localDay(info.gameStartTimestamp, formatter);
    if (
      info.queueId !== 440 ||
      playedOn < config.startDate ||
      playedOn > config.endDate
    )
      return;
    const participants = accounts.map(({ puuid }) =>
      info.participants.find((player) => player.puuid === puuid),
    );
    if (
      !participants.every((player): player is Participant => !!player) ||
      new Set(participants.map((player) => player.teamId)).size !== 1
    )
      return;
    let earlyDeaths: Record<number, number> | null;
    try {
      earlyDeaths = await riot(
        cluster,
        path + "/timeline",
        DAY,
        "Chronologie indisponible.",
        readEarlyDeaths,
      );
    } catch (error) {
      if (!(error instanceof RiotError) || error.status !== 404) throw error;
      earlyDeaths = null;
      warnings.add(
        "Une chronologie manque chez Riot. Le record de morts avant 15 min est indisponible.",
      );
    }
    const players: Player[] = participants.map((p, index) => {
      if (p.challenges?.soloKills == null)
        warnings.add(
          "Riot ne fournit pas les solo kills pour tous les joueurs. Les totaux concernés sont incomplets.",
        );
      return {
        riotId: accounts[index].id,
        role:
          roleMap[p.teamPosition] ?? roleMap[p.individualPosition] ?? "Inconnu",
        champion: p.championName,
        kills: p.kills,
        deaths: p.deaths,
        assists: p.assists,
        cs: p.totalMinionsKilled + p.neutralMinionsKilled,
        visionScore: p.visionScore,
        soloKills: p.challenges?.soloKills ?? null,
        earlyDeaths: earlyDeaths ? (earlyDeaths[p.participantId] ?? 0) : null,
      };
    });
    players.sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role));
    matches.push({
      id,
      startedAt: info.gameStartTimestamp,
      durationSeconds: info.gameDuration,
      win: participants[0].win,
      players,
    });
  }
  for (let i = 0; i < ids.length; i += 3)
    await Promise.all(ids.slice(i, i + 3).map(loadMatch));
  matches.sort((a, b) => b.startedAt - a.startedAt);
  return { matches, warnings: [...warnings] };
}
