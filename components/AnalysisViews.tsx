"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  Check,
  ChevronRight,
  Clock3,
  Crosshair,
  Eye,
  Layers3,
  MessageSquareText,
  Swords,
  UsersRound,
  X,
} from "lucide-react";
import { coach, summarize } from "@/lib/stats";
import { ROLES, type Match } from "@/lib/types";
import styles from "./AnalysisViews.module.css";

const portraits = new Set([
  "camille",
  "viego",
  "ahri",
  "jinx",
  "thresh",
  "ornn",
  "vi",
  "orianna",
  "ashe",
  "leona",
]);
const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

function Portrait({ champion }: { champion: string }) {
  const name = champion.toLowerCase();
  return portraits.has(name) ? (
    <img
      className={styles.portrait}
      src={"/art/portraits/" + name + ".webp"}
      alt=""
      width={38}
      height={38}
    />
  ) : (
    <span aria-hidden="true" className={styles.initial}>
      {champion.slice(0, 2)}
    </span>
  );
}

function Result({ win }: { win: boolean }) {
  return (
    <span className={win ? styles.win : styles.loss}>
      {win ? <Check size={14} /> : <X size={14} />}{" "}
      {win ? "Victoire" : "Défaite"}
    </span>
  );
}

function duration(seconds: number) {
  return (
    Math.floor(seconds / 60) +
    " min " +
    String(seconds % 60).padStart(2, "0") +
    " s"
  );
}

function Rate({ wins, games }: { wins: number; games: number }) {
  const pct = games ? (wins / games) * 100 : 0;
  return (
    <div className={styles.rate}>
      <strong>{number.format(pct)} %</strong>
      <span className={styles.track} aria-hidden="true">
        <i style={{ width: pct + "%" }} />
      </span>
      <small>
        {wins} V · {games - wins} D
      </small>
    </div>
  );
}

function Drafts({ matches }: { matches: Match[] }) {
  const { champions, synergies } = useMemo(() => summarize(matches), [matches]);
  const [duo, setDuo] = useState("");
  const [expanded, setExpanded] = useState(false);
  const pairs = [...new Set(synergies.map((s) => s.roles.join(" + ")))];
  const options = synergies.filter((s) => !duo || s.roles.join(" + ") === duo);
  const visible = expanded ? options : options.slice(0, 6);
  return (
    <>
      <section className={styles.panel}>
        <div className={styles.panelTitle}>
          <Layers3 size={21} />
          <h3>Champions les plus joués</h3>
        </div>
        <p className={styles.hint}>
          Le profil du pick compare le rôle joué aux rôles habituels du
          champion.
        </p>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption className={styles.sr}>
              Résultats de l’équipe pour chaque champion et rôle
            </caption>
            <thead>
              <tr>
                <th>Champion</th>
                <th>Rôle</th>
                <th>Parties</th>
                <th>Winrate</th>
                <th>Profil du pick</th>
              </tr>
            </thead>
            <tbody>
              {champions.map((c) => (
                <tr key={c.champion + "-" + c.role}>
                  <td>
                    <span className={styles.champ}>
                      <Portrait champion={c.champion} />
                      {c.champion}
                    </span>
                  </td>
                  <td>{c.role}</td>
                  <td>{c.games}</td>
                  <td>
                    <Rate wins={c.wins} games={c.games} />
                  </td>
                  <td>
                    <span
                      className={
                        c.pick === "Exotique" ? styles.exotic : styles.pick
                      }
                    >
                      {c.pick}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className={styles.panel}>
        <div className={styles.panelHeading}>
          <div className={styles.panelTitle}>
            <UsersRound size={21} />
            <h3>Synergies de rôles</h3>
          </div>
          <select
            aria-label="Filtrer par duo de rôles"
            className={styles.select}
            value={duo}
            onChange={(e) => {
              setDuo(e.target.value);
              setExpanded(false);
            }}
          >
            <option value="">Tous les duos</option>
            {pairs.map((pair) => (
              <option key={pair}>{pair}</option>
            ))}
          </select>
        </div>
        <p className={styles.hint}>
          Comparez les duos de champions joués ensemble à ces postes. Le nombre
          de parties indique la taille de l’échantillon.
        </p>
        <div className={styles.synergies}>
          {visible.map((s) => (
            <article
              key={s.roles.join("-") + ":" + s.champions.join("-")}
              className={styles.synergy}
            >
              <div className={styles.duoFaces}>
                <Portrait champion={s.champions[0]} />
                <Portrait champion={s.champions[1]} />
              </div>
              <div>
                <small>{s.roles.join(" + ")}</small>
                <strong>{s.champions.join(" + ")}</strong>
                <small>
                  {s.games} partie{s.games > 1 ? "s" : ""}
                </small>
              </div>
              <Rate wins={s.wins} games={s.games} />
            </article>
          ))}
        </div>
        {options.length > 6 && (
          <button
            className={styles.more}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded
              ? "Réduire la liste"
              : "Afficher les " + options.length + " combinaisons"}
            <ArrowDown size={16} />
          </button>
        )}
      </section>
    </>
  );
}

function History({
  matches,
  onMatch,
  timeZone,
}: {
  matches: Match[];
  onMatch: (m: Match) => void;
  timeZone: string;
}) {
  const [result, setResult] = useState("all");
  const date = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone,
  });
  const hour = new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });
  const filtered = [...matches]
    .sort((a, b) => b.startedAt - a.startedAt)
    .filter((m) => result === "all" || m.win === (result === "win"));
  return (
    <section className={styles.panel}>
      <div className={styles.panelHeading}>
        <div className={styles.panelTitle}>
          <Swords size={21} />
          <h3>Parties du week-end</h3>
        </div>
        <select
          className={styles.select}
          aria-label="Filtrer par résultat"
          value={result}
          onChange={(e) => setResult(e.target.value)}
        >
          <option value="all">Tous les résultats</option>
          <option value="win">Victoires</option>
          <option value="loss">Défaites</option>
        </select>
      </div>
      {!filtered.length && (
        <p className={styles.hint}>Aucune partie avec ce résultat.</p>
      )}
      {filtered.map((m, i) => (
        <div key={m.id}>
          {(i === 0 ||
            date.format(filtered[i - 1].startedAt) !==
              date.format(m.startedAt)) && (
            <h4 className={styles.day}>{date.format(m.startedAt)}</h4>
          )}
          <button className={styles.historyRow} onClick={() => onMatch(m)}>
            <Result win={m.win} />
            <span className={styles.time}>{hour.format(m.startedAt)}</span>
            <span className={styles.faces} aria-hidden="true">
              {m.players.map((p) => (
                <Portrait key={p.riotId} champion={p.champion} />
              ))}
            </span>
            <span className={styles.matchLength}>
              <Clock3 size={14} />
              {duration(m.durationSeconds)}
            </span>
            <ChevronRight className={styles.gold} size={16} />
            <span className={styles.sr}>Voir le détail de la partie</span>
          </button>
        </div>
      ))}
    </section>
  );
}

