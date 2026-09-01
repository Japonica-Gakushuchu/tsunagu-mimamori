export const CALL_RESULT_EVENT_VERSION = "call.result.v1" as const;

export const CALL_RESULT_DAILY_STATE_KEYS = [
  "meal",
  "sleep",
  "outing",
  "mood",
  "activity",
  "physical_condition",
] as const;

export type CallResultDailyStateKey =
  (typeof CALL_RESULT_DAILY_STATE_KEYS)[number];

export type CallResultInput = {
  event_version: typeof CALL_RESULT_EVENT_VERSION;
  conversation_id: string;
  family_id: string;
  person_id: string;
  started_at: string;
  ended_at: string;
  summary: string;
  overall_status: "normal" | "attention" | "review";
  daily_state: Record<CallResultDailyStateKey, string | null>;
  ai_insight: string;
  family_summary: string;
};
