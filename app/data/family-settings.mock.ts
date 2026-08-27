import type { FamilySettingsPayload } from "../types/family-care";

export const familySettingsMock: FamilySettingsPayload = {
  call: {
    frequency: "週3回",
    time_window: "9:00〜11:00",
    duration_minutes: 5,
    no_answer_action: "10分後に再発信",
  },
  ai: {
    speaking_speed: "normal",
    personality: "good_listener",
    voice_gender: "female",
  },
  privacy: [
    { id: "general_health", label: "健康に関する一般的な話", description: "体調、食事、睡眠などの日常的な話", share_level: "family_share" },
    { id: "daily_life", label: "日常生活", description: "外出、家事、趣味、予定など", share_level: "family_share" },
    { id: "personal_worries", label: "個人的な悩み", description: "本人が個人的に相談した内容", share_level: "ai_only" },
    { id: "family_complaints", label: "家族への不満", description: "家族関係についての率直な話", share_level: "confirm_before_share" },
    { id: "money", label: "金銭について", description: "買い物、支払い、金銭上の相談", share_level: "ai_only" },
    { id: "important_safety", label: "安全上重要な話", description: "転びそうになったなど、確認が必要な話", share_level: "confirm_before_share" },
  ],
};
