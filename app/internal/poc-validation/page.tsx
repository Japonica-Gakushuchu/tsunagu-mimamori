import type { Metadata } from "next";

import { AuthGate } from "../../components/auth/AuthGate";
import { PocValidationScreen } from "../../components/internal/PocValidationScreen";

export const metadata: Metadata = {
  title: "PoC Validation｜MIMORIA Internal",
  robots: { index: false, follow: false },
};

export default function PocValidationPage() {
  return <AuthGate><PocValidationScreen /></AuthGate>;
}
