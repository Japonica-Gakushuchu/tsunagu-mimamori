import type { Metadata } from "next";
import { GoogleLoginScreen } from "../components/auth/GoogleLoginScreen";

export const metadata: Metadata = {
  title: "ログイン｜MIMORIA",
  description: "GoogleアカウントでMIMORIAに登録・ログインします。",
};

export default function LoginPage() {
  return <GoogleLoginScreen />;
}
