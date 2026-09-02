"use client";

import type { Session } from "@supabase/supabase-js";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { getSupabaseBrowserClient } from "../../lib/supabase-browser";
import type { FamilyProfilePayload, FamilyProfileUpdateInput } from "../../types/family-care";
import { FamilyBottomNavigation, FamilyHeader, FamilyScreenShell } from "./FamilyChrome";

type ProfileLoadState = "loading" | "ready" | "unassigned" | "authentication_required" | "unavailable";
type ProfileSaveState = "idle" | "saving" | "success" | "error";

type ProfileDraft = {
  displayName: string;
  fullName: string;
  relationshipLabel: string;
  birthDate: string;
  genderLabel: string;
  phoneNumber: string;
  location: string;
  interests: string;
  favoriteTopics: string;
  routines: string;
  sharedMemories: string;
};

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isFamilyProfilePayload(value: unknown): value is FamilyProfilePayload {
  if (!value || typeof value !== "object") return false;
  const profile = value as Partial<FamilyProfilePayload>;
  const person = profile.care_recipient;
  return (
    !!person
    && typeof person.id === "string"
    && typeof person.display_name === "string"
    && typeof person.relationship_label === "string"
    && typeof person.full_name === "string"
    && (person.age === null || typeof person.age === "number")
    && typeof person.gender_label === "string"
    && typeof person.phone_number === "string"
    && typeof person.birthday === "string"
    && (person.birth_date === null || typeof person.birth_date === "string")
    && typeof person.location === "string"
    && isStringList(profile.interests)
    && isStringList(profile.favorite_topics)
    && isStringList(profile.routines)
    && isStringList(profile.shared_memories)
    && Number.isSafeInteger(profile.private_memory_count)
  );
}

async function profileErrorCode(response: Response) {
  try {
    const value = await response.json() as { error?: { code?: unknown } };
    return typeof value.error?.code === "string" ? value.error.code : "";
  } catch {
    return "";
  }
}

function draftFromProfile(profile: FamilyProfilePayload): ProfileDraft {
  return {
    displayName: profile.care_recipient.display_name,
    fullName: profile.care_recipient.full_name,
    relationshipLabel: profile.care_recipient.relationship_label,
    birthDate: profile.care_recipient.birth_date ?? "",
    genderLabel: profile.care_recipient.gender_label,
    phoneNumber: profile.care_recipient.phone_number,
    location: profile.care_recipient.location,
    interests: profile.interests.join("\n"),
    favoriteTopics: profile.favorite_topics.join("\n"),
    routines: profile.routines.join("\n"),
    sharedMemories: profile.shared_memories.join("\n"),
  };
}

function lines(value: string) {
  return value.split("\n").map((item) => item.trim()).filter(Boolean);
}

function updateInputFromDraft(draft: ProfileDraft): FamilyProfileUpdateInput {
  return {
    display_name: draft.displayName,
    full_name: draft.fullName,
    relationship_label: draft.relationshipLabel,
    birth_date: draft.birthDate || null,
    gender_label: draft.genderLabel,
    phone_number: draft.phoneNumber,
    location: draft.location,
    interests: lines(draft.interests),
    favorite_topics: lines(draft.favoriteTopics),
    routines: lines(draft.routines),
    shared_memories: lines(draft.sharedMemories),
  };
}

function displayValue(value: string) {
  return value || "未登録";
}

