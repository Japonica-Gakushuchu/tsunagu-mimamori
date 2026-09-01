import type {
  CareStatus,
  DailyStateKey,
  DailyStateObservation,
  FamilyHomePayload,
} from "../types/family-care";

const TOKYO_TIME_ZONE = "Asia/Tokyo";
const REQUEST_TIMEOUT_MS = 5_000;

export type FamilyHomeConfig = {
  supabaseUrl: string;
  supabaseSecretKey: string;
  demoElderlyUserId: string;
  demoFamilyId: string;
};

type ElderlyUserRow = {
  id: string;
  name: string;
};

type ConversationRow = {
  id: string;
  started_at: string;
  ended_at: string | null;
  summary: string;
};

type DailyStateRow = {
  id: string;
  conversation_id: string;
  observed_at: string;
  overall_status: "normal" | "attention" | "review";
  meal_status: string;
  sleep_status: string;
  outing_status: string;
  mood_status: string;
  activity_status?: string;
  physical_condition_status?: string;
  ai_insight: string;
  family_summary: string;
};

type PublicTrendRow = {
  id: string;
  category: "meal" | "sleep" | "activity" | "outing" | "mood" | "physical_condition" | "speech" | "conversation_topic";
  window_days: number;
  observation_count: number;
  direction: "insufficient" | "stable" | "increased" | "decreased";
};

export class FamilyHomeConfigurationError extends Error {
  constructor() {
    super("Family home data source is not configured");
    this.name = "FamilyHomeConfigurationError";
  }
}

export class FamilyHomeNotFoundError extends Error {
  constructor() {
    super("Demo elderly user was not found");
    this.name = "FamilyHomeNotFoundError";
  }
}

class SupabaseQueryError extends Error {
  constructor(table: string, status: number) {
    super(`Supabase query failed for ${table} with HTTP ${status}`);
    this.name = "SupabaseQueryError";
  }
}

function validateConfig(config: FamilyHomeConfig) {
  if (
    !config.supabaseUrl
    || !config.supabaseSecretKey
    || !config.demoElderlyUserId
    || !config.demoFamilyId
  ) {
    throw new FamilyHomeConfigurationError();
  }

  try {
    const url = new URL(config.supabaseUrl);
    if (url.protocol !== "https:" && url.hostname !== "127.0.0.1" && url.hostname !== "localhost") {
      throw new FamilyHomeConfigurationError();
    }
  } catch (error) {
    if (error instanceof FamilyHomeConfigurationError) throw error;
    throw new FamilyHomeConfigurationError();
  }
}

