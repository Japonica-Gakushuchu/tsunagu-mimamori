import type { Metadata } from "next";
import { AuthCallbackScreen } from "../../components/auth/AuthCallbackScreen";

export const metadata: Metadata = {
  title: "ログイン中｜MIMORIA",
  robots: { index: false, follow: false },
};

export default function AuthCallbackPage() {
  return <AuthCallbackScreen />;
}
