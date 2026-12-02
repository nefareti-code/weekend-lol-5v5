/** Illustrations incluses dans le projet pour les cartes de records. */
const splashChampions = new Set([
  "ahri",
  "ashe",
  "camille",
  "jinx",
  "leona",
  "orianna",
  "ornn",
  "thresh",
  "vi",
  "viego",
]);

/** Le portrait local sert également de visuel pour les autres champions. */
export function championArt(champion: string) {
  const name = champion.toLowerCase().replace(/[^a-z0-9_]/g, "");
  return splashChampions.has(name)
    ? `/art/${name}.webp`
    : `/art/portraits/${name}.webp`;
}
