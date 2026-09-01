import type { FamilyHomePayload } from "../types/family-care";

export const familyHomeMock: FamilyHomePayload = {
  status: "normal",
  status_message: "会話から、いつも通りの様子が見られました。",
  ai_insight: "今日は普段通りの様子です。庭の手入れについて明るく話していました。",
  conversation_summary:
    "昨夜はよく眠れ、朝食もしっかり食べたと話していました。午前中は庭の手入れをして、会話中も明るく落ち着いた様子でした。",
  conversation_topics: ["朝ごはん", "庭の手入れ", "週末の買い物"],
  daily_state: {
    meal: {
      label: "食事",
      summary: "朝ごはんをしっかり食べたと話していました",
      source: "self_reported",
    },
    outing: {
      label: "外出",
      summary: "今日は庭に出て手入れをしたそうです",
      source: "self_reported",
    },
    sleep: {
      label: "睡眠",
      summary: "昨夜はよく眠れたと話していました",
      source: "self_reported",
    },
    mood: {
      label: "気分",
      summary: "明るく落ち着いた様子が感じられました",
      source: "ai_observation",
    },
    activity: null,
    physical_condition: null,
  },
  baseline_changes: [
    {
      id: "outing-topic-change-2026-08-27",
      category: "conversation_topic",
      summary: "ここ2回、普段より外出についての話が少なくなっています。",
      comparison_window: "直近2回と普段の会話を比較",
      significance: "info",
    },
  ],
  family_shareable_observations: [
    {
      id: "mood-2026-08-27",
      summary: "受け答えは明るく、会話のテンポも普段通りでした。",
      source: "ai_observation",
    },
  ],
  last_call: {
    called_at: "2026-08-27T09:00:00+09:00",
    duration_seconds: 312,
  },
  care_recipient: {
    id: "recipient-mother",
    display_name: "お母さん",
    relationship_label: "母",
    avatar_initial: "母",
  },
};
