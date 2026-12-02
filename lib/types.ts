export const ROLES = [
  "Top",
  "Jungle",
  "Mid",
  "ADC",
  "Support",
  "Inconnu",
] as const;
export type Role = (typeof ROLES)[number];
export const REGIONS = {
  EUW1: "EUROPE",
  EUN1: "EUROPE",
  TR1: "EUROPE",
  RU: "EUROPE",
  ME1: "EUROPE",
  NA1: "AMERICAS",
  BR1: "AMERICAS",
  LA1: "AMERICAS",
  LA2: "AMERICAS",
  KR: "ASIA",
  JP1: "ASIA",
  OC1: "SEA",
  SG2: "SEA",
  TW2: "SEA",
  VN2: "SEA",
} as const;
export type TeamConfig = {
  riotIds: string[];
  region: keyof typeof REGIONS;
  startDate: string;
  endDate: string;
  timeZone: string;
};
export type Player = {
  riotId: string;
  role: Role;
  champion: string;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  visionScore: number;
  soloKills: number | null;
  earlyDeaths: number | null;
};
export type Match = {
  id: string;
  startedAt: number;
  durationSeconds: number;
  win: boolean;
  players: Player[];
};
export type WeekendResponse = { matches: Match[]; warnings: string[] };
