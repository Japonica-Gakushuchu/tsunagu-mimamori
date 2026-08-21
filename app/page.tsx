import type { Metadata } from "next";
import App from "./App";

export const metadata: Metadata = {
  title: "つなぐ便り｜話すほど家族を理解するAI",
  description: "AIが電話で日々の近況や変化を理解し、会話を重ねるほどその家庭に合うコミュニケーションを育てる体験デモ。",
};

export default function Home() {
  return <App />;
}
