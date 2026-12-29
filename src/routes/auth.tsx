import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { Brand } from "@/components/kyc/brand";
import { InlineError } from "@/components/kyc/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage } from "@/lib/error-message";

const TITLE = "Sign in | KYCFlow AI";
const DESCRIPTION = "Sign in to start a demo application or review one.";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
  }),
  component: AuthPage,
});

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]!">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/applications", replace: true });
    });
  }, [navigate]);

  const run = async (action: () => Promise<boolean>) => {
    setBusy(true);
    setError(null);
    try {
      if (await action()) await navigate({ to: "/applications" });
    } catch (failure) {
      setError(errorMessage(failure, "We couldn't sign you in. Try again."));
    } finally {
      setBusy(false);
    }
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    void run(async () => {
      const result = creating
        ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } })
        : await supabase.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      if (!result.data.session) setSentTo(email);
      return result.data.session !== null;
    });
  };
  const social = (provider: "google" | "lovable") =>
    void run(async () => {
      const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
      if (result.error) throw result.error;
      return !result.redirected;
    });

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <Link to="/">
          <Brand />
        </Link>
        {sentTo ? (
          <div className="mt-8">
            <h1 className="text-2xl font-semibold">Check your email</h1>
            <p className="mt-2 text-muted-foreground">Open the link we sent to {sentTo} to finish creating your account.</p>
          </div>
        ) : (
          <>
            <h1 className="mt-8 text-2xl font-semibold">{creating ? "Create your account" : "Sign in"}</h1>
            <div className="mt-6 grid gap-3">
              <Button type="button" variant="outline" disabled={busy} onClick={() => social("google")} className="gap-2.5 border-[#747775] bg-[#FFFFFF] px-3 text-[#1F1F1F] hover:bg-[#FFFFFF] hover:text-[#1F1F1F]">
                <GoogleMark />
                Continue with Google
              </Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => social("lovable")}>
                <LovableMark className="size-[18px]!" />
                Continue with Lovable
              </Button>
            </div>
            <p className="my-5 text-center text-sm text-muted-foreground">or use your email</p>
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" name="email" type="email" autoComplete="email" required maxLength={255} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input id="password" name="password" type="password" autoComplete={creating ? "new-password" : "current-password"} required minLength={8} />
              </div>
              {error && <InlineError message={error} />}
              <Button type="submit" className="w-full" disabled={busy}>
                {creating ? "Create account" : "Sign in"}
              </Button>
            </form>
            <Button type="button" variant="link" className="mt-3 px-0" onClick={() => setCreating(!creating)}>
              {creating ? "I already have an account" : "Create an account"}
            </Button>
          </>
        )}
      </div>
    </main>
  );
}
