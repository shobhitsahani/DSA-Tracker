"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

import { ProgressRing } from "@/components/progress-ring";
import { ease } from "@/lib/motion";
import { trackSlugFromPathname, trackSwitchHref } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { useRoadmapStore } from "@/store/roadmap-store";

const shortLabels: Record<string, string> = {
  backend: "Backend",
  "ai-engineer": "AI Engineer",
  dsa: "DSA",
};

const compactLabels: Record<string, string> = {
  backend: "BE",
  "ai-engineer": "AI",
  dsa: "DSA",
};

/** Horizontal travel (px) before a press becomes a slide instead of a tap. */
const DRAG_THRESHOLD = 6;

export type TrackSwitcherItem = {
  slug: string;
  title: string;
  percent: number;
  href: string;
};

type TrackSwitcherViewProps = {
  items: readonly TrackSwitcherItem[];
  activeSlug: string;
  variant?: "masthead" | "mobile";
  className?: string;
};

/**
 * Presentational switcher shared by every track. The active indicator slides
 * between segments via `layoutId`, and pressing then sliding across the
 * control switches to the track under the pointer when released.
 */
export function TrackSwitcherView({
  items,
  activeSlug,
  variant = "masthead",
  className,
}: TrackSwitcherViewProps) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const count = Math.max(1, items.length);
  const activeTrack = items.find((item) => item.slug === activeSlug) ?? items[0];

  const trackRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<{
    pointerId: number;
    startX: number;
    dragging: boolean;
    slug: string | null;
  } | null>(null);
  const suppressClickUntil = useRef(0);
  const [preview, setPreview] = useState<{ slug: string; baseSlug: string } | null>(null);

  // A preview only applies while its originating track is still active; once the
  // route settles on the dragged track the preview is ignored automatically.
  const indicatorSlug =
    preview && preview.baseSlug === activeSlug ? preview.slug : activeSlug;

  function slugAt(clientX: number): string | null {
    const element = trackRef.current;
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    if (rect.width === 0) return null;
    const ratio = (clientX - rect.left) / rect.width;
    const index = Math.min(count - 1, Math.max(0, Math.floor(ratio * count)));
    return items[index]?.slug ?? null;
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    setPreview(null);
    gesture.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      dragging: false,
      slug: null,
    };
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;

    if (!current.dragging) {
      if (Math.abs(event.clientX - current.startX) < DRAG_THRESHOLD) return;
      current.dragging = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }

    const slug = slugAt(event.clientX);
    if (slug && slug !== current.slug) {
      current.slug = slug;
      setPreview({ slug, baseSlug: activeSlug });
    }
  }

  function endGesture(event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    gesture.current = null;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (!current.dragging) {
      setPreview(null);
      return;
    }

    // A drag that ends over a link must not also fire that link's click.
    suppressClickUntil.current = performance.now() + 300;

    if (cancelled || !current.slug || current.slug === activeSlug) {
      setPreview(null);
      return;
    }

    const target = items.find((item) => item.slug === current.slug);
    if (target) {
      router.push(target.href);
    } else {
      setPreview(null);
    }
  }

  return (
    <div
      ref={trackRef}
      role="group"
      aria-label="Tracks"
      className={cn(
        "relative flex w-full shrink-0 touch-pan-y rounded-sm border border-hairline bg-panel p-0.5 select-none",
        variant === "mobile" ? "h-12" : "h-10",
        className,
      )}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(event) => endGesture(event, false)}
      onPointerCancel={(event) => endGesture(event, true)}
      onDragStart={(event) => event.preventDefault()}
    >
      {items.map((item, index) => {
        const active = item.slug === activeSlug;
        const highlighted = item.slug === indicatorSlug;
        const shortLabel = shortLabels[item.slug] ?? item.title;
        const compactLabel = compactLabels[item.slug] ?? shortLabel.slice(0, 3);

        return (
          <Link
            key={item.slug}
            href={item.href}
            draggable={false}
            aria-current={active ? "page" : undefined}
            aria-label={
              active ? `${item.title}, current track` : `Switch to ${item.title}`
            }
            onClick={(event) => {
              if (performance.now() < suppressClickUntil.current) {
                event.preventDefault();
                suppressClickUntil.current = 0;
              }
            }}
            className={cn(
              "relative z-10 flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[3px] px-1.5 font-mono text-micro tracking-[0.08em] uppercase transition-colors duration-150 lg:px-2",
              variant === "mobile" ? "h-11" : "h-9",
              highlighted ? "text-ink" : "text-ink-muted hover:text-ink",
            )}
          >
            {item.slug === indicatorSlug ? (
              <motion.span
                aria-hidden="true"
                layoutId={`track-switcher-indicator-${variant}`}
                className="absolute inset-y-0.5 rounded-[3px] bg-chrome-indicator"
                style={{
                  left: `calc(${(index * 100) / count}% + 2px)`,
                  width: `calc(${100 / count}% - 4px)`,
                }}
                transition={
                  reduceMotion ? { duration: 0 } : { duration: 0.15, ease: ease.out }
                }
              />
            ) : null}

            <ProgressRing
              value={item.percent}
              label={`${item.title} progress`}
              size={16}
              strokeWidth={2}
              showValue={false}
              accent={`var(--track-${item.slug}, var(--phase-1))`}
              className="relative z-10 shrink-0"
            />
            {variant === "mobile" ? (
              <span className="relative z-10 min-w-0 truncate">{shortLabel}</span>
            ) : (
              <>
                <span className="relative z-10 min-w-0 truncate lg:hidden">
                  {compactLabel}
                </span>
                <span className="relative z-10 hidden min-w-0 truncate lg:inline">
                  {shortLabel}
                </span>
              </>
            )}
          </Link>
        );
      })}

      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {activeTrack ? `Viewing ${activeTrack.title}` : ""}
      </span>
    </div>
  );
}

type TrackSwitcherProps = {
  variant?: "masthead" | "mobile";
  className?: string;
};

export function TrackSwitcher({ variant = "masthead", className }: TrackSwitcherProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tracks = useRoadmapStore((state) => state.snapshot.tracks);
  const snapshotSlug = useRoadmapStore((state) => state.snapshot.track.slug);

  const slugs = tracks.map((track) => track.slug);
  const pathSlug = trackSlugFromPathname(pathname, slugs);
  const activeSlug = pathSlug ?? snapshotSlug;

  const items = tracks.map((track) => ({
    slug: track.slug,
    title: track.title,
    percent: track.percent,
    href: trackSwitchHref(pathname, searchParams.toString(), track.slug, slugs),
  }));

  return (
    <TrackSwitcherView
      items={items}
      activeSlug={activeSlug}
      variant={variant}
      className={className}
    />
  );
}
