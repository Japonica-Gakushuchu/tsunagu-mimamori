export type PocValidationCall = {
  conversation_id: string;
  started_at: string;
  duration_seconds: number;
  user_turn_count: number;
  ai_turn_count: number;
  call_sequence_number: number;
  initiated_by: "mimoria" | "user";
  explicit_positive: boolean;
  wants_to_talk_again: boolean;
  ai_rejection: boolean;
  asked_if_ai: boolean;
  requested_stop_contact: boolean;
};

export type PocValidationSummary = {
  person_id: string;
  contact_preference: "active" | "paused_by_user";
  total_calls: number;
  first_call_at: string | null;
  latest_call_at: string | null;
  calls_last_7d: number;
  calls_last_30d: number;
  total_duration_seconds: number;
  average_duration_seconds: number;
  user_initiated_calls: number;
  explicit_positive_calls: number;
  wants_to_talk_again_calls: number;
  ai_rejection_calls: number;
  asked_if_ai_calls: number;
  requested_stop_contact_calls: number;
  calls: PocValidationCall[];
};
