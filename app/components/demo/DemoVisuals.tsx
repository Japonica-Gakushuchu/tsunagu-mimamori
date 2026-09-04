import type { DailyStateKey } from "../../types/family-care";
import type { DemoReport } from "../../demo/demo-data";
import styles from "./DemoVisuals.module.css";

type NavigationIcon = "home" | "record" | "profile" | "settings";

export function DemoNavigationIcon({ icon }: { icon: NavigationIcon }) {
  return (
    <span className={`nav-symbol nav-${icon}`} aria-hidden="true">
      {icon === "record" ? <><i /><i /><i /></> : null}
      {icon === "profile" || icon === "settings" ? <><i /><b /></> : null}
    </span>
  );
}

export function DemoObservationIcon({ itemKey }: { itemKey: DailyStateKey }) {
  return (
    <span className={`highlight-icon highlight-icon-${itemKey}`} aria-hidden="true">
      {itemKey === "meal" ? <><i className="meal-fork" /><i className="meal-knife" /></> : null}
      {itemKey === "outing" ? <><i className="walk-head" /><i className="walk-body" /><i className="walk-arm-left" /><i className="walk-arm-right" /><i className="walk-leg-left" /><i className="walk-leg-right" /></> : null}
      {itemKey === "mood" ? "♥" : null}
      {itemKey === "activity" ? "●" : null}
      {itemKey === "physical_condition" ? "✚" : null}
    </span>
  );
}

export function DemoStatusFace({ report, small = false }: { report: DemoReport; small?: boolean }) {
  return (
    <span className={`${styles.statusFace} ${styles[report.status]} ${small ? styles.small : styles.default}`} aria-hidden="true">
      <svg viewBox="0 0 64 64" fill="none">
        <circle cx="32" cy="32" r="28.5" stroke="currentColor" strokeWidth="4" />
        <circle cx="23" cy="26" r="3.2" fill="currentColor" />
        <circle cx="41" cy="26" r="3.2" fill="currentColor" />
        {report.status === "normal" ? <path d="M19 37c3.2 7 8 10 13 10s9.8-3 13-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /> : null}
        {report.status === "attention" ? <path d="M21 42h22" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /> : null}
        {report.status === "urgent_review" ? <path d="M20 45c3.2-6 7.2-9 12-9s8.8 3 12 9" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /> : null}
      </svg>
    </span>
  );
}
