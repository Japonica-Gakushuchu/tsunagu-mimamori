import type { Metadata } from "next";
import { AuthGate } from "../components/auth/AuthGate";
import { RecordsScreen } from "../components/family/RecordsScreen";

export const metadata: Metadata = {
  title: "記録｜Tsunagu",
  description: "日ごとの会話と、本人の普段からの小さな変化を確認できます。",
};

export default function RecordsPage() {
  return <AuthGate><RecordsScreen /></AuthGate>;
}
