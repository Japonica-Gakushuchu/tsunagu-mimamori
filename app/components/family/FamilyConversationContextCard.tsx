"use client";

import { useEffect, useState, type FormEvent } from "react";
import { getSupabaseBrowserClient } from "../../lib/supabase-browser";
import type {
  FamilyConversationContext,
  FamilyConversationContextList,
  FamilyConversationContextResponse,
  FamilyConversationContextUsageMode,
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
    && (item.usage_mode === "one_time" || item.usage_mode === "ongoing")
    && (item.expires_at === null || typeof item.expires_at === "string")
    && (item.last_discussed_at === null || typeof item.last_discussed_at === "string")
    && typeof item.created_at === "string"
    && typeof item.updated_at === "string"
    && (
      item.latest_response === null
      || (
        typeof item.latest_response === "object"
        && typeof item.latest_response.summary === "string"
        && typeof item.latest_response.conversation_at === "string"
      )
    );
}

function tokyoDateInputValue(value = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
}

function formatExpirationDate(value: string) {
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "long",
    day: "numeric",
  }).format(new Date(value));
}

function isContextList(value: unknown): value is FamilyConversationContextList {
  if (!value || typeof value !== "object") return false;
  const list = value as Partial<FamilyConversationContextList>;
  return Array.isArray(list.items)
    && list.items.every(isContext)
    && Array.isArray(list.recent_responses)
    && list.recent_responses.every(isRecentResponse);
}

function isRecentResponse(value: unknown): value is FamilyConversationContextResponse {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<FamilyConversationContextResponse>;
  return typeof item.id === "string"
    && typeof item.content === "string"
    && item.status === "archived"
    && typeof item.archived_at === "string"
    && typeof item.latest_response === "object"
    && item.latest_response !== null
    && typeof item.latest_response.summary === "string"
    && typeof item.latest_response.conversation_at === "string";
}

