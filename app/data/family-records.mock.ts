import type { FamilyRecordsPayload } from "../types/family-care";

export const familyRecordsMock: FamilyRecordsPayload = {
  period_label: "最近7日間",
  records: [
    {
      id: "record-2026-08-27",
      date: "2026-08-27",
      status: "normal",
      status_message: "普段通りです",
      conversation_summary: "昨夜はよく眠れ、朝食もしっかり食べたと話していました。庭の手入れについて明るく話していました。",
      conversation_topics: ["朝ごはん", "庭の手入れ", "買い物"],
      daily_state: {
        meal: { label: "食事", summary: "朝ごはんをしっかり食べた", source: "self_reported" },
        sleep: { label: "睡眠", summary: "昨夜はよく眠れた", source: "self_reported" },
        activity: { label: "活動", summary: "庭の手入れをした", source: "self_reported" },
        mood: { label: "気分", summary: "明るく落ち着いた様子", source: "ai_observation" },
      },
      baseline_changes: [{ id: "change-0827", category: "conversation_topic", summary: "ここ2回、普段より外出についての話が少なくなっています。", comparison_window: "直近2回", significance: "info" }],
      last_call: { called_at: "2026-08-27T09:00:00+09:00", duration_seconds: 312 },
    },
    {
      id: "record-2026-08-25",
      date: "2026-08-25",
      status: "attention",
      status_message: "少し気になる変化",
      conversation_summary: "昨夜は寝つきにくく、朝は少し食欲がなかったと話していました。受け答えは落ち着いていました。",
      conversation_topics: ["睡眠", "朝ごはん", "テレビ"],
      daily_state: {
        meal: { label: "食事", summary: "朝は少しだけ食べた", source: "self_reported" },
        sleep: { label: "睡眠", summary: "寝つきにくかった", source: "self_reported" },
        mood: { label: "気分", summary: "落ち着いた受け答え", source: "ai_observation" },
      },
      baseline_changes: [{ id: "change-0825", category: "sleep", summary: "普段より睡眠について気になる話がありました。", comparison_window: "当日と過去4週間", significance: "attention" }],
      last_call: { called_at: "2026-08-25T09:05:00+09:00", duration_seconds: 288 },
    },
    {
      id: "record-2026-08-23",
      date: "2026-08-23",
      status: "normal",
      status_message: "普段通りです",
      conversation_summary: "スーパーへ買い物に行き、夕食に魚を焼く予定だと話していました。",
      conversation_topics: ["スーパー", "夕食", "散歩"],
      daily_state: {
        meal: { label: "食事", summary: "夕食の予定を話していた", source: "self_reported" },
        outing: { label: "外出", summary: "スーパーへ買い物に行った", source: "self_reported" },
        mood: { label: "気分", summary: "会話のテンポは普段通り", source: "ai_observation" },
      },
      baseline_changes: [],
      last_call: { called_at: "2026-08-23T09:02:00+09:00", duration_seconds: 305 },
    },
    {
      id: "record-2026-08-21",
      date: "2026-08-21",
      status: "normal",
      status_message: "普段通りです",
      conversation_summary: "午前中に散歩へ出かけ、家庭菜園のトマトについて楽しそうに話していました。",
      conversation_topics: ["散歩", "家庭菜園", "トマト"],
      daily_state: {
        activity: { label: "活動", summary: "午前中に散歩をした", source: "self_reported" },
        outing: { label: "外出", summary: "近所を散歩した", source: "self_reported" },
        mood: { label: "気分", summary: "楽しそうな様子", source: "ai_observation" },
      },
      baseline_changes: [],
      last_call: { called_at: "2026-08-21T09:00:00+09:00", duration_seconds: 277 },
    },
  ],
  trends: [
    { category: "outing", label: "外出", state: "stable", display: "普段通り", note: "週2〜3回の話題があります" },
    { category: "appetite", label: "食欲", state: "stable", display: "普段通り", note: "食事の話題は継続しています" },
    { category: "speech", label: "発話量", state: "slightly_decreased", display: "少し減少", note: "直近2回の会話量を比較" },
    { category: "mood", label: "気分", state: "stable", display: "安定", note: "明るく落ち着いた様子です" },
  ],
  notifications: [
    { id: "notice-update-0827", level: "update", label: "今日の近況", message: "今日は庭の手入れの話を楽しそうにしていました。", created_at: "今日 9:08" },
    { id: "notice-attention-0825", level: "attention", label: "気になる変化", message: "ここ2回、普段より発話量が少なくなっています。", created_at: "8月25日 9:11" },
    { id: "notice-review-0819", level: "review", label: "確認してほしい変化", message: "普段と大きく異なる発話が確認されました。ご本人への確認をおすすめします。", created_at: "8月19日 9:07" },
  ],
};
