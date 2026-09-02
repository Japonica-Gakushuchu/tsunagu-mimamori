import type { Metadata } from "next";
import { AuthGate } from "../components/auth/AuthGate";
import { SettingsScreen } from "../components/family/SettingsScreen";

export const metadata: Metadata = {
  title: "設定｜MIMORIA",
  description: "AI電話、会話スタイル、家族への共有範囲を本人に合わせて設定できます。",
};

export default function SettingsPage() {
  return <AuthGate><SettingsScreen /></AuthGate>;
}
