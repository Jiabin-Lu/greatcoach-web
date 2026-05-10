import { useMemo, useState } from "react";
import { DEFAULT_PERSONA_ID, PERSONAS, getPersona } from "./personas";

export function App() {
  const [selectedId, setSelectedId] = useState(DEFAULT_PERSONA_ID);
  const selected = useMemo(() => getPersona(selectedId), [selectedId]);

  return (
    <main>
      <section className="hero">
        <p className="eyebrow">Greatcoach</p>
        <h1>Coaching conversations with great minds from history.</h1>
        <p className="lede">
          Pick a mentor. Bring a real problem. Walk away with a thinking partner who
          shaped how the world thinks.
        </p>

        <div className="persona-picker" role="radiogroup" aria-label="Choose a coach">
          {PERSONAS.map((p) => {
            const isActive = p.id === selectedId;
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={isActive}
                className={`persona-card${isActive ? " is-active" : ""}`}
                style={{ borderColor: isActive ? p.accentColor : "transparent" }}
                onClick={() => setSelectedId(p.id)}
              >
                <span
                  className="persona-avatar"
                  style={{ background: p.accentColor }}
                  aria-hidden="true"
                >
                  {p.avatarInitials}
                </span>
                <span className="persona-meta">
                  <span className="persona-name">{p.name}</span>
                  <span className="persona-era">{p.era}</span>
                </span>
              </button>
            );
          })}
        </div>

        {selected ? (
          <blockquote className="persona-opener">
            <span aria-hidden="true">&ldquo;</span>
            {selected.openings[0]}
            <span aria-hidden="true">&rdquo;</span>
            <footer>— {selected.name}</footer>
          </blockquote>
        ) : null}

        <p className="status">
          Status: persona system v1 live. Chat wiring lands next in{" "}
          <a href="https://github.com/Jiabin-Lu/greatcoach-web/issues">GRE-3</a>.
        </p>
      </section>
    </main>
  );
}
