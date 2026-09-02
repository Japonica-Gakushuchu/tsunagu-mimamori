"use client";

import { useEffect, useState, type FormEvent } from "react";
import { getSupabaseBrowserClient } from "../../lib/supabase-browser";
import type {
  FamilyConversationContext,
  FamilyConversationContextList,
} from "../../types/family-conversation-context";

const ENDPOINT = "/api/family/conversation-context";
const MAX_ITEMS = 5;
const MAX_LENGTH = 160;

async function authorizedRequest(init: RequestInit = {}) {
  const supabase = getSupabaseBrowserClient();
  const { data } = supabase
    ? await supabase.auth.getSession()
    : { data: { session: null } };
  if (!data.session?.access_token) throw new Error("authentication_required");

  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("Authorization", `Bearer ${data.session.access_token}`);
  return fetch(ENDPOINT, { ...init, cache: "no-store", headers });
}

function isContext(value: unknown): value is FamilyConversationContext {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<FamilyConversationContext>;
  return typeof item.id === "string"
    && typeof item.content === "string"
    && item.status === "active"
    && typeof item.created_at === "string"
    && typeof item.updated_at === "string";
}

function isContextList(value: unknown): value is FamilyConversationContextList {
  if (!value || typeof value !== "object") return false;
  const list = value as Partial<FamilyConversationContextList>;
  return Array.isArray(list.items) && list.items.every(isContext);
}

export function FamilyConversationContextCard() {
  const [items, setItems] = useState<FamilyConversationContext[]>([]);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void authorizedRequest({ signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("load_failed");
        const value: unknown = await response.json();
        if (!isContextList(value)) throw new Error("invalid_response");
        setItems(value.items);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setErrorMessage("保存済みの内容を取得できませんでした。時間をおいて再度お試しください。");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const normalizedContent = content.trim();
  const characterCount = [...content].length;
  const atLimit = items.length >= MAX_ITEMS;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!normalizedContent || characterCount > MAX_LENGTH || atLimit || saving) return;
    setSaving(true);
    setFeedback("");
    setErrorMessage("");
    try {
      const response = await authorizedRequest({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: normalizedContent }),
      });
      const value: unknown = await response.json();
      if (!response.ok || !value || typeof value !== "object" || !isContext((value as { item?: unknown }).item)) {
        throw new Error("save_failed");
      }
      setItems((current) => [(value as { item: FamilyConversationContext }).item, ...current]);
      setContent("");
      setFeedback("MIMORIAに伝えました");
    } catch {
      setErrorMessage("保存できませんでした。入力内容を確認して再度お試しください。");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    if (deletingId) return;
    setDeletingId(id);
    setFeedback("");
    setErrorMessage("");
    try {
      const response = await authorizedRequest({
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!response.ok) throw new Error("delete_failed");
      setItems((current) => current.filter((item) => item.id !== id));
      setFeedback("登録した内容を削除しました");
    } catch {
      setErrorMessage("削除できませんでした。時間をおいて再度お試しください。");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="home-section family-context-card" aria-labelledby="family-context-title">
      <div className="family-context-heading">
        <span className="family-context-icon" aria-hidden="true">✦</span>
        <div>
          <h2 id="family-context-title">MIMORIAに伝えてほしいこと</h2>
          <p>次の会話で、自然な話題として使います。</p>
        </div>
      </div>

      <form className="family-context-form" onSubmit={save}>
        <label className="visually-hidden" htmlFor="family-context-input">
          MIMORIAに伝えてほしいこと
        </label>
        <textarea
          id="family-context-input"
          value={content}
          maxLength={MAX_LENGTH}
          rows={3}
          disabled={atLimit || saving}
          placeholder="例：今週末、孫の水泳大会があります"
          onChange={(event) => {
            setContent(event.target.value);
            setFeedback("");
            setErrorMessage("");
          }}
        />
        <div className="family-context-form-footer">
          <span>{characterCount}/{MAX_LENGTH}文字</span>
          <button
            className="family-context-save"
            type="submit"
            disabled={!normalizedContent || characterCount > MAX_LENGTH || atLimit || saving}
          >
            {saving ? "保存中…" : "MIMORIAに伝える"}
          </button>
        </div>
      </form>

      <div className="family-context-feedback" aria-live="polite" role="status">
        {feedback ? <p className="family-context-success">{feedback}</p> : null}
        {errorMessage ? <p className="family-context-error">{errorMessage}</p> : null}
        {atLimit ? <p>現在有効な話題は5件まで登録できます。追加する場合は1件削除してください。</p> : null}
      </div>

      <div className="family-context-list" aria-busy={loading}>
        <div className="family-context-list-heading">
          <h3>保存済みの内容</h3>
          <span>{items.length}/{MAX_ITEMS}件</span>
        </div>
        {loading ? <p className="family-context-empty">読み込み中…</p> : null}
        {!loading && items.length === 0 ? (
          <p className="family-context-empty">まだ登録されていません。</p>
        ) : null}
        {items.map((item) => (
          <article className="family-context-item" key={item.id}>
            <p>{item.content}</p>
            <button
              type="button"
              disabled={deletingId === item.id}
              onClick={() => void remove(item.id)}
            >
              {deletingId === item.id ? "削除中…" : "削除"}
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
