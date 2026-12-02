"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3Icon,
  CalendarRangeIcon,
  Code2Icon,
  CpuIcon,
  LayoutDashboardIcon,
  MapIcon,
  RotateCcwIcon,
  SettingsIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { AuthHeaderControls } from "@/components/auth/auth-header-controls";
import { TrackSwitcherView } from "@/components/app/track-switcher";
import { BrandMark, Wordmark } from "@/components/brand";
import { CommandPalette } from "@/components/command/command-palette";
import { GitHubIcon } from "@/components/icons/github-icon";
import { ProgressRing } from "@/components/progress-ring";
import { ThemePicker } from "@/components/theme/theme-picker";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { dsaCurriculum } from "@/content/dsa";
import { calculateOverallProgress } from "@/lib/dsa/progress";
import { siteConfig } from "@/lib/site";
import { cn } from "@/lib/utils";
import { useDSAStore } from "@/store/dsa-store";
import { useUiStore } from "@/store/ui-store";
import type { TrackSummary } from "@/types/roadmap";

const DSA_NAV_ITEMS = [
  {
    href: "/dsa/roadmap",
    label: "Roadmap",
    icon: MapIcon,
    matchPrefix: ["/dsa/roadmap", "/dsa/topics"],
  },
  {
    href: "/dsa/practice",
    label: "Practice",
    icon: Code2Icon,
    matchPrefix: ["/dsa/practice"],
  },
  {
    href: "/dsa/revision",
    label: "Revision",
    icon: RotateCcwIcon,
    matchPrefix: ["/dsa/revision"],
  },
  {
    href: "/dsa/dashboard",
    label: "Dashboard",
    icon: LayoutDashboardIcon,
    matchPrefix: ["/dsa/dashboard"],
  },
  {
    href: "/dsa/timeline",
    label: "Timeline",
    icon: CalendarRangeIcon,
    matchPrefix: ["/dsa/timeline"],
  },
  {
    href: "/dsa/analytics",
    label: "Analytics",
    icon: BarChart3Icon,
    matchPrefix: ["/dsa/analytics"],
  },
  {
    href: "/dsa/visualizers",
    label: "Visualizers",
    icon: CpuIcon,
    matchPrefix: ["/dsa/visualizers"],
  },
  {
    href: "/dsa/settings",
    label: "Settings",
    icon: SettingsIcon,
    matchPrefix: ["/dsa/settings"],
  },
] as const;

function isNavActive(pathname: string, item: (typeof DSA_NAV_ITEMS)[number]): boolean {
  if (item.href === "/dsa/roadmap" && pathname === "/dsa") {
    return true;
  }
  return item.matchPrefix.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function DSAShell({
  children,
  trackSummaries,
}: {
  children: ReactNode;
  trackSummaries: TrackSummary[];
}) {
  const pathname = usePathname();
  const snapshot = useDSAStore((state) => state.snapshot);
  const setCommandOpen = useUiStore((state) => state.setCommandOpen);
  const overall = calculateOverallProgress(dsaCurriculum, snapshot);
  const switcherItems = trackSummaries.map((track) => ({
    slug: track.slug,
    title: track.title,
    percent: track.slug === "dsa" ? overall.percent : track.percent,
    href: `/${track.slug}`,
  }));

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-sm focus:border focus:border-hairline-strong focus:bg-panel focus:px-4 focus:py-2 focus:font-mono focus:text-label focus:text-ink focus:uppercase"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b border-hairline bg-canvas">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-3 px-4 md:gap-4 md:px-6 lg:gap-6 lg:px-10">
          <Link
            href="/dsa"
            className="flex shrink-0 items-center gap-3 self-stretch rounded-xs text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            <BrandMark />
            <Wordmark />
          </Link>

          <div className="hidden items-center gap-2 border-l border-hairline pl-4 md:flex">
            <ProgressRing
              value={overall.percent}
              label="DSA progress"
              size={22}
              strokeWidth={2.5}
              showValue={false}
              accent="var(--track-accent)"
            />
            <span className="font-mono text-micro tracking-[0.1em] text-ink-muted uppercase tabular-nums">
              {overall.problems.solved}/{overall.problems.total} solved
            </span>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="⌘K — open the command palette"
            title="Command palette (Ctrl+K)"
            className="hidden px-2.5 md:inline-flex"
            onClick={() => setCommandOpen(true)}
          >
            <span
              aria-hidden="true"
              className="font-mono text-micro tracking-[0.08em] not-italic"
            >
              ⌘K
            </span>
          </Button>

          <div className="ml-auto flex min-w-0 shrink-0 items-center gap-2 lg:gap-3">
            <TrackSwitcherView
              items={switcherItems}
              activeSlug="dsa"
              className="hidden w-[164px] md:flex lg:w-[272px] xl:w-[316px]"
            />

            <AuthHeaderControls />

            <ThemePicker />

            <Tooltip>
              <TooltipTrigger
                render={
                  <a
                    href={siteConfig.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="View source on GitHub (opens in a new tab)"
                    className={cn(
                      buttonVariants({ variant: "ghost", size: "icon" }),
                      "text-ink-muted hover:text-ink",
                    )}
                  />
                }
              >
                <GitHubIcon aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent side="bottom" sideOffset={8}>
                GitHub
              </TooltipContent>
            </Tooltip>
          </div>
        </div>

        <nav aria-label="DSA sections" className="border-t border-hairline bg-panel/60">
          <div className="mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto px-4 md:px-6 lg:px-10">
            {DSA_NAV_ITEMS.map((item) => {
              const active = isNavActive(pathname, item);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 font-mono text-micro tracking-[0.1em] uppercase transition-colors",
                    active
                      ? "border-focus-ring text-ink"
                      : "border-transparent text-ink-muted hover:text-ink",
                  )}
                >
                  <Icon
                    aria-hidden="true"
                    className={cn(
                      "size-3.5",
                      active ? "text-track-accent" : "text-ink-subtle",
                    )}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      <main id="main" className="mx-auto max-w-[1440px] px-4 pb-24 md:px-10 md:pb-16">
        {children}
      </main>

      <CommandPalette />

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-canvas px-4 py-2 md:hidden">
        <TrackSwitcherView items={switcherItems} activeSlug="dsa" variant="mobile" />
      </div>
    </div>
  );
}
