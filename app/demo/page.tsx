import type { Metadata } from "next";
import DemoFamilyApp from "../components/demo/DemoFamilyApp";

export const metadata: Metadata = {
  title: "体験デモ｜MIMORIA",
  description: "AIとの会話から家族画面が更新される、MIMORIAの審査用体験デモです。",
  robots: { index: false, follow: false },
};

export default function DemoPage() {
  return <DemoFamilyApp />;
}
