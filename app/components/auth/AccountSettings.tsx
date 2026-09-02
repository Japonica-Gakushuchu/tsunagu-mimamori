"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "../../lib/supabase-browser";

export function AccountSettings() {
  const [email, setEmail] = useState("");
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    void supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ""));
  }, []);

  async function signOut() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setIsSigningOut(true);
    await supabase.auth.signOut();
    window.location.replace("/login");
  }

  return (
    <section className="family-panel account-settings-panel" aria-labelledby="account-settings-title">
      <div>
        <span className="account-settings-icon" aria-hidden="true"><i /><b /></span>
        <div>
          <h2 id="account-settings-title">アカウント</h2>
          <p>{email || "Googleアカウントでログイン中"}</p>
        </div>
      </div>
      <button type="button" onClick={() => void signOut()} disabled={isSigningOut}>
        {isSigningOut ? "ログアウト中…" : "ログアウト"}
      </button>
    </section>
  );
}
