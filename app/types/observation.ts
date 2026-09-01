export const OBSERVATION_EVENT_VERSION = "observation.created.v1" as const;

export const OBSERVATION_CATEGORIES = [
  "meal",
  "sleep",
  "activity",
  "outing",
  "mood",
  "physical_condition",
  "speech",
  "conversation_topic",
] as const;

export const OBSERVATION_SOURCES = ["self_reported", "ai_observation"] as const;

export type ObservationCategory = (typeof OBSERVATION_CATEGORIES)[number];
export type ObservationSource = (typeof OBSERVATION_SOURCES)[number];

export type ObservationInput = {
  event_id: string;
  event_version: typeof OBSERVATION_EVENT_VERSION;
  family_id: string;
  person_id: string;
  conversation_id?: string;
  category: ObservationCategory;
  source: ObservationSource;
  summary: string;
  numeric_value?: number;
  observed_at: string;
};
