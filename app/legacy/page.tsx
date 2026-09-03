import type { Metadata } from "next";
import LegacyExperience from "../LegacyExperience";

export const metadata: Metadata = {
  title: "旧体験デモ｜MIMORIA",
  description: "既存の会話仲介・AI電話・Family Memory体験を保持した移行用画面です。",
  robots: { index: false, follow: false },
};

export default function LegacyPage() {
  return <LegacyExperience />;
}
