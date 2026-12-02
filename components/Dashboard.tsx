"use client";
import { useEffect, useRef, useState } from "react";
import {
  Gem,
  LayoutDashboard,
  History,
  Layers3,
  UsersRound,
  Settings2,
  Swords,
  Trophy,
  Target,
  Timer,
  CalendarDays,
  ChevronRight,
  ArrowUpRight,
  Crown,
  Crosshair,
  Anchor,
  Activity,
  MapPin,
  RefreshCw,
} from "lucide-react";
import TeamSettings, { defaultTeamConfig } from "./TeamSettings";
import { AnalysisViews, MatchDetail } from "./AnalysisViews";
import { demoConfig, demoMatches } from "@/lib/demo";
import { summarize } from "@/lib/stats";
import { championArt } from "@/lib/art";
import type { TeamConfig, Match } from "@/lib/types";
const nav = [
  { id: "home", name: "Vue d’ensemble", icon: LayoutDashboard },
  { id: "historique", name: "Historique", icon: History },
  { id: "drafts", name: "Drafts & synergies", icon: Layers3 },
  { id: "team", name: "Mon équipe", icon: UsersRound },
] as const;
const name = (id: string) => id.split("#")[0];
function portrait(champion: string) {
  return "/art/portraits/" + champion.toLowerCase() + ".webp";
}
export default function Dashboard() {
  const [tab, setTab] = useState<string>("home"),
    [matches, setMatches] = useState(demoMatches),
    [config, setConfig] = useState<TeamConfig | null>(null),
    [settings, open] = useState(false),
    [selected, select] = useState<Match | null>(null),
    [message, notify] = useState(""),
    [busy, loading] = useState(false);
  const request = useRef(0);
  async function sync(c: TeamConfig) {
    const seq = ++request.current;
    setConfig(c);
    setMatches([]);
    loading(true);
    notify("");
    open(false);
    try {
      const response = await fetch("/api/riot/weekend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(c),
      });
      const data = await response.json();
      if (seq !== request.current) return;
      if (!response.ok)
        throw Error(data.error || "Synchronisation impossible.");
      setMatches(data.matches);
      notify(data.warnings.join(" "));
    } catch (e) {
      if (seq === request.current)
        notify(e instanceof Error ? e.message : "Connexion impossible.");
    } finally {
      if (seq === request.current) loading(false);
    }
  }
  useEffect(() => {
    try {
      const raw = localStorage.getItem("nexus-five-team");
      if (raw) {
        const c = JSON.parse(raw);
        if (
          Array.isArray(c.riotIds) &&
          c.riotIds.length === 5 &&
          c.riotIds.every((s: unknown) => typeof s === "string") &&
          Number.isFinite(Date.parse(c.startDate)) &&
          Number.isFinite(Date.parse(c.endDate))
        ) {
          new Intl.DateTimeFormat("fr", { timeZone: c.timeZone });
          void sync(c);
        }
      }
    } catch {}
  }, []);
  const active = config ?? demoConfig,
    stats = summarize(matches),
    sorted = [...matches].sort((a, b) => b.startedAt - a.startedAt);
  const date = (v: string) =>
    new Date(v + "T12:00:00Z").toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const average = stats.games
    ? Math.round(
        matches.reduce((sum, m) => sum + m.durationSeconds, 0) /
          stats.games /
          60,
      )
    : 0;
  const metrics = [
    {
      icon: Target,
      label: "Winrate",
      value: Math.round(stats.winrate) + " %",
      sub: stats.wins + " V / " + stats.losses + " D",
      color: "#53dfc7",
    },
    {
      icon: Swords,
      label: "Parties jouées",
      value: stats.games,
      sub: "Ranked Flex",
      color: "#69b8fa",
    },
    {
      icon: Activity,
      label: "KDA moyen",
      value: stats.kda.toLocaleString("fr", { maximumFractionDigits: 2 }),
      sub: "Équipe entière",
      color: "#c699fa",
    },
    {
      icon: Timer,
      label: "Durée moyenne",
      value: average + " min",
      sub: "Par partie",
      color: "#f1ba67",
    },
  ];
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          <Gem />
          <div>
            NEXUS <em>FIVE</em>
            <small>WEEKEND TRACKER</small>
          </div>
        </div>
        <div className="navlabel">ESPACE ÉQUIPE</div>
        <nav>
          {nav.map((n) => (
            <button
              key={n.id}
              data-active={tab === n.id}
              onClick={() => setTab(n.id)}
            >
              <n.icon />
              {n.name}
            </button>
          ))}
        </nav>
        <div className="navlabel rosterlabel">
          ROSTER <span>5 / 5</span>
        </div>
        <div className="roster">
          {active.riotIds.map((id) => {
            const p = stats.players.find((x) => x.riotId === id);
            return (
              <div key={id}>
                {p ? <img src={portrait(p.champion)} alt="" /> : <UsersRound />}
                <div>
                  <b>{name(id)}</b>
                  <small>{p?.role ?? "Joueur"}</small>
                </div>
              </div>
            );
          })}
        </div>
        <button className="sideconfig" onClick={() => open(true)}>
          <Settings2 /> Configurer l’équipe
        </button>
      </aside>
      <main className="main">
        <header>
          <span>
            Nexus Five <ChevronRight />{" "}
            <strong>{nav.find((n) => n.id === tab)?.name}</strong>
          </span>
          <span className="mode">
            <i />
            {config ? "Mon équipe" : "Mode démo"}
          </span>
        </header>
        <div className="workspace">
          <section className="hero">
            <div className="heroart" />
            <div className="heroin">
              <p className="eyebrow">
                <span /> RANKED FLEX · 5V5
              </p>
              <h1>BILAN DU WEEK-END</h1>
              <p className="herometa">
                <CalendarDays />
                {date(active.startDate)} – {date(active.endDate)}
                <i /> <MapPin />
                {active.region}
              </p>
            </div>
            <button className="herobtn" onClick={() => open(true)}>
              <Settings2 /> Paramètres
            </button>
          </section>
          {message && (
            <div role="alert" className="notice">
              {message}
            </div>
          )}
          {busy && <p role="status">Synchronisation avec Riot Games…</p>}
          {config && !busy && (
            <button className="refresh" onClick={() => sync(config)}>
              <RefreshCw size={14} /> Actualiser les données
            </button>
          )}
          {tab === "home" ? (
            <>
              <div className="sectionheading">
                <span className="eyebrow">PERFORMANCE</span>
                <h2>Vue d’ensemble</h2>
              </div>
              <div className="metrics">
                {metrics.map((m) => (
                  <div
                    className="metric"
                    key={m.label}
                    style={{ "--accent": m.color } as React.CSSProperties}
                  >
                    <span>
                      <m.icon />
                      {m.label}
                    </span>
                    <b>{m.value}</b>
                    <small>{m.sub}</small>
                  </div>
                ))}
              </div>
              <div className="sectionheading">
                <span className="eyebrow gold">HALL OF FAME</span>
                <h2>Records du week-end</h2>
              </div>
              <div className="records">
                {stats.records.map((r, i) => {
                  const Icon = [Crown, Crosshair, Anchor][i];
                  return (
                    <article
                      key={r.title}
                      className={"record record" + i}
                      style={{
                        backgroundImage: r.champion
                          ? "linear-gradient(90deg,#0b1421 4%,#0b1421dc 38%,#0b142110), url(" +
                            championArt(r.champion) +
                            ")"
                          : undefined,
                      }}
                    >
                      <Icon />
                      <h3>{r.title}</h3>
                      <b>{r.winners.map(name).join(", ") || "—"}</b>
                      <small>
                        {r.value ?? "—"} {r.unit}
                      </small>
                    </article>
                  );
                })}
              </div>
              <div className="sectionheading horizontal">
                <div>
                  <span className="eyebrow">CHRONOLOGIE</span>
                  <h2>Dernières parties</h2>
                </div>
                <button onClick={() => setTab("historique")}>
                  Tout voir <ArrowUpRight />
                </button>
              </div>
              <div className="recent">
                {sorted.slice(0, 4).map((m) => (
                  <button key={m.id} onClick={() => select(m)}>
                    <strong className={m.win ? "won" : "lost"}>
                      {m.win ? "Victoire" : "Défaite"}
                    </strong>
                    <span>
                      {new Date(m.startedAt).toLocaleString("fr", {
                        weekday: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: active.timeZone,
                      })}
                    </span>
                    <div className="faces">
                      {m.players.map((p) => (
                        <img
                          key={p.riotId}
                          src={portrait(p.champion)}
                          alt={p.champion}
                        />
                      ))}
                    </div>
                    <span>{Math.floor(m.durationSeconds / 60)} min</span>
                    <ChevronRight />
                  </button>
                ))}
                {!sorted.length && (
                  <p>Aucune partie à afficher pour cette sélection.</p>
                )}
              </div>
            </>
          ) : tab === "team" ? (
            <>
              <div className="sectionheading">
                <h2>Mon équipe</h2>
              </div>
              <div className="recent">
                {active.riotIds.map((id) => {
                  const p = stats.players.find((p) => p.riotId === id);
                  return (
                    <div className="teamrow" key={id}>
                      <b>{id}</b>
                      <span>{p?.soloKills ?? "—"} solo kills</span>
                      <span>Record de kills · {p?.bestKills ?? "—"}</span>
                    </div>
                  );
                })}
              </div>
              <button className="refresh" onClick={() => open(true)}>
                Configurer les joueurs
              </button>
            </>
          ) : (
            <AnalysisViews
              view={tab === "drafts" ? "drafts" : "historique"}
              matches={sorted}
              onMatch={select}
              timeZone={active.timeZone}
            />
          )}
        </div>
      </main>
      {settings && (
        <TeamSettings
          config={config ?? defaultTeamConfig()}
          onClose={() => open(false)}
          onSave={(c) => {
            try {
              localStorage.setItem("nexus-five-team", JSON.stringify(c));
            } catch {}
            void sync(c);
          }}
        />
      )}
      {selected && (
        <MatchDetail
          match={selected}
          onClose={() => select(null)}
          timeZone={active.timeZone}
        />
      )}
    </div>
  );
}
