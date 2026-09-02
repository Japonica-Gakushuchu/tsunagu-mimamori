export type FamilyConversationContextUsageMode = "one_time" | "ongoing";

export type FamilyConversationContext = {
  id: string;
  content: string;
  status: "active";
  usage_mode: FamilyConversationContextUsageMode;
  expires_at: string | null;
  last_discussed_at: string | null;
  created_at: string;
  updated_at: string;
  latest_response: {
    summary: string;
    conversation_at: string;
  } | null;
};

export type FamilyConversationContextList = {
  items: FamilyConversationContext[];
  recent_responses: FamilyConversationContextResponse[];
};

export type FamilyConversationContextResponse = {
  id: string;
  content: string;
  status: "archived";
  archived_at: string;
  latest_response: {
    summary: string;
    conversation_at: string;
  };
};