export function FamilyConversationContextCard() {
  const [items, setItems] = useState<FamilyConversationContext[]>([]);
  const [recentResponses, setRecentResponses] =
    useState<FamilyConversationContextResponse[]>([]);
  const [content, setContent] = useState("");
  const [usageMode, setUsageMode] =
    useState<FamilyConversationContextUsageMode>("one_time");
  const [hasExpiry, setHasExpiry] = useState(false);
  const [expiresOn, setExpiresOn] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [endingId, setEndingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await authorizedRequest({ signal: controller.signal });
        if (!response.ok) throw new Error("load_failed");
        const value: unknown = await response.json();
        if (!isContextList(value)) throw new Error("invalid_response");
        setItems(value.items);
        setRecentResponses(value.recent_responses);
        setErrorMessage("");
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setErrorMessage("保存済みの内容を取得できませんでした。時間をおいて再度お試しください。");
      } finally {
        setLoading(false);
      }
    }
    void load();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 5_000);
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  const normalizedContent = content.trim();
  const characterCount = [...content].length;
  const atLimit = items.length >= MAX_ITEMS;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !normalizedContent
      || characterCount > MAX_LENGTH
      || (hasExpiry && !expiresOn)
      || atLimit
      || saving
    ) return;
    setSaving(true);
    setFeedback("");
    setErrorMessage("");
    try {
      const response = await authorizedRequest({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: normalizedContent,
          usage_mode: usageMode,
          expires_at: hasExpiry ? expiresOn : null,
        }),
      });
      const value: unknown = await response.json();
      if (!response.ok || !value || typeof value !== "object" || !isContext((value as { item?: unknown }).item)) {
        throw new Error("save_failed");
      }
      setItems((current) => [(value as { item: FamilyConversationContext }).item, ...current]);
      setContent("");
      setUsageMode("one_time");
      setHasExpiry(false);
      setExpiresOn("");
      setFeedback("MIMORIAに伝えました");
    } catch {
      setErrorMessage("保存できませんでした。入力内容を確認して再度お試しください。");
    } finally {
      setSaving(false);
    }
  }

  async function endTopic(id: string) {
    if (endingId) return;
    setEndingId(id);
    setFeedback("");
    setErrorMessage("");
    try {
      const response = await authorizedRequest({
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!response.ok) throw new Error("end_failed");
      setItems((current) => current.filter((item) => item.id !== id));
      setFeedback("この話題を終了しました");
    } catch {
      setErrorMessage("話題を終了できませんでした。時間をおいて再度お試しください。");
    } finally {
      setEndingId(null);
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
        <fieldset className="family-context-usage-mode" disabled={atLimit || saving}>
          <legend>この話題は</legend>
          <label>
            <input
              type="radio"
              name="family-context-usage-mode"
              value="one_time"
              checked={usageMode === "one_time"}
              onChange={() => setUsageMode("one_time")}
            />
            一度話したら完了
          </label>
          <label>
            <input
              type="radio"
              name="family-context-usage-mode"
              value="ongoing"
              checked={usageMode === "ongoing"}
              onChange={() => setUsageMode("ongoing")}
            />
            しばらく覚えておく
          </label>
        </fieldset>
        <div className="family-context-expiration">
          <span className="family-context-expiration-label">期限</span>
          <label className="family-context-no-expiry">
            <input
              type="checkbox"
              checked={!hasExpiry}
              disabled={atLimit || saving}
              onChange={(event) => {
                const withoutExpiry = event.target.checked;
                setHasExpiry(!withoutExpiry);
                setExpiresOn(withoutExpiry ? "" : tokyoDateInputValue());
              }}
            />
            期限なし
          </label>
          <input
            aria-label="期限の日付"
            type="date"
            min={tokyoDateInputValue()}
            value={expiresOn}
            disabled={!hasExpiry || atLimit || saving}
            required={hasExpiry}
            onChange={(event) => setExpiresOn(event.target.value)}
          />
        </div>
        <div className="family-context-form-footer">
          <span>{characterCount}/{MAX_LENGTH}文字</span>
          <button
            className="family-context-save"
            type="submit"
            disabled={
              !normalizedContent
              || characterCount > MAX_LENGTH
              || (hasExpiry && !expiresOn)
              || atLimit
              || saving
            }
          >
            {saving ? "保存中…" : "MIMORIAに伝える"}
          </button>
        </div>
      </form>

      <div className="family-context-feedback" aria-live="polite" role="status">
        {feedback ? <p className="family-context-success">{feedback}</p> : null}
        {errorMessage ? <p className="family-context-error">{errorMessage}</p> : null}
        {atLimit ? <p>現在有効な話題は5件まで登録できます。追加する場合は1件終了してください。</p> : null}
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
            <div className="family-context-item-copy">
              <span>あなたから</span>
              <p>「{item.content}」</p>
              <div className="family-context-lifecycle">
                <span>
                  {item.usage_mode === "one_time"
                    ? "一度話したら完了"
                    : "しばらく覚えておく"}
                </span>
                <span>
                  {item.expires_at
                    ? `期限：${formatExpirationDate(item.expires_at)}`
                    : "期限なし"}
                </span>
              </div>
              {item.latest_response ? (
                <div className="family-context-response">
                  <span>MIMORIAとの会話で・本人の反応</span>
                  <p>{item.latest_response.summary}</p>
                </div>
              ) : null}
            </div>
            <button
              type="button"
              disabled={endingId === item.id}
              onClick={() => void endTopic(item.id)}
            >
              {endingId === item.id ? "終了中…" : "この話題を終了"}
            </button>
          </article>
        ))}
      </div>

      {recentResponses.length > 0 ? (
        <div className="family-context-list family-context-response-history">
          <h3>最近の本人の反応</h3>
          {recentResponses.map((item) => (
            <article className="family-context-item" key={`response-${item.id}`}>
              <div className="family-context-item-copy">
                <span>あなたから</span>
                <p>「{item.content}」</p>
                <div className="family-context-response">
                  <span>MIMORIAとの会話で・本人の反応</span>
                  <p>{item.latest_response.summary}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
