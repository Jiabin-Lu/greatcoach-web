import { useCallback, useEffect, useMemo, useState } from "react";
import { DEFAULT_PERSONA_ID, PERSONAS, getPersona } from "./personas";
import { AuthProvider, useAuth } from "./lib/auth";
import { SignIn } from "./SignIn";
import {
  createConversation,
  listConversations,
  type Conversation,
} from "./lib/conversations";

export function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}

function Shell() {
  const { configured, loading, user, signOut } = useAuth();

  if (!configured) {
    return (
      <main>
        <SignIn />
      </main>
    );
  }
  if (loading) {
    return (
      <main>
        <section className="hero">
          <p className="eyebrow">Greatcoach</p>
          <p className="lede">Loading…</p>
        </section>
      </main>
    );
  }
  if (!user) {
    return (
      <main>
        <SignIn />
      </main>
    );
  }

  return (
    <main>
      <header className="topbar">
        <span className="eyebrow">Greatcoach</span>
        <span className="topbar-user">
          {user.email}
          <button type="button" className="link-btn" onClick={signOut}>
            Sign out
          </button>
        </span>
      </header>
      <SignedInHome />
    </main>
  );
}

function SignedInHome() {
  const [selectedId, setSelectedId] = useState(DEFAULT_PERSONA_ID);
  const selected = useMemo(() => getPersona(selectedId), [selectedId]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setConversations(await listConversations());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const onStart = useCallback(async () => {
    setCreating(true);
    setError(null);
    try {
      await createConversation(selectedId);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setCreating(false);
    }
  }, [selectedId, refresh]);

  return (
    <section className="hero">
      <h1>Pick a coach. Start a conversation.</h1>
      <p className="lede">
        Your past sessions are saved to your account. Chat wiring lands in GRE-3.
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

      <div className="actions">
        <button
          type="button"
          className="primary"
          onClick={onStart}
          disabled={creating}
        >
          {creating
            ? "Starting…"
            : `Start conversation with ${selected?.name ?? "coach"}`}
        </button>
      </div>

      <section className="history">
        <h2>Your conversations</h2>
        {error ? <p className="error">{error}</p> : null}
        {loading ? (
          <p>Loading…</p>
        ) : conversations.length === 0 ? (
          <p>No conversations yet. Start one above.</p>
        ) : (
          <ul className="conversation-list">
            {conversations.map((c) => {
              const persona = getPersona(c.persona_id);
              return (
                <li key={c.id}>
                  <span className="conversation-persona">
                    {persona?.name ?? c.persona_id}
                  </span>
                  <span className="conversation-meta">
                    {new Date(c.started_at).toLocaleString()}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </section>
  );
}
