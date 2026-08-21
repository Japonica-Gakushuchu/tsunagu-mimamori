import type { Metadata } from "next";
import App from "./App";

export const metadata: Metadata = {
  title: "つなぐ便り｜AIが家族の会話を最後までつなぐ",
  description: "家族同士のタイミングが合わない会話を、AIが質問・回答・返却まで非同期でつなぐ体験デモ。",
};

export default function Home() {
  return <App />;
}
