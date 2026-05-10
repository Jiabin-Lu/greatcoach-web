import { Auth } from "@supabase/auth-ui-react";
import { ThemeSupa } from "@supabase/auth-ui-shared";
import { getSupabase, supabaseConfigured } from "./lib/supabase";

export function SignIn() {
  if (!supabaseConfigured) {
    return (
      <section className="hero">
        <p className="eyebrow">Greatcoach</p>
        <h1>Sign in is not configured yet.</h1>
        <p className="lede">
          Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in
          <code> .env.local</code> and reload. See <code>README.md</code> for details.
        </p>
      </section>
    );
  }

  return (
    <section className="hero auth-hero">
      <p className="eyebrow">Greatcoach</p>
      <h1>Sign in to start coaching.</h1>
      <p className="lede">Your conversations are private to your account.</p>
      <div className="auth-card">
        <Auth
          supabaseClient={getSupabase()}
          appearance={{ theme: ThemeSupa }}
          providers={[]}
          magicLink
          showLinks
        />
      </div>
    </section>
  );
}
