"use client";

import { useState, type FormEvent } from "react";
import { getSupabaseBrowserClient } from "../../lib/supabase-browser";
import { FamilyBottomNavigation, FamilyHeader } from "./FamilyChrome";

async function errorMessage(response: Response) {
  try {
    const body = await response.json() as { error?: { message?: unknown } };
    if (typeof body.error?.message === "string") return body.error.message;
  } catch {
    // Use the safe fallback below.
  }
  return "ファミリーIDを確認して、もう一度お試しください。";
}

export function FamilySetupScreen() {
  const [familyId, setFamilyId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback("");
    const session = (await getSupabaseBrowserClient()?.auth.getSession())?.data.session;
    if (!session?.access_token) {
      window.location.assign("/login?next=%2Ffamily%2Fsetup");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/family/link", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ family_id: familyId.trim() }),
      });
      if (!response.ok) {
        setFeedback(await errorMessage(response));
        return;
      }
      window.location.replace("/");
    } catch {
      setFeedback("通信状態を確認して、もう一度お試しください。");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="family-home-app">
      <FamilyHeader />
      <main className="family-home-main family-subpage-main">
        <header className="family-page-heading">
          <p className="login-eyebrow">初回のみの設定</p>
          <h1>家族情報を追加</h1>
          <p>ご家族で共有しているファミリーIDを入力してください。</p>
        </header>

        <section className="home-data-state family-setup-card" aria-labelledby="family-setup-title">
          <span className="home-data-state-mark" aria-hidden="true">＋</span>
          <h2 id="family-setup-title">見守り対象とつながる</h2>
          <p>同じファミリーIDを持つGoogleアカウントから、登録された見守り情報を確認できるようになります。</p>
          <form className="family-link-form" onSubmit={submit}>
            <label htmlFor="setup-family-id">ファミリーID</label>
            <input
              id="setup-family-id"
              name="family-id"
              value={familyId}
              onChange={(event) => setFamilyId(event.target.value)}
              autoComplete="off"
              required
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
            />
            <button className="home-data-state-action" type="submit" disabled={submitting}>
              {submitting ? "追加しています…" : "家族情報を追加する"}
            </button>
            {feedback ? <p className="family-link-error" role="alert">{feedback}</p> : null}
          </form>
          <p className="family-setup-note">ファミリーIDだけでは情報は表示されません。ログイン中のGoogleアカウントと組み合わせて登録します。</p>
        </section>
      </main>
      <FamilyBottomNavigation active="settings" />
    </div>
  );
}
