/* eslint-disable @next/next/no-html-link-for-pages -- Vercel serves these routes as generated static HTML. */
import Image from "next/image";
import type { ReactNode } from "react";

export type FamilyNavId = "home" | "records" | "profile" | "settings";

const familyNavigation: Array<{
  id: FamilyNavId;
  label: string;
  href: string;
  icon: "home" | "record" | "profile" | "settings";
}> = [
  { id: "home", label: "ホーム", href: "/", icon: "home" },
  { id: "records", label: "記録", href: "/records", icon: "record" },
  { id: "profile", label: "プロフィール", href: "/profile", icon: "profile" },
  { id: "settings", label: "設定", href: "/settings", icon: "settings" },
];

export function MimoriaLogo({ variant = "header" }: { variant?: "header" | "login" | "callback" }) {
  return (
    <span className={`mimoria-logo mimoria-logo-${variant}`} aria-hidden="true">
      <Image
        src="/mimoria-brand.png"
        alt=""
        width={1693}
        height={929}
        priority
        unoptimized
      />
    </span>
  );
}

export function FamilyHeader() {
  return (
    <header className="family-header">
      <a className="family-brand" href="/" aria-label="MIMORIA ホーム">
        <MimoriaLogo />
      </a>
      <a className="notification-button" href="/records#notifications" aria-label="お知らせ">
        <span className="bell-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <path d="M18 9a6 6 0 0 0-12 0c0 4.7-1.8 6.3-3 8h18c-1.2-1.7-3-3.3-3-8Z" />
            <path d="M10 21h4" />
          </svg>
        </span>
        <span className="notification-dot" aria-hidden="true" />
      </a>
    </header>
  );
}

export function FamilyBottomNavigation({ active }: { active: FamilyNavId }) {
  return (
    <nav className="family-bottom-nav" aria-label="メインメニュー">
      <div className="family-bottom-nav-inner">
        {familyNavigation.map((item) => (
          <a
            href={item.href}
            key={item.id}
            className={active === item.id ? "is-active" : ""}
            aria-current={active === item.id ? "page" : undefined}
          >
            <span className={`nav-symbol nav-${item.icon}`} aria-hidden="true">
              {item.icon === "record" ? <><i /><i /><i /></> : null}
              {item.icon === "profile" ? <><i /><b /></> : null}
              {item.icon === "settings" ? <><i /><b /></> : null}
            </span>
            <small>{item.label}</small>
          </a>
        ))}
      </div>
    </nav>
  );
}

export function FamilyScreenShell({
  active,
  title,
  children,
}: {
  active: FamilyNavId;
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="family-home-app family-subpage-app">
      <FamilyHeader />
      <main className="family-home-main family-subpage-main">
        <header className="family-page-heading">
          <h1>{title}</h1>
        </header>
        {children}
      </main>
      <FamilyBottomNavigation active={active} />
    </div>
  );
}
