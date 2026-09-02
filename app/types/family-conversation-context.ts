export type FamilyConversationContext = {
  id: string;
  content: string;
  status: "active";
  created_at: string;
  updated_at: string;
};

export type FamilyConversationContextList = {
  items: FamilyConversationContext[];
};
