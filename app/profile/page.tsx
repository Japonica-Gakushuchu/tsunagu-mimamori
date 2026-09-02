import type { Metadata } from "next";
import { AuthGate } from "../components/auth/AuthGate";
import { ProfileScreen } from "../components/family/ProfileScreen";

export const metadata: Metadata = {
  title: "プロフィール｜MIMORIA",
  description: "本人の基本情報、普段の生活、家族に共有されているAI Memoryを確認できます。",
};

export default function ProfilePage() {
  return <AuthGate><ProfileScreen /></AuthGate>;
}
