"use client";

import Link from "next/link";
import { useRef, useState, type ChangeEvent } from "react";
import {
  ArrowRightIcon,
  DownloadIcon,
  FolderInputIcon,
  RotateCcwIcon,
  SaveIcon,
  Undo2Icon,
} from "lucide-react";
import { toast } from "sonner";

import { isAuthRequiredError, useAuth } from "@/components/auth/auth-provider";
import {
  parseIntervalInput,
  resetRevisionIntervals,
  saveRevisionIntervals,
  useRevisionIntervals,
} from "@/components/dsa/revision/revision-preferences";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { dsaCurriculum } from "@/content/dsa";
import { createDSABackupFile, parseDSABackupFile } from "@/lib/dsa/backup";
import { cn } from "@/lib/utils";
import { useDSAStore } from "@/store/dsa-store";
import type { StudyGoalSettings } from "@/types/dsa";

const hiddenInputClass =
  "absolute size-px overflow-hidden whitespace-nowrap opacity-0 [clip-path:inset(50%)]";

export function DSASettingsScreen() {
  const { requireAuth } = useAuth();
  const snapshot = useDSAStore((state) => state.snapshot);
  const pending = useDSAStore((state) => state.pending);
  const undoStack = useDSAStore((state) => state.undoStack);
  const saveStudyGoals = useDSAStore((state) => state.saveStudyGoals);
  const importBackup = useDSAStore((state) => state.importBackup);
  const resetAll = useDSAStore((state) => state.resetAll);
  const undoLastChange = useDSAStore((state) => state.undoLastChange);

  const intervals = useRevisionIntervals();
  const [intervalDraft, setIntervalDraft] = useState(() => intervals.join(", "));

  const [dailyProblemTarget, setDailyProblemTarget] = useState(() =>
    String(snapshot.settings.dailyProblemTarget),
  );
  const [weeklyProblemTarget, setWeeklyProblemTarget] = useState(() =>
    String(snapshot.settings.weeklyProblemTarget),
  );
  const [dailyMinutesTarget, setDailyMinutesTarget] = useState(() =>
    String(snapshot.settings.dailyMinutesTarget),
  );
  const [targetDate, setTargetDate] = useState(() => snapshot.settings.targetDate ?? "");
  const [interviewFocus, setInterviewFocus] = useState<
    StudyGoalSettings["interviewFocus"]
  >(() => snapshot.settings.interviewFocus);
  const [preferredLanguage, setPreferredLanguage] = useState<
    StudyGoalSettings["preferredLanguage"]
  >(() => snapshot.settings.preferredLanguage);

  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleSaveGoals() {
    try {
      await saveStudyGoals({
        dailyProblemTarget: Math.max(1, Math.min(20, Number(dailyProblemTarget) || 2)),
        weeklyProblemTarget: Math.max(
          1,
          Math.min(100, Number(weeklyProblemTarget) || 10),
        ),
        dailyMinutesTarget: Math.max(15, Math.min(480, Number(dailyMinutesTarget) || 60)),
        targetDate: targetDate ? targetDate : null,
        interviewFocus,
        preferredLanguage,
      });
      toast.success("Study goal settings saved.");
    } catch (err) {
      if (isAuthRequiredError(err)) return;
      toast.error(err instanceof Error ? err.message : "Failed to save settings.");
    }
  }

  function handleSaveIntervals() {
    const parsed = parseIntervalInput(intervalDraft);
    if (!parsed) {
      toast.error("Enter 1 to 10 comma-separated integers between 1 and 365.");
      return;
    }
    saveRevisionIntervals(parsed);
    setIntervalDraft(parsed.join(", "));
    toast.success(`Spaced repetition intervals updated (${parsed.join("d, ")}d).`);
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      const text = await file.text();
      const rawJson: unknown = JSON.parse(text);
      const parsed = parseDSABackupFile(rawJson);
      if (!parsed.ok) {
        toast.error(`Invalid backup file: ${parsed.error}`);
        return;
      }
      await importBackup(parsed.backup);
      toast.success("DSA backup imported.", {
        action: {
          label: "Undo",
          onClick: () => {
            void undoLastChange();
          },
        },
      });
    } catch (err) {
      if (isAuthRequiredError(err)) return;
      toast.error(
        err instanceof Error ? err.message : "Could not parse JSON backup file.",
      );
    }
  }

  async function handleReset() {
    try {
      await resetAll();
      toast.success("All DSA progress cleared.", {
        action: {
          label: "Undo",
          onClick: () => {
            void undoLastChange();
          },
        },
      });
    } catch (err) {
      if (isAuthRequiredError(err)) return;
      toast.error(err instanceof Error ? err.message : "Failed to reset progress.");
    }
  }

  async function handleUndo() {
    try {
      await undoLastChange();
      toast.success("Reverted to previous DSA snapshot.");
    } catch (err) {
      if (isAuthRequiredError(err)) return;
      toast.error(err instanceof Error ? err.message : "Failed to undo.");
    }
  }

  return (
    <div className="space-y-8 pt-6 md:pt-10">
      <header className="border-b border-hairline pb-8">
        <p className="font-mono text-micro tracking-[0.16em] text-phase-1 uppercase">
          DSA / Preferences & backup
        </p>
        <h1 className="mt-3 font-display text-display-sm leading-[0.98] font-semibold tracking-[-0.045em] text-ink md:text-display">
          Settings<span className="text-phase-1">.</span>
        </h1>
        <p className="mt-4 max-w-2xl font-sans text-body-lg leading-relaxed text-ink-muted">
          Configure study targets, spaced repetition intervals, and strict JSON backups
          with undo recovery.
        </p>
      </header>

      <section className="grid gap-6 border-b border-hairline pb-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
        <div>
          <p className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
            01 / Study goals
          </p>
          <h2 className="mt-2 font-display text-title-sm font-semibold text-ink">
            Daily & interview targets
          </h2>
        </div>

        <div className="space-y-4 rounded-sm border border-hairline bg-panel p-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="settings-daily-problems"
                className="font-mono text-micro text-ink-subtle uppercase"
              >
                Daily problems
              </label>
              <Input
                id="settings-daily-problems"
                type="number"
                min={1}
                max={20}
                value={dailyProblemTarget}
                onChange={(e) => setDailyProblemTarget(e.target.value)}
                className="mt-1.5 font-mono"
              />
            </div>
            <div>
              <label
                htmlFor="settings-weekly-problems"
                className="font-mono text-micro text-ink-subtle uppercase"
              >
                Weekly problems
              </label>
              <Input
                id="settings-weekly-problems"
                type="number"
                min={1}
                max={100}
                value={weeklyProblemTarget}
                onChange={(e) => setWeeklyProblemTarget(e.target.value)}
                className="mt-1.5 font-mono"
              />
            </div>
            <div>
              <label
                htmlFor="settings-daily-minutes"
                className="font-mono text-micro text-ink-subtle uppercase"
              >
                Daily minutes
              </label>
              <Input
                id="settings-daily-minutes"
                type="number"
                min={15}
                max={480}
                value={dailyMinutesTarget}
                onChange={(e) => setDailyMinutesTarget(e.target.value)}
                className="mt-1.5 font-mono"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="settings-target-date"
                className="font-mono text-micro text-ink-subtle uppercase"
              >
                Target interview date
              </label>
              <Input
                id="settings-target-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="mt-1.5"
              />
            </div>

            <div>
              <span className="font-mono text-micro text-ink-subtle uppercase">
                Interview focus
              </span>
              <Select
                value={interviewFocus}
                onValueChange={(val) => {
                  if (val) {
                    setInterviewFocus(val as StudyGoalSettings["interviewFocus"]);
                  }
                }}
              >
                <SelectTrigger aria-label="Interview focus" className="mt-1.5 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="general">General SWE</SelectItem>
                  <SelectItem value="faang">Product / FAANG</SelectItem>
                  <SelectItem value="startup">Startup</SelectItem>
                  <SelectItem value="competitive">Competitive</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <span className="font-mono text-micro text-ink-subtle uppercase">
                Preferred language
              </span>
              <Select
                value={preferredLanguage}
                onValueChange={(val) => {
                  if (val) {
                    setPreferredLanguage(val as StudyGoalSettings["preferredLanguage"]);
                  }
                }}
              >
                <SelectTrigger aria-label="Preferred language" className="mt-1.5 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="python">Python</SelectItem>
                  <SelectItem value="typescript">TypeScript</SelectItem>
                  <SelectItem value="cpp">C++</SelectItem>
                  <SelectItem value="java">Java</SelectItem>
                  <SelectItem value="go">Go</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="button"
              size="sm"
              disabled={pending !== null}
              onClick={() => void handleSaveGoals()}
            >
              <SaveIcon className="size-3.5" aria-hidden="true" />
              Save study goals
            </Button>
          </div>
        </div>
      </section>

      <section className="grid gap-6 border-b border-hairline pb-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
        <div>
          <p className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
            02 / Spaced repetition
          </p>
          <h2 className="mt-2 font-display text-title-sm font-semibold text-ink">
            Review intervals
          </h2>
        </div>

        <div className="space-y-4 rounded-sm border border-hairline bg-panel p-5">
          <p className="font-sans text-body text-ink-muted">
            Day intervals used when grading cards Good or Easy in Revision Mode.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Input
              value={intervalDraft}
              onChange={(e) => setIntervalDraft(e.target.value)}
              aria-label="Spaced repetition intervals"
              className="max-w-xs font-mono"
            />
            <Button type="button" size="sm" onClick={handleSaveIntervals}>
              Save intervals
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                resetRevisionIntervals();
                setIntervalDraft("1, 3, 7, 14, 30");
                toast.success("Restored default intervals.");
              }}
            >
              Reset default
            </Button>
          </div>
        </div>
      </section>

      <section className="grid gap-6 border-b border-hairline pb-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
        <div>
          <p className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
            03 / Data & backup
          </p>
          <h2 className="mt-2 font-display text-title-sm font-semibold text-ink">
            Export, import & reset
          </h2>
        </div>

        <div className="space-y-4 rounded-sm border border-hairline bg-panel p-5">
          <p className="font-mono text-micro tracking-[0.1em] text-ink-subtle uppercase">
            Format dsa-tracker-backup · v1 · {dsaCurriculum.phases.length} phases ·{" "}
            {dsaCurriculum.problems.length} problems · {snapshot.problemAttempts.length}{" "}
            attempts · {snapshot.revisionAttempts.length} reviews
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const backup = createDSABackupFile(snapshot);
                const blob = new Blob([JSON.stringify(backup, null, 2)], {
                  type: "application/json;charset=utf-8",
                });
                const url = URL.createObjectURL(blob);
                const anchor = document.createElement("a");
                anchor.href = url;
                anchor.download = `dsa-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
                anchor.click();
                URL.revokeObjectURL(url);
                toast.success("DSA backup exported.");
              }}
            >
              <DownloadIcon className="size-3.5" aria-hidden="true" />
              Export DSA JSON
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pending !== null}
              onClick={() => {
                if (!requireAuth()) return;
                fileInputRef.current?.click();
              }}
            >
              <FolderInputIcon className="size-3.5" aria-hidden="true" />
              Import DSA JSON
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className={hiddenInputClass}
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => void handleImportFile(e)}
            />

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pending !== null || undoStack.undoStack.length === 0}
              onClick={() => void handleUndo()}
            >
              <Undo2Icon className="size-3.5" aria-hidden="true" />
              Undo ({undoStack.undoStack.length})
            </Button>

            <AlertDialog>
              <AlertDialogTrigger
                render={(props) => (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={pending !== null}
                    {...props}
                  >
                    <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                    Reset DSA progress
                  </Button>
                )}
              />
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Reset all DSA progress?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Clears all problem statuses, attempts, revision history, lesson
                    progress, and mock interviews. You can immediately undo right after
                    resetting.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep data</AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    onClick={() => void handleReset()}
                  >
                    Reset progress
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="dsa-mcp-settings"
        className="grid gap-6 pb-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10"
      >
        <div>
          <p className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
            04 / MCP &amp; Agents
          </p>
          <h2
            id="dsa-mcp-settings"
            className="mt-2 font-display text-title-sm font-semibold text-ink"
          >
            Connect AI tools
          </h2>
        </div>

        <div className="space-y-4 rounded-sm border border-hairline bg-panel p-5">
          <p className="font-sans text-body text-ink-muted">
            Connect Claude Desktop, Cursor, or VS Code to read and log DSA progress over
            the remote MCP server, manage API tokens, and review agent access.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/settings/mcp"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-2")}
            >
              Open MCP &amp; Agents
              <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
