import type { Metadata } from "next";
import { AuthGate } from "../../components/auth/AuthGate";
import { FamilySetupScreen } from "../../components/family/FamilySetupScreen";

export const metadata: Metadata = {
  title: "家族情報を追加｜MIMORIA",
  description: "共有ファミリーIDを使って見守り対象と家族のGoogleアカウントを連携します。",
};

export default function FamilySetupPage() {
  return <AuthGate><FamilySetupScreen /></AuthGate>;
}