export function AnalysisViews({
  view,
  matches,
  onMatch,
  timeZone,
}: {
  view: "drafts" | "historique";
  matches: Match[];
  onMatch: (m: Match) => void;
  timeZone: string;
}) {
  return (
    <div className={styles.view}>
      <h2 className={styles.viewTitle}>
        {view === "drafts" ? "Drafts & synergies" : "Historique des matchs"}
      </h2>
      {!matches.length ? (
        <div className={styles.panel}>
          Aucune partie en commun sur cette période.
        </div>
      ) : view === "drafts" ? (
        <Drafts matches={matches} />
      ) : (
        <History matches={matches} onMatch={onMatch} timeZone={timeZone} />
      )}
    </div>
  );
}

export function MatchDetail({
  match,
  onClose,
  timeZone,
}: {
  match: Match;
  onClose: () => void;
  timeZone: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const current = dialog.current;
    const before = document.body.style.overflow;
    current?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      current?.close();
      document.body.style.overflow = before;
    };
  }, []);
  const date = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });
  const players = [...match.players].sort(
    (a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role),
  );
  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="match-detail-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <div className={styles.dialogHeader}>
        <div>
          <div className={styles.meta}>
            <Result win={match.win} />
            <span>Ranked Flex 5v5</span>
          </div>
          <h2 id="match-detail-title" className={styles.viewTitle}>
            Coach post-game
          </h2>
          <p className={styles.caption}>
            {date.format(match.startedAt)} · {duration(match.durationSeconds)}
          </p>
        </div>
        <button
          className={styles.close}
          aria-label="Fermer le détail de la partie"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      <div className={styles.players}>
        {players.map((p) => (
          <article className={styles.player} key={p.riotId}>
            <div className={styles.playerLine}>
              <Portrait champion={p.champion} />
              <div className={styles.playerName}>
                <h3>{p.riotId}</h3>
                <span>
                  {p.role} · {p.champion}
                </span>
              </div>
              <div className={styles.kda}>
                <strong>
                  {p.kills} / {p.deaths} / {p.assists}
                </strong>
                <small>K / D / A</small>
              </div>
            </div>
            <div className={styles.metrics}>
              <span>
                <Crosshair size={13} />
                {p.cs} CS
              </span>
              <span>
                <Eye size={14} />
                Vision {p.visionScore}
              </span>
              <span>Solo kills {p.soloKills ?? "—"}</span>
              <span>Morts avant 15 min {p.earlyDeaths ?? "—"}</span>
            </div>
            <div className={styles.advice}>
              <MessageSquareText size={16} />
              <p>{coach(p, match.durationSeconds)}</p>
            </div>
          </article>
        ))}
      </div>
    </dialog>
  );
}