function tokyoDate(value: Date | string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TOKYO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

function statusForFrontend(status: DailyStateRow["overall_status"]): CareStatus {
  return status === "review" ? "urgent_review" : status;
}

function observation(
  label: string,
  summary: string,
  source: DailyStateObservation["source"],
  observedAt: string,
): DailyStateObservation | null {
  if (!summary.trim()) return null;
  return { label, summary, source, observed_at: observedAt };
}

async function selectRows<T>(
  config: FamilyHomeConfig,
  table: string,
  query: Record<string, string>,
  fetchImpl: typeof fetch,
): Promise<T[]> {
  const baseUrl = config.supabaseUrl.endsWith("/")
    ? config.supabaseUrl
    : `${config.supabaseUrl}/`;
  const url = new URL(`rest/v1/${table}`, baseUrl);
  for (const [key, value] of Object.entries(query)) {
    url.searchParams.set(key, value);
  }

  let response: Response;
  try {
    response = await fetchImpl(url, {
      headers: {
        Accept: "application/json",
        apikey: config.supabaseSecretKey,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new SupabaseQueryError(table, 0);
  }

  if (!response.ok) {
    throw new SupabaseQueryError(table, response.status);
  }

  const rows: unknown = await response.json();
  if (!Array.isArray(rows)) {
    throw new SupabaseQueryError(table, response.status);
  }
  return rows as T[];
}

async function selectDailyStateRows(
  config: FamilyHomeConfig,
  elderlyUserFilter: string,
  fetchImpl: typeof fetch,
) {
  const commonQuery = {
    elderly_user_id: elderlyUserFilter,
    order: "observed_at.desc",
    limit: "1",
  };
  try {
    return await selectRows<DailyStateRow>(config, "daily_state", {
      select: "id,conversation_id,observed_at,overall_status,meal_status,sleep_status,outing_status,mood_status,activity_status,physical_condition_status,ai_insight,family_summary",
      ...commonQuery,
    }, fetchImpl);
  } catch {
    // A main-branch deploy can precede the database migration. Keep the existing
    // Home payload available until the additive columns are applied.
    return selectRows<DailyStateRow>(config, "daily_state", {
      select: "id,conversation_id,observed_at,overall_status,meal_status,sleep_status,outing_status,mood_status,ai_insight,family_summary",
      ...commonQuery,
    }, fetchImpl);
  }
}

function callDuration(conversation: ConversationRow | undefined) {
  if (!conversation?.ended_at) return 0;
  const duration = Math.floor(
    (new Date(conversation.ended_at).getTime() - new Date(conversation.started_at).getTime()) / 1_000,
  );
  return Number.isFinite(duration) ? Math.max(0, duration) : 0;
}

function trendSummary(trend: PublicTrendRow): string {
  const prefix = `直近${trend.window_days}日で、この話題の記録は${trend.observation_count}件です。`;
  switch (trend.direction) {
    case "stable":
      return `${prefix}期間の前半と後半で記録回数は同程度です。`;
    case "increased":
      return `${prefix}期間の前半より後半の記録回数が増えています。`;
    case "decreased":
      return `${prefix}期間の前半より後半の記録回数が減っています。`;
    case "insufficient":
      return `${prefix}傾向を判断するには、まだ情報が不足しています。`;
  }
}

export async function getFamilyHome(
  config: FamilyHomeConfig,
  options: { fetchImpl?: typeof fetch; now?: Date } = {},
): Promise<FamilyHomePayload> {
  validateConfig(config);
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? new Date();
  const elderlyUserFilter = `eq.${config.demoElderlyUserId}`;

  const [elderlyUsers, conversations, dailyStates, publicTrends] = await Promise.all([
    selectRows<ElderlyUserRow>(config, "elderly_user", {
      select: "id,name",
      id: elderlyUserFilter,
      limit: "1",
    }, fetchImpl),
    selectRows<ConversationRow>(config, "conversation", {
      select: "id,started_at,ended_at,summary",
      elderly_user_id: elderlyUserFilter,
      order: "started_at.desc",
      limit: "1",
    }, fetchImpl),
    selectDailyStateRows(config, elderlyUserFilter, fetchImpl),
    selectRows<PublicTrendRow>(config, "public_trends", {
      select: "id,category,window_days,observation_count,direction",
      family_id: `eq.${config.demoFamilyId}`,
      order: "refreshed_at.desc",
      limit: "20",
    }, fetchImpl),
  ]);

  const elderlyUser = elderlyUsers[0];
  if (!elderlyUser) throw new FamilyHomeNotFoundError();

  const latestConversation = conversations[0];
  const latestDailyState = dailyStates[0];
  const todayState = latestDailyState && tokyoDate(latestDailyState.observed_at) === tokyoDate(now)
    ? latestDailyState
    : undefined;

  const dailyState: Record<DailyStateKey, DailyStateObservation | null> = {
    meal: todayState
      ? observation("食事", todayState.meal_status, "self_reported", todayState.observed_at)
      : null,
    outing: todayState
      ? observation("外出", todayState.outing_status, "self_reported", todayState.observed_at)
      : null,
    sleep: todayState
      ? observation("睡眠", todayState.sleep_status, "self_reported", todayState.observed_at)
      : null,
    mood: todayState
      ? observation("気分", todayState.mood_status, "ai_observation", todayState.observed_at)
      : null,
    activity: todayState
      ? observation(
          "活動",
          todayState.activity_status ?? "",
          "self_reported",
          todayState.observed_at,
        )
      : null,
    physical_condition: todayState
      ? observation(
          "体調",
          todayState.physical_condition_status ?? "",
          "self_reported",
          todayState.observed_at,
        )
      : null,
  };

  const status = todayState ? statusForFrontend(todayState.overall_status) : "normal";
  const aiInsight = todayState?.ai_insight ?? "今日の会話データはまだありません。";

  return {
    status,
    status_message: todayState?.family_summary ?? "今日の会話データはまだありません。",
    ai_insight: aiInsight,
    conversation_summary: latestConversation?.summary ?? "会話要約はまだありません。",
    conversation_topics: [],
    daily_state: dailyState,
    baseline_changes: [
      ...(todayState
        ? [{
          id: todayState.id,
          category: "mood" as const,
          summary: aiInsight,
          comparison_window: "今日の会話から",
          significance: status === "normal"
            ? "info" as const
            : status === "urgent_review"
              ? "review" as const
              : "attention" as const,
        }]
        : []),
      ...publicTrends.map((trend) => ({
        id: trend.id,
        category: trend.category,
        summary: trendSummary(trend),
        comparison_window: `直近${trend.window_days}日（会話内の記録頻度）`,
        significance: "info" as const,
      })),
    ],
    family_shareable_observations: todayState?.mood_status
      ? [{ id: `${todayState.id}-mood`, summary: todayState.mood_status, source: "ai_observation" }]
      : [],
    last_call: latestConversation
      ? {
          called_at: latestConversation.started_at,
          duration_seconds: callDuration(latestConversation),
        }
      : null,
    care_recipient: {
      id: elderlyUser.id,
      display_name: elderlyUser.name,
      relationship_label: "ご家族",
      avatar_initial: elderlyUser.name.slice(0, 1) || "家",
    },
  };
}
