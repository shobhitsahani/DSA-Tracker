"use client";

import * as React from "react";
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { TraceStep, VisualizerTrace } from "@/lib/dsa/visualizers/types";
import { cn } from "@/lib/utils";

export function useVisualizerPlayback(totalSteps: number) {
  const [stepIndex, setStepIndex] = React.useState(0);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [speedMs, setSpeedMs] = React.useState(700);

  const clampedIndex = totalSteps > 0 ? Math.min(stepIndex, totalSteps - 1) : 0;

  React.useEffect(() => {
    if (!isPlaying || totalSteps <= 1) return;
    const id = window.setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= totalSteps - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, speedMs);
    return () => window.clearInterval(id);
  }, [isPlaying, speedMs, totalSteps]);

  const reset = React.useCallback(() => {
    setIsPlaying(false);
    setStepIndex(0);
  }, []);

  const prev = React.useCallback(() => {
    setIsPlaying(false);
    setStepIndex((p) => Math.max(0, p - 1));
  }, []);

  const next = React.useCallback(() => {
    setIsPlaying(false);
    setStepIndex((p) => Math.min(Math.max(0, totalSteps - 1), p + 1));
  }, [totalSteps]);

  const togglePlay = React.useCallback(() => {
    if (totalSteps <= 1) return;
    setIsPlaying((playing) => {
      if (!playing && clampedIndex >= totalSteps - 1) {
        setStepIndex(0);
      }
      return !playing;
    });
  }, [clampedIndex, totalSteps]);

  return {
    stepIndex: clampedIndex,
    setStepIndex,
    isPlaying,
    setIsPlaying,
    speedMs,
    setSpeedMs,
    reset,
    prev,
    next,
    togglePlay,
  };
}

interface VisualizerShellProps<TState> {
  title: string;
  subtitle?: string;
  trace: VisualizerTrace<TState>;
  stepIndex: number;
  onPrev: () => void;
  onNext: () => void;
  onTogglePlay: () => void;
  onReset: () => void;
  isPlaying: boolean;
  speedMs: number;
  onSpeedChange: (ms: number) => void;
  controls?: React.ReactNode;
  children: (step: TraceStep<TState>) => React.ReactNode;
}

export function VisualizerShell<TState>({
  title,
  subtitle,
  trace,
  stepIndex,
  onPrev,
  onNext,
  onTogglePlay,
  onReset,
  isPlaying,
  speedMs,
  onSpeedChange,
  controls,
  children,
}: VisualizerShellProps<TState>) {
  const totalSteps = trace.steps.length;
  const safeIndex = totalSteps > 0 ? Math.min(Math.max(0, stepIndex), totalSteps - 1) : 0;
  const currentStep = trace.steps[safeIndex];

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")) {
      return;
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      onPrev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      onNext();
    } else if (e.key === " ") {
      e.preventDefault();
      onTogglePlay();
    } else if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      onReset();
    }
  };

  return (
    <Card
      role="region"
      aria-label={`${title} interactive visualizer`}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="border border-hairline bg-panel text-ink focus-visible:ring-2 focus-visible:ring-ring outline-none"
    >
      <CardHeader className="border-b border-hairline pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="font-heading text-title-sm text-ink">{title}</CardTitle>
            {subtitle ? <CardDescription className="text-caption text-ink-muted">{subtitle}</CardDescription> : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="phase-1" aria-label={`Time complexity ${trace.complexity.time}`}>
              Time {trace.complexity.time}
            </Badge>
            <Badge variant="phase-2" aria-label={`Space complexity ${trace.complexity.space}`}>
              Space {trace.complexity.space}
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        {controls ? (
          <div className="rounded-md border border-hairline bg-raised p-3">{controls}</div>
        ) : null}

        {currentStep ? (
          <>
            <div className="rounded-md border border-hairline bg-canvas p-4">{children(currentStep)}</div>

            <div className="space-y-2">
              <div className="text-micro font-mono uppercase tracking-[0.12em] text-ink-subtle">
                Algorithm State
              </div>
              <div className="flex flex-wrap gap-2">
                {currentStep.variables.map((v) => (
                  <div
                    key={v.name}
                    className={cn(
                      "rounded-sm border px-2.5 py-1 font-mono text-caption transition-colors",
                      v.changed
                        ? "border-phase-1 bg-phase-1/15 text-ink"
                        : "border-hairline bg-raised text-ink-muted",
                    )}
                  >
                    <span className="text-ink-subtle">{v.name}: </span>
                    <span className="font-semibold text-ink">{v.value}</span>
                  </div>
                ))}
              </div>
            </div>

            <div
              aria-live="polite"
              className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-hairline bg-raised px-3 py-2"
            >
              <div className="flex items-center gap-2.5">
                <Badge variant="phase-3">{currentStep.operation}</Badge>
                <p className="text-body text-ink">{currentStep.caption}</p>
              </div>
              <span className="font-mono text-micro text-ink-muted">
                Step {safeIndex + 1} / {totalSteps}
              </span>
            </div>
          </>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onPrev}
              disabled={safeIndex <= 0}
              aria-label="Previous step"
            >
              <SkipBack />
              Prev
            </Button>
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={onTogglePlay}
              disabled={totalSteps <= 1}
              aria-label={isPlaying ? "Pause playback" : "Play playback"}
            >
              {isPlaying ? <Pause /> : <Play />}
              {isPlaying ? "Pause" : "Play"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onNext}
              disabled={safeIndex >= totalSteps - 1}
              aria-label="Next step"
            >
              Next
              <SkipForward />
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={onReset} aria-label="Reset visualizer">
              <RotateCcw />
              Reset
            </Button>
          </div>

          <div className="flex items-center gap-1.5" role="group" aria-label="Playback speed">
            <span className="font-mono text-micro uppercase text-ink-subtle">Speed</span>
            {[
              { label: "0.5x", ms: 1200 },
              { label: "1x", ms: 700 },
              { label: "2x", ms: 320 },
            ].map((opt) => (
              <Button
                key={opt.label}
                type="button"
                variant={speedMs === opt.ms ? "secondary" : "ghost"}
                size="xs"
                onClick={() => onSpeedChange(opt.ms)}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
