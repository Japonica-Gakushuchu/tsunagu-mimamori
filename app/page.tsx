import type { Metadata } from "next";
import App from "./App";
import { AuthGate } from "./components/auth/AuthGate";

export const metadata: Metadata = {
  title: "ホーム｜MIMORIA",
  description: "今日のご家族の様子と、普段との小さな変化をひと目で確認できます。",
};

export default function Home() {
  return <AuthGate><App /></AuthGate>;
}
