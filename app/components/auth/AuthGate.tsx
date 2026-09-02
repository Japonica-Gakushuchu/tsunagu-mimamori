"use client";

import { useEffect, useState, type ReactNode } from "react";
import { getSupabaseBrowserClient, getSupabaseBrowserConfig } from "../../lib/supabase-browser";
import { loginPath } from "../../lib/auth-navigation";

type AuthGateStatus = "checking" | "authenticated" | "configuration_error";

export function AuthGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthGateStatus>(() => (
    getSupabaseBrowserConfig() ? "checking" : "configuration_error"
  ));

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    let active = true;
    const returnPath = `${window.location.pathname}${window.location.search}`;

    void supabase.auth.getUser().then(({ data, error }) => {
      if (!active) return;
      if (!error && data.user) {
        setStatus("authenticated");
        return;
      }
      window.location.replace(loginPath(returnPath));
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (session?.user) {
        setStatus("authenticated");
      } else if (event === "SIGNED_OUT") {
        window.location.replace(loginPath(returnPath));
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return (
    <div className={`auth-gate auth-gate-${status}`}>
      <div className="auth-gate-content" aria-hidden={status === "authenticated" ? undefined : true}>
        {children}
      </div>
      {status !== "authenticated" ? (
        <div className="auth-gate-cover" role="status" aria-live="polite">
          <span className="auth-loading-mark" aria-hidden="true"><i /><i /><b /></span>
          {status === "configuration_error" ? (
            <>
              <strong>ログイン設定を確認しています</strong>
              <p>Supabaseの公開キーを設定すると、Googleアカウントで利用できます。</p>
            </>
          ) : (
            <>
              <strong>ログイン状態を確認しています</strong>
              <p>少しだけお待ちください。</p>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
