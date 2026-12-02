"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { REGIONS, type TeamConfig } from "../lib/types";

type Props = {
  config: TeamConfig;
  onClose: () => void;
  onSave: (config: TeamConfig) => void;
};

function isoDay(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export function defaultTeamConfig(): TeamConfig {
  const saturday = new Date();
  saturday.setDate(saturday.getDate() - ((saturday.getDay() + 1) % 7));
  const sunday = new Date(saturday);
  sunday.setDate(sunday.getDate() + 1);
  return {
    riotIds: Array(5).fill(""),
    region: "EUW1",
    startDate: isoDay(saturday),
    endDate: isoDay(sunday),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  };
}

export default function TeamSettings({ config, onClose, onSave }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [values, setValues] = useState<TeamConfig>(() => ({
    ...config,
    riotIds: [...config.riotIds],
  }));
  const [error, setError] = useState("");

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      element?.close();
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  function change<K extends keyof TeamConfig>(key: K, value: TeamConfig[K]) {
    setValues((previous) => ({ ...previous, [key]: value }));
    setError("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    function invalid(field: string, message: string) {
      setError(message);
      (form.elements.namedItem(field) as HTMLElement | null)?.focus();
    }
    const ids = values.riotIds.map((id) => id.trim());
    const seen = new Set<string>();
    for (const [index, id] of ids.entries()) {
      if (
        !/^[^#]+#[^#]+$/u.test(id) ||
        id.split("#").some((part) => !part.trim())
      ) {
        return invalid(
          "riot-" + index,
          "Saisissez le Riot ID complet du joueur " +
            (index + 1) +
            ", au format Pseudo#TAG.",
        );
      }
      ids[index] = id
        .split("#")
        .map((part) => part.trim())
        .join("#");
      const normalized = ids[index].normalize("NFC").toLowerCase();
      if (seen.has(normalized))
        return invalid(
          "riot-" + index,
          "Chaque joueur doit avoir un Riot ID différent.",
        );
      seen.add(normalized);
    }
    const start = new Date(values.startDate + "T00:00:00Z");
    const end = new Date(values.endDate + "T00:00:00Z");
    const days = (end.getTime() - start.getTime()) / 86400000;
    if (![0, 6].includes(start.getUTCDay()))
      return invalid(
        "start",
        "Choisissez un samedi ou un dimanche comme date de début.",
      );
    if (![0, 6].includes(end.getUTCDay()) || !(days >= 0 && days <= 1)) {
      return invalid(
        "end",
        "Choisissez une date de fin dans le même week-end, égale ou postérieure à la date de début.",
      );
    }
    const timeZone = values.timeZone.trim();
    try {
      new Intl.DateTimeFormat("fr-FR", { timeZone });
    } catch {
      return invalid(
        "zone",
        "Saisissez un fuseau horaire valide, par exemple Europe/Paris.",
      );
    }
    onSave({ ...values, timeZone, riotIds: ids });
  }

  return (
    <dialog
      className="settings"
      ref={dialog}
      aria-labelledby="team-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target !== dialog.current) return;
        const rect = dialog.current.getBoundingClientRect();
        if (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        )
          onClose();
      }}
    >
      <div className="dialogHead">
        <h2 id="team-dialog-title">Configurer l’équipe</h2>
        <button
          type="button"
          className="close"
          onClick={onClose}
          aria-label="Fermer"
        >
          ×
        </button>
      </div>
      <form onSubmit={submit}>
        <p className="intro">
          Renseignez les cinq Riot IDs pour retrouver vos parties de Flex en
          équipe.
        </p>
        <fieldset>
          <legend>Les cinq joueurs</legend>
          <div className="players">
            {values.riotIds.map((id, i) => (
              <label className="player" key={i}>
                <span>Joueur {i + 1}</span>
                <input
                  name={"riot-" + i}
                  placeholder="Pseudo#TAG"
                  value={id}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  onChange={(event) =>
                    change(
                      "riotIds",
                      values.riotIds.map((oldId, idx) =>
                        idx === i ? event.target.value : oldId,
                      ),
                    )
                  }
                />
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Session du week-end</legend>
          <div className="pair">
            <label>
              Région
              <select
                value={values.region}
                onChange={(event) =>
                  change("region", event.target.value as TeamConfig["region"])
                }
              >
                {Object.entries(REGIONS).map(([region, route]) => (
                  <option key={region} value={region}>
                    {region} / {route}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Fuseau horaire
              <input
                name="zone"
                list="team-zones"
                required
                value={values.timeZone}
                onChange={(event) => change("timeZone", event.target.value)}
              />
              <datalist id="team-zones">
                {[
                  "Europe/Paris",
                  "Europe/London",
                  "America/Montreal",
                  "America/New_York",
                  "America/Los_Angeles",
                  "Asia/Seoul",
                  "UTC",
                ].map((zone) => (
                  <option key={zone} value={zone} />
                ))}
              </datalist>
            </label>
            <label>
              Du
              <input
                type="date"
                name="start"
                value={values.startDate}
                required
                onChange={(event) => change("startDate", event.target.value)}
              />
            </label>
            <label>
              Au (inclus)
              <input
                type="date"
                name="end"
                min={values.startDate}
                value={values.endDate}
                required
                onChange={(event) => change("endDate", event.target.value)}
              />
            </label>
          </div>
        </fieldset>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button type="button" className="cancel" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className="save">
            Enregistrer et synchroniser
          </button>
        </div>
      </form>
      <style jsx>{`
        .settings {
          color-scheme: dark;
          margin: auto;
          position: fixed;
          inset: 0;
          width: min(520px, calc(100vw - 24px));
          max-height: calc(100dvh - 32px);
          overflow: auto;
          padding: 24px;
          border: 1px solid #35404b;
          border-radius: 12px;
          color: #edf2f6;
          background: #101923;
          box-shadow: 0 24px 96px #0009;
        }
        .settings::backdrop {
          background: rgb(3 8 15 / 78%);
          backdrop-filter: blur(4px);
        }
        .dialogHead,
        .actions {
          display: flex;
          gap: 12px;
          align-items: center;
          justify-content: space-between;
        }
        h2 {
          margin: 0;
          font-size: 24px;
          letter-spacing: -0.025em;
          font-weight: 700;
        }
        .intro {
          font-size: 14px;
          line-height: 1.5;
          margin: 8px 0 20px;
          color: #aebdca;
        }
        button {
          cursor: pointer;
          font-family: inherit;
        }
        .close {
          border: 0;
          color: #aebdca;
          background: transparent;
          padding: 0;
          width: 36px;
          height: 36px;
          font-size: 28px;
          line-height: 1;
        }
        fieldset {
          margin: 0 0 18px;
          border: 0;
          padding: 0;
          min-width: 0;
        }
        legend {
          font-weight: 650;
          color: #dec38a;
          font-size: 14px;
          margin-bottom: 10px;
        }
        .players,
        .pair {
          display: grid;
          gap: 8px;
        }
        .pair {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }
        label {
          display: grid;
          gap: 4px;
          font-size: 13px;
          font-weight: 500;
          color: #bcc7d1;
          min-width: 0;
        }
        .player {
          grid-template-columns: 65px minmax(0, 1fr);
          align-items: center;
        }
        input,
        select {
          box-sizing: border-box;
          appearance: auto;
          width: 100%;
          min-width: 0;
          border: 1px solid #354352;
          background: #0c131d;
          color: #f0f3f5;
          border-radius: 6px;
          padding: 9px 10px;
          font: inherit;
          font-size: 14px;
        }
        input::placeholder {
          color: #81909e;
        }
        :is(button, input, select):focus-visible {
          outline: 2px solid #69c8d8;
          outline-offset: 2px;
        }
        .actions {
          justify-content: end;
          border-top: 1px solid #2d3946;
          padding-top: 16px;
        }
        .cancel,
        .save {
          font-size: 13px;
          padding: 10px 14px;
          font-weight: 650;
          border-radius: 5px;
        }
        .cancel {
          background: transparent;
          border: 1px solid #3c4855;
          color: #d3dee6;
        }
        .save {
          border: 1px solid #e6ca8e;
          background: #e6ca8e;
          color: #1d2226;
        }
        .save:hover {
          background: #f4dba3;
        }
        .error {
          margin: 0 0 14px;
          font-size: 13px;
          color: #ffb4a9;
        }
        @media (max-width: 440px) {
          .settings {
            padding: 17px;
          }
          .actions {
            flex-wrap: wrap;
          }
          input,
          select {
            font-size: 16px;
          }
        }
      `}</style>
    </dialog>
  );
}
