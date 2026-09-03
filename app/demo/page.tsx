import type { Metadata } from "next";
import LegacyExperience from "../LegacyExperience";

export const metadata: Metadata = {
  title: "体験デモ｜MIMORIA",
  description: "Googleログインなしで、架空のおばあちゃんの見守り画面を体験できます。",
  robots: { index: false, follow: false },
};

export default function DemoPage() {
  return <LegacyExperience />;
}
