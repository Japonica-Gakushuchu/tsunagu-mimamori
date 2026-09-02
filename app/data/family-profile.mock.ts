import type { FamilyProfilePayload } from "../types/family-care";

export const familyProfileMock: FamilyProfilePayload = {
  care_recipient: {
    id: "recipient-mother",
    display_name: "お母さん",
    relationship_label: "母",
    avatar_initial: "母",
    full_name: "山田 和子",
    age: 73,
    gender_label: "女性",
    phone_number: "090-1234-5678",
    birthday: "1953年5月10日",
    birth_date: "1953-05-10",
    location: "東京都世田谷区",
  },
  interests: ["家庭菜園", "演歌", "散歩"],
  favorite_topics: ["孫の話", "料理番組"],
  routines: ["火曜日はスーパーへ買い物に行く", "午前中に散歩へ出かける", "家庭菜園の話をよくする"],
  shared_memories: ["家庭菜園が好き", "孫の大学生活を気にしている"],
  private_memory_count: 3,
};
