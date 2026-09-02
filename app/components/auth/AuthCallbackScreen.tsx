"use client";

import { useEffect, useRef, useState } from "react";
import { safeReturnPath } from "../../lib/auth-navigation";
import { getSupabaseBrowserClient } from "../../lib/supabase-browser";
import { MimoriaLogo } from "../family/FamilyChrome";

export function AuthCallbackScreen() {
  const started = useRef(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const params = new URLSearchParams(window.location.search);
    const returnPath = safeReturnPath(params.get("next"));
    const providerError = params.get("error");
    const supabase = getSupabaseBrowserClient();

    async function completeLogin() {
      if (!supabase || providerError) {
        window.location.replace(`/login?error=${providerError === "access_denied" ? "access_denied" : "oauth"}`);
        return;
      }

      // The browser client detects the PKCE code in this URL and exchanges it
      // during initialization. getSession waits for that initialization.
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session) {
        setFailed(true);
        return;
      }

      window.location.replace(returnPath);
    }

    void completeLogin();
  }, []);

  return (
    <main className="login-page callback-page">
      <section className="callback-card" aria-live="polite">
        <span className="callback-brand"><MimoriaLogo variant="callback" /></span>
        {failed ? (
          <>
            <h1>ログインを完了できませんでした</h1>
            <p>認証情報を確認できませんでした。もう一度Googleログインをお試しください。</p>
            <a href="/login?error=oauth" className="callback-action">ログイン画面へ戻る</a>
          </>
        ) : (
          <>
            <span className="callback-spinner" aria-hidden="true" />
            <h1>ログインしています</h1>
            <p>Googleアカウントを確認しています。画面を閉じずにお待ちください。</p>
          </>
        )}
      </section>
    </main>
  );
}