function ProfileDataState({
  state,
  retry,
}: {
  state: Exclude<ProfileLoadState, "ready">;
  retry: () => void;
}) {
  return (
    <div className="family-home-app family-subpage-app">
      <FamilyHeader />
      <main className="family-home-main family-subpage-main">
        <header className="family-page-heading"><h1>プロフィール</h1></header>
        <section className="home-data-state" aria-live="polite">
          {state === "loading" ? (
            <><span className="home-data-state-mark" aria-hidden="true">●</span><h2>プロフィールを読み込んでいます</h2><p>ログイン中のご家族に登録された情報を確認しています。</p></>
          ) : null}
          {state === "unassigned" ? (
            <><span className="home-data-state-mark" aria-hidden="true">＋</span><h2>見守り対象がまだ登録されていません</h2><p>ログインは完了しています。ご家族と見守り対象の登録について、MIMORIAの管理者へお問い合わせください。</p></>
          ) : null}
          {state === "authentication_required" ? (
            <><span className="home-data-state-mark" aria-hidden="true">↻</span><h2>ログイン状態を確認できませんでした</h2><p>もう一度Googleアカウントでログインしてください。</p><a className="home-data-state-action" href="/login?next=%2Fprofile">ログイン画面へ</a></>
          ) : null}
          {state === "unavailable" ? (
            <><span className="home-data-state-mark" aria-hidden="true">!</span><h2>プロフィールを取得できませんでした</h2><p>プロフィール情報は表示していません。通信状態を確認して、もう一度お試しください。</p><button className="home-data-state-action" type="button" onClick={retry}>再読み込み</button></>
          ) : null}
        </section>
      </main>
      <FamilyBottomNavigation active="profile" />
    </div>
  );
}

