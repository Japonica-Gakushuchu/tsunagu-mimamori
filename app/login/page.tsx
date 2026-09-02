import type { Metadata } from "next";
import { GoogleLoginScreen } from "../components/auth/GoogleLoginScreen";

export const metadata: Metadata = {
  title: "ログイン｜Tsunagu",
  description: "GoogleアカウントでTsunaguに登録・ログインします。",
};

export default function LoginPage() {
  return <GoogleLoginScreen />;
}
