import type { Metadata } from "next";
import DemoFamilyApp from "../components/demo/DemoFamilyApp";

export const metadata: Metadata = {
  title: "体験デモ｜MIMORIA",
  description: "Googleログインなしで、MIMORIAの家族画面を体験できます。",
  robots: { index: false, follow: false },
};

export default function DemoPage() {
  return <DemoFamilyApp />;
}