export function ProfileScreen() {
  const [profile, setProfile] = useState<FamilyProfilePayload | null>(null);
  const [loadState, setLoadState] = useState<ProfileLoadState>("loading");
  const [retryNonce, setRetryNonce] = useState(0);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [saveState, setSaveState] = useState<ProfileSaveState>("idle");
  const activeAuthUserId = useRef<string | null>(null);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    let active = true;
    let requestSequence = 0;

    async function loadProfile(session: Session | null) {
      const sequence = ++requestSequence;
      const authUserId = session?.user.id ?? null;
      activeAuthUserId.current = authUserId;
      setProfile(null);
      setDraft(null);
      setEditing(false);
      setSaveState("idle");

      if (!authUserId || !session?.access_token) {
        setLoadState("authentication_required");
        return;
      }
      setLoadState("loading");

      try {
        const response = await fetch("/api/family/profile", {
          cache: "no-store",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
        });
        if (!active || sequence !== requestSequence || activeAuthUserId.current !== authUserId) return;
        if (!response.ok) {
          const code = await profileErrorCode(response);
          if (!active || sequence !== requestSequence || activeAuthUserId.current !== authUserId) return;
          if (response.status === 401) setLoadState("authentication_required");
          else if (response.status === 403 && (code === "family_account_not_found" || code === "family_profile_not_found")) setLoadState("unassigned");
          else setLoadState("unavailable");
          return;
        }
        const payload: unknown = await response.json();
        if (!isFamilyProfilePayload(payload)) throw new Error("Invalid family profile response");
        if (!active || sequence !== requestSequence || activeAuthUserId.current !== authUserId) return;
        setProfile(payload);
        setDraft(draftFromProfile(payload));
        setLoadState("ready");
      } catch {
        if (!active || sequence !== requestSequence || activeAuthUserId.current !== authUserId) return;
        setLoadState("unavailable");
      }
    }

    if (!supabase) {
      activeAuthUserId.current = null;
      queueMicrotask(() => {
        if (!active) return;
        setProfile(null);
        setLoadState("unavailable");
      });
      return () => { active = false; };
    }

    void supabase.auth.getSession().then(({ data }) => loadProfile(data.session));
    const authListener = supabase.auth.onAuthStateChange((_event, session) => {
      const nextAuthUserId = session?.user.id ?? null;
      if (nextAuthUserId === activeAuthUserId.current) return;
      void loadProfile(session);
    });

    return () => {
      active = false;
      requestSequence += 1;
      authListener.data.subscription.unsubscribe();
    };
  }, [retryNonce]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !profile || saveState === "saving") return;
    const supabase = getSupabaseBrowserClient();
    const { data } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
    const session = data.session;
    const savingAuthUserId = session?.user.id ?? null;
    if (!savingAuthUserId || !session?.access_token || savingAuthUserId !== activeAuthUserId.current) {
      activeAuthUserId.current = null;
      setProfile(null);
      setDraft(null);
      setLoadState("authentication_required");
      return;
    }

    setSaveState("saving");
    try {
      const response = await fetch("/api/family/profile", {
        method: "PATCH",
        cache: "no-store",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(updateInputFromDraft(draft)),
      });
      if (activeAuthUserId.current !== savingAuthUserId) return;
      if (!response.ok) {
        const code = await profileErrorCode(response);
        if (activeAuthUserId.current !== savingAuthUserId) return;
        if (response.status === 401) {
          setProfile(null);
          setDraft(null);
          setLoadState("authentication_required");
          return;
        }
        if (response.status === 403 && (code === "family_account_not_found" || code === "family_profile_not_found")) {
          setProfile(null);
          setDraft(null);
          setLoadState("unassigned");
          return;
        }
        setSaveState("error");
        return;
      }
      const payload: unknown = await response.json();
      if (!isFamilyProfilePayload(payload)) throw new Error("Invalid family profile response");
      if (activeAuthUserId.current !== savingAuthUserId) return;
      setProfile(payload);
      setDraft(draftFromProfile(payload));
      setEditing(false);
      setSaveState("success");
    } catch {
      if (activeAuthUserId.current === savingAuthUserId) setSaveState("error");
    }
  }

  if (!profile || loadState !== "ready") {
    return <ProfileDataState state={loadState === "ready" ? "unavailable" : loadState} retry={() => { setLoadState("loading"); setRetryNonce((value) => value + 1); }} />;
  }

  const person = profile.care_recipient;
  const topics = [...profile.interests, ...profile.favorite_topics];
  const ageAndGender = [person.age === null ? "年齢未登録" : `${person.age}歳`, displayValue(person.gender_label)].join("・");

  return (
    <FamilyScreenShell
      active="profile"
      eyebrow="PROFILE"
      title="プロフィール"
      description="AIがその人らしい会話をするための、家族と本人が共有した情報です。"
    >
      <section className="family-panel profile-hero">
        <span className="profile-avatar profile-avatar-initial" aria-hidden="true">{person.avatar_initial}</span>
        <div><h2>{person.display_name}</h2><p>{ageAndGender}</p><small>家族との関係：{displayValue(person.relationship_label)}</small></div>
        <button type="button" className="soft-action-button" onClick={() => { setDraft(draftFromProfile(profile)); setEditing(true); setSaveState("idle"); }}><span aria-hidden="true">✎</span> 編集</button>
      </section>

      <p className={`profile-save-feedback profile-save-${saveState}`} role="status" aria-live="polite">
        {saveState === "success" ? "プロフィールを保存しました。" : saveState === "error" ? "保存できませんでした。入力内容と通信状態を確認してください。" : ""}
      </p>

      {editing && draft ? (
        <form className="family-panel profile-edit-form" onSubmit={saveProfile}>
          <div className="panel-heading-row"><div><h2>プロフィールを編集</h2><p>未登録の項目は空欄のまま保存できます。</p></div></div>
          <div className="profile-edit-grid">
            <label><span>表示名 *</span><input required maxLength={120} value={draft.displayName} onChange={(event) => setDraft({ ...draft, displayName: event.target.value })} /></label>
            <label><span>氏名</span><input maxLength={120} value={draft.fullName} onChange={(event) => setDraft({ ...draft, fullName: event.target.value })} /></label>
            <label><span>家族との関係</span><input maxLength={60} value={draft.relationshipLabel} onChange={(event) => setDraft({ ...draft, relationshipLabel: event.target.value })} /></label>
            <label><span>生年月日</span><input type="date" min="1900-01-01" max={new Date().toISOString().slice(0, 10)} value={draft.birthDate} onChange={(event) => setDraft({ ...draft, birthDate: event.target.value })} /></label>
            <label><span>性別（本人の表現）</span><input maxLength={40} value={draft.genderLabel} onChange={(event) => setDraft({ ...draft, genderLabel: event.target.value })} /></label>
            <label><span>電話番号</span><input type="tel" inputMode="tel" maxLength={32} value={draft.phoneNumber} onChange={(event) => setDraft({ ...draft, phoneNumber: event.target.value })} /></label>
            <label className="profile-edit-wide"><span>居住地</span><input maxLength={160} value={draft.location} onChange={(event) => setDraft({ ...draft, location: event.target.value })} /></label>
            <label><span>好きなこと（1行に1件・最大12件）</span><textarea maxLength={620} value={draft.interests} onChange={(event) => setDraft({ ...draft, interests: event.target.value })} /></label>
            <label><span>よく話すこと（1行に1件・最大12件）</span><textarea maxLength={620} value={draft.favoriteTopics} onChange={(event) => setDraft({ ...draft, favoriteTopics: event.target.value })} /></label>
            <label className="profile-edit-wide"><span>普段の生活（1行に1件・最大20件）</span><textarea maxLength={3220} value={draft.routines} onChange={(event) => setDraft({ ...draft, routines: event.target.value })} /></label>
            <label className="profile-edit-wide"><span>家族に共有するMemory（1行に1件・最大20件）</span><textarea maxLength={4020} value={draft.sharedMemories} onChange={(event) => setDraft({ ...draft, sharedMemories: event.target.value })} /></label>
          </div>
          <p className="memory-privacy-note">AIだけが記憶している内容は、この画面でも取得・表示・更新しません。</p>
          <div className="profile-edit-actions">
            <button type="button" disabled={saveState === "saving"} onClick={() => { setDraft(draftFromProfile(profile)); setEditing(false); setSaveState("idle"); }}>キャンセル</button>
            <button type="submit" disabled={saveState === "saving"}>{saveState === "saving" ? "保存中…" : "変更を保存"}</button>
          </div>
        </form>
      ) : null}

      <section className="family-panel profile-info-panel" aria-labelledby="profile-basic-title">
        <div className="panel-heading-row"><div><h2 id="profile-basic-title">基本情報</h2></div></div>
        <dl className="profile-info-list">
          <div><dt><span className="profile-info-icon profile-person-icon" aria-hidden="true" />氏名</dt><dd>{displayValue(person.full_name)}</dd></div>
          <div><dt><span className="profile-info-icon profile-phone-icon" aria-hidden="true" />電話番号</dt><dd>{displayValue(person.phone_number)}</dd></div>
          <div><dt><span className="profile-info-icon profile-calendar-icon" aria-hidden="true" />生年月日</dt><dd>{person.birthday}</dd></div>
          <div><dt><span className="profile-info-icon profile-home-icon" aria-hidden="true" />居住地</dt><dd>{displayValue(person.location)}</dd></div>
        </dl>
      </section>

      <section className="family-panel interests-panel" aria-labelledby="interests-title">
        <div className="panel-heading-row"><div><h2 id="interests-title">好きなこと・よく話すこと</h2></div></div>
        <div className="interest-group">{topics.length ? <ul>{topics.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul> : <p className="profile-empty-message">まだ登録されていません。</p>}</div>
      </section>

      <section className="family-panel routine-panel" aria-labelledby="routine-title">
        <div className="panel-heading-row"><div><h2 id="routine-title">普段の生活</h2></div></div>
        {profile.routines.length ? <ul className="routine-list">{profile.routines.map((routine, index) => <li key={`${index}-${routine}`}><span aria-hidden="true">✓</span>{routine}</li>)}</ul> : <p className="profile-empty-message">まだ登録されていません。</p>}
      </section>

      <section className="family-panel memory-panel" aria-labelledby="memory-title">
        <div className="panel-heading-row"><div><h2 id="memory-title">AIが覚えていること</h2></div></div>
        <div className="shared-memory-block">
          <span>家族にも共有されているMemory</span>
          {profile.shared_memories.length ? <ul>{profile.shared_memories.map((memory, index) => <li key={`${index}-${memory}`}>{memory}</li>)}</ul> : <p className="profile-empty-message">家族に共有されたMemoryはまだありません。</p>}
        </div>
        <div className="private-memory-row">
          <span className="lock-mark" aria-hidden="true" />
          <div><strong>AIだけが記憶している情報</strong><p>内容は家族には表示されません</p></div>
          <b>{profile.private_memory_count}件</b>
        </div>
        <p className="memory-privacy-note">本人が共有を許可していない内容は家族側には表示されません。</p>
      </section>
    </FamilyScreenShell>
  );
}
