export type CareStatus = "normal" | "attention" | "urgent_review";

export type ObservationSource = "self_reported" | "ai_observation";

export type DailyStateKey =
  | "meal"
  | "sleep"
  | "activity"
  | "outing"
  | "mood"
  | "physical_condition";

export type DailyStateObservation = {
  label: string;
  summary: string;
  source: ObservationSource;
  observed_at?: string;
};

export type BaselineChange = {
  id: string;
  category: DailyStateKey | "speech" | "conversation_topic";
  summary: string;
  comparison_window: string;
  significance: "info" | "attention" | "review";
};

export type FamilyShareableObservation = {
  id: string;
  summary: string;
  source: ObservationSource;
};

export type LastCall = {
  called_at: string;
  duration_seconds: number;
};

export type CareRecipient = {
  id: string;
  display_name: string;
  relationship_label: string;
  avatar_initial: string;
};

export type FamilyHomePayload = {
  status: CareStatus;
  status_message: string;
  ai_insight: string;
  conversation_summary: string;
  conversation_topics: string[];
  daily_state: Record<DailyStateKey, DailyStateObservation | null>;
  baseline_changes: BaselineChange[];
  family_shareable_observations: FamilyShareableObservation[];
  last_call: LastCall | null;
  care_recipient: CareRecipient;
};

export type DailyRecord = {
  id: string;
  date: string;
  status: CareStatus;
  status_message: string;
  conversation_summary: string;
  conversation_topics: string[];
  daily_state: Partial<Record<DailyStateKey, DailyStateObservation>>;
  baseline_changes: BaselineChange[];
  last_call: LastCall | null;
};

export type TrendState = "stable" | "slightly_decreased" | "increased" | "insufficient";

export type LongTermTrend = {
  category: "outing" | "appetite" | "speech" | "mood";
  label: string;
  state: TrendState;
  display: string;
  note: string;
};

export type FamilyRecordsPayload = {
  range: {
    from: string;
    to: string;
    time_zone: "Asia/Tokyo";
  };
  period_label: string;
  records: DailyRecord[];
  trends: LongTermTrend[];
  notifications: FamilyNotification[];
};

export type FamilyNotification = {
  id: string;
  level: "update" | "attention" | "review";
  label: string;
  message: string;
  created_at: string;
};

export type FamilyProfilePayload = {
  care_recipient: CareRecipient & {
    full_name: string;
    age: number | null;
    gender_label: string;
    phone_number: string;
    birthday: string;
    birth_date: string | null;
    location: string;
  };
  interests: string[];
  favorite_topics: string[];
  routines: string[];
  shared_memories: string[];
  private_memory_count: number;
};

export type FamilyProfileUpdateInput = {
  display_name: string;
  full_name: string;
  relationship_label: string;
  birth_date: string | null;
  gender_label: string;
  phone_number: string;
  location: string;
  interests: string[];
  favorite_topics: string[];
  routines: string[];
  shared_memories: string[];
};

export type PrivacyShareLevel = "family_share" | "ai_only" | "confirm_before_share";

export type PrivacyCategoryId =
  | "general_health"
  | "daily_life"
  | "personal_worries"
  | "family_complaints"
  | "money"
  | "important_safety";

export type PrivacyCategorySetting = {
  id: PrivacyCategoryId;
  label: string;
  description: string;
  share_level: PrivacyShareLevel;
};

export type FamilySettingsPayload = {
  call: {
    frequency: string;
    time_window: string;
    duration_minutes: number;
    no_answer_action: string;
  };
  ai: {
    speaking_speed: "slow" | "normal" | "fast";
    personality: "family_supporter" | "good_listener" | "calm_male" | "friendly_female";
    voice_gender: "female" | "male";
  };
  privacy: PrivacyCategorySetting[];
};

export type FamilySettingsPatch = {
  call?: Partial<FamilySettingsPayload["call"]>;
  ai?: Partial<FamilySettingsPayload["ai"]>;
  privacy?: Array<Pick<PrivacyCategorySetting, "id" | "share_level">>;
};
