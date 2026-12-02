"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { createStore, useStore } from "zustand";

import { AuthRequiredError, useAuth } from "@/components/auth/auth-provider";
import { apiRequest } from "@/lib/client-api";
import {
  createUndoStack,
  popUndoSnapshot,
  pushUndoSnapshot,
  type DSAUndoStack,
} from "@/lib/dsa/backup";
import { normalizeMockInterviewResult } from "@/lib/dsa/mock-interview";
import { getProblemProgress, recordLessonVisit } from "@/lib/dsa/progress";
import { applyRevisionAttempt } from "@/lib/dsa/revision";
import type {
  DSABackupFile,
  DSASnapshot,
  MockInterviewResult,
  MockInterviewSession,
  ProblemStatus,
  RevisionOutcome,
  StudyGoalSettings,
} from "@/types/dsa";

type PendingDSAMutation =
  | { kind: "problem-meta"; problemId: number }
  | { kind: "problem-attempt"; problemId: number }
  | { kind: "revision"; problemId: number }
  | { kind: "lesson"; lessonId: string }
  | { kind: "settings" }
  | { kind: "mock-interview" }
  | { kind: "import" }
  | { kind: "reset" };

type DSAState = {
  snapshot: DSASnapshot;
  pending: PendingDSAMutation | null;
  error: string | null;
  undoStack: DSAUndoStack;
  setAuthGate: (gate: AuthGate) => void;
  clearError: () => void;
  replaceSnapshot: (snapshot: DSASnapshot) => void;
  undoLastChange: () => Promise<void>;
  updateProblemMeta: (
    problemId: number,
    input: {
      personalNotes?: string;
      codeSnippet?: string;
      bookmarked?: boolean;
      status?: ProblemStatus;
      nextReviewAt?: string | null;
    },
  ) => Promise<void>;
  logProblemAttempt: (
    problemId: number,
    input: {
      passedAllTests: boolean;
      usedHint: boolean;
      durationMinutes: number;
      language?: string;
      complexityNotes?: string;
      notes?: string;
    },
  ) => Promise<void>;
  logRevision: (input: {
    problemId: number;
    outcome: RevisionOutcome;
    durationMinutes: number;
    confidenceScore: number;
    notes?: string;
  }) => Promise<void>;
  visitLesson: (lessonId: string, phaseOrder: number) => Promise<void>;
  setLessonCompleted: (
    lessonId: string,
    phaseOrder: number,
    completed: boolean,
  ) => Promise<void>;
  toggleLessonSection: (
    lessonId: string,
    phaseOrder: number,
    sectionId: string,
  ) => Promise<void>;
  saveLessonNotes: (lessonId: string, phaseOrder: number, notes: string) => Promise<void>;
  saveStudyGoals: (input: Partial<StudyGoalSettings>) => Promise<void>;
  startMockInterview: (input: {
    durationMinutes: number;
    problemIds: number[];
    notes?: string;
  }) => Promise<MockInterviewSession>;
  completeMockInterview: (
    sessionId: string,
    input: { results: MockInterviewResult[]; notes?: string },
  ) => Promise<MockInterviewSession>;
  importBackup: (backup: DSABackupFile) => Promise<void>;
  resetAll: () => Promise<void>;
};

type AuthGate = {
  isAuthenticated: boolean;
  openAuthModal: () => void;
};

const defaultAuthGate: AuthGate = {
  isAuthenticated: true,
  openAuthModal: () => {},
};

function assertAuthenticated(authGate: AuthGate) {
  if (!authGate.isAuthenticated) {
    authGate.openAuthModal();
    throw new AuthRequiredError();
  }
}

export function createDSAStore(
  initialSnapshot: DSASnapshot,
  initialAuthGate: AuthGate = defaultAuthGate,
) {
  let authGate: AuthGate = initialAuthGate;

  return createStore<DSAState>()((set, get) => ({
    snapshot: initialSnapshot,
    pending: null,
    error: null,
    undoStack: createUndoStack(10),

    setAuthGate: (gate) => {
      authGate = gate;
    },

    clearError: () => set({ error: null }),

    replaceSnapshot: (snapshot) => set({ snapshot, pending: null, error: null }),

    undoLastChange: async () => {
      assertAuthenticated(authGate);
      const { undoStack, pending } = get();
      if (pending !== null) return;
      const { snapshot: previous, stack } = popUndoSnapshot(undoStack);
      if (!previous) return;
      const current = get().snapshot;
      set({
        snapshot: previous,
        undoStack: stack,
        pending: { kind: "import" },
        error: null,
      });
      try {
        const backup: DSABackupFile = {
          format: "dsa-tracker-backup",
          version: 1,
          exportedAt: new Date().toISOString(),
          data: previous,
        };
        const next = await apiRequest<DSASnapshot>("/api/dsa/import", {
          method: "POST",
          body: JSON.stringify(backup),
        });
        set({ snapshot: next, pending: null });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to undo change.";
        set({ snapshot: current, pending: null, error: message });
        throw err;
      }
    },

    updateProblemMeta: async (problemId, input) => {
      assertAuthenticated(authGate);
      const { snapshot, pending, undoStack } = get();
      if (pending !== null) return;
      const previous = snapshot;
      const prevProg = getProblemProgress(snapshot, problemId);
      const optimistic: DSASnapshot = {
        ...snapshot,
        problems: {
          ...snapshot.problems,
          [String(problemId)]: {
            ...prevProg,
            personalNotes: input.personalNotes ?? prevProg.personalNotes,
            codeSnippet: input.codeSnippet ?? prevProg.codeSnippet,
            bookmarked: input.bookmarked ?? prevProg.bookmarked,
            status: input.status ?? prevProg.status,
            nextReviewAt:
              input.nextReviewAt !== undefined
                ? input.nextReviewAt
                : prevProg.nextReviewAt,
          },
        },
      };
      set({
        snapshot: optimistic,
        pending: { kind: "problem-meta", problemId },
        error: null,
      });

      try {
        const next = await apiRequest<DSASnapshot>(`/api/dsa/problems/${problemId}`, {
          method: "PATCH",
          body: JSON.stringify(input),
        });
        set({
          snapshot: next,
          pending: null,
          undoStack: pushUndoSnapshot(undoStack, previous),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to update problem.";
        set({ snapshot: previous, pending: null, error: message });
        throw err;
      }
    },

    logProblemAttempt: async (problemId, input) => {
      assertAuthenticated(authGate);
      const { snapshot, pending, undoStack } = get();
      if (pending !== null) return;
      const previous = snapshot;
      const prevProg = getProblemProgress(snapshot, problemId);
      const optimisticStatus: ProblemStatus = !input.passedAllTests
        ? prevProg.status === "unseen"
          ? "attempted"
          : prevProg.status
        : input.usedHint
          ? prevProg.status === "solved_clean" || prevProg.status === "mastered"
            ? prevProg.status
            : "solved_with_help"
          : prevProg.status === "mastered"
            ? "mastered"
            : "solved_clean";

      set({
        snapshot: {
          ...snapshot,
          problems: {
            ...snapshot.problems,
            [String(problemId)]: {
              ...prevProg,
              status: optimisticStatus,
              attemptCount: prevProg.attemptCount + 1,
            },
          },
        },
        pending: { kind: "problem-attempt", problemId },
        error: null,
      });

      try {
        const next = await apiRequest<DSASnapshot>(
          `/api/dsa/problems/${problemId}/attempt`,
          {
            method: "POST",
            body: JSON.stringify(input),
          },
        );
        set({
          snapshot: next,
          pending: null,
          undoStack: pushUndoSnapshot(undoStack, previous),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to log attempt.";
        set({ snapshot: previous, pending: null, error: message });
        throw err;
      }
    },

    logRevision: async (input) => {
      assertAuthenticated(authGate);
      const { snapshot, pending, undoStack } = get();
      if (pending !== null) return;
      const previous = snapshot;
      const optimistic = applyRevisionAttempt(snapshot, {
        id: "optimistic",
        problemId: input.problemId,
        outcome: input.outcome,
        durationMinutes: input.durationMinutes,
        confidenceScore: input.confidenceScore,
        notes: input.notes,
      });
      set({
        snapshot: optimistic,
        pending: { kind: "revision", problemId: input.problemId },
        error: null,
      });

      try {
        const next = await apiRequest<DSASnapshot>("/api/dsa/revision", {
          method: "POST",
          body: JSON.stringify(input),
        });
        set({
          snapshot: next,
          pending: null,
          undoStack: pushUndoSnapshot(undoStack, previous),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to log revision.";
        set({ snapshot: previous, pending: null, error: message });
        throw err;
      }
    },

    visitLesson: async (lessonId, phaseOrder) => {
      if (!authGate.isAuthenticated) return;
      const { snapshot, pending } = get();
      if (pending !== null) return;
      const previous = snapshot;
      set({
        snapshot: recordLessonVisit(snapshot, lessonId, phaseOrder),
        pending: { kind: "lesson", lessonId },
        error: null,
      });
      try {
        const next = await apiRequest<DSASnapshot>(
          `/api/dsa/lessons/${encodeURIComponent(lessonId)}`,
          {
            method: "PATCH",
            body: JSON.stringify({ phaseOrder, action: "visit" }),
          },
        );
        set({ snapshot: next, pending: null });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to record lesson visit.";
        set({ snapshot: previous, pending: null, error: message });
        throw err;
      }
    },

    setLessonCompleted: async (lessonId, phaseOrder, completed) => {
      assertAuthenticated(authGate);
      const { snapshot, pending, undoStack } = get();
      if (pending !== null) return;
      const previous = snapshot;
      const existing = snapshot.lessons[lessonId] ?? {
        lessonId,
        phaseOrder,
        completed: false,
        completedSections: [],
        lastVisitedAt: null,
        completedAt: null,
        notes: "",
      };
      set({
        snapshot: {
          ...snapshot,
          lessons: {
            ...snapshot.lessons,
            [lessonId]: { ...existing, completed },
          },
        },
        pending: { kind: "lesson", lessonId },
        error: null,
      });
      try {
        const next = await apiRequest<DSASnapshot>(
          `/api/dsa/lessons/${encodeURIComponent(lessonId)}`,
          {
            method: "PATCH",
            body: JSON.stringify({ phaseOrder, action: "set_completed", completed }),
          },
        );
        set({
          snapshot: next,
          pending: null,
          undoStack: pushUndoSnapshot(undoStack, previous),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to update lesson.";
        set({ snapshot: previous, pending: null, error: message });
        throw err;
      }
    },

    toggleLessonSection: async (lessonId, phaseOrder, sectionId) => {
      assertAuthenticated(authGate);
      const { snapshot, pending } = get();
      if (pending !== null) return;
      const previous = snapshot;
      const existing = snapshot.lessons[lessonId] ?? {
        lessonId,
        phaseOrder,
        completed: false,
        completedSections: [],
        lastVisitedAt: null,
        completedAt: null,
        notes: "",
      };
      const has = existing.completedSections.includes(sectionId);
      set({
        snapshot: {
          ...snapshot,
          lessons: {
            ...snapshot.lessons,
            [lessonId]: {
              ...existing,
              completedSections: has
                ? existing.completedSections.filter((s) => s !== sectionId)
                : [...existing.completedSections, sectionId],
            },
          },
        },
        pending: { kind: "lesson", lessonId },
        error: null,
      });
      try {
        const next = await apiRequest<DSASnapshot>(
          `/api/dsa/lessons/${encodeURIComponent(lessonId)}`,
          {
            method: "PATCH",
            body: JSON.stringify({ phaseOrder, action: "toggle_section", sectionId }),
          },
        );
        set({ snapshot: next, pending: null });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to toggle section.";
        set({ snapshot: previous, pending: null, error: message });
        throw err;
      }
    },

    saveLessonNotes: async (lessonId, phaseOrder, notes) => {
      assertAuthenticated(authGate);
      const { snapshot, pending } = get();
      if (pending !== null) return;
      const previous = snapshot;
      const existing = snapshot.lessons[lessonId] ?? {
        lessonId,
        phaseOrder,
        completed: false,
        completedSections: [],
        lastVisitedAt: null,
        completedAt: null,
        notes: "",
      };
      set({
        snapshot: {
          ...snapshot,
          lessons: {
            ...snapshot.lessons,
            [lessonId]: { ...existing, notes },
          },
        },
        pending: { kind: "lesson", lessonId },
        error: null,
      });
      try {
        const next = await apiRequest<DSASnapshot>(
          `/api/dsa/lessons/${encodeURIComponent(lessonId)}`,
          {
            method: "PATCH",
            body: JSON.stringify({ phaseOrder, action: "update_notes", notes }),
          },
        );
        set({ snapshot: next, pending: null });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to save lesson notes.";
        set({ snapshot: previous, pending: null, error: message });
        throw err;
      }
    },

    saveStudyGoals: async (input) => {
      assertAuthenticated(authGate);
      const { snapshot, pending, undoStack } = get();
      if (pending !== null) return;
      const previous = snapshot;
      set({
        snapshot: {
          ...snapshot,
          settings: { ...snapshot.settings, ...input },
        },
        pending: { kind: "settings" },
        error: null,
      });
      try {
        const next = await apiRequest<DSASnapshot>("/api/dsa/settings", {
          method: "PATCH",
          body: JSON.stringify(input),
        });
        set({
          snapshot: next,
          pending: null,
          undoStack: pushUndoSnapshot(undoStack, previous),
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to save study goals.";
        set({ snapshot: previous, pending: null, error: message });
        throw err;
      }
    },

    startMockInterview: async (input) => {
      assertAuthenticated(authGate);
      const { pending } = get();
      if (pending !== null) {
        throw new Error("Another action is in progress.");
      }
      set({ pending: { kind: "mock-interview" }, error: null });
      try {
        const result = await apiRequest<{
          session: MockInterviewSession;
          snapshot: DSASnapshot;
        }>("/api/dsa/mock-interview", {
          method: "POST",
          body: JSON.stringify({ action: "start", ...input }),
        });
        set({ snapshot: result.snapshot, pending: null });
        return result.session;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to start mock interview.";
        set({ pending: null, error: message });
        throw err;
      }
    },

    completeMockInterview: async (sessionId, input) => {
      assertAuthenticated(authGate);
      const { pending, undoStack, snapshot } = get();
      if (pending !== null) {
        throw new Error("Another action is in progress.");
      }
      const previous = snapshot;
      set({ pending: { kind: "mock-interview" }, error: null });
      try {
        const sanitizedResults = input.results.map(normalizeMockInterviewResult);
        const result = await apiRequest<{
          session: MockInterviewSession;
          snapshot: DSASnapshot;
        }>("/api/dsa/mock-interview", {
          method: "POST",
          body: JSON.stringify({
            action: "complete",
            sessionId,
            ...input,
            results: sanitizedResults,
          }),
        });
        set({
          snapshot: result.snapshot,
          pending: null,
          undoStack: pushUndoSnapshot(undoStack, previous),
        });
        return result.session;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to complete mock interview.";
        set({ pending: null, error: message });
        throw err;
      }
    },

    importBackup: async (backup) => {
      assertAuthenticated(authGate);
      const { snapshot, pending, undoStack } = get();
      if (pending !== null) return;
      const previous = snapshot;
      set({ pending: { kind: "import" }, error: null });
      try {
        const next = await apiRequest<DSASnapshot>("/api/dsa/import", {
          method: "POST",
          body: JSON.stringify(backup),
        });
        set({
          snapshot: next,
          pending: null,
          undoStack: pushUndoSnapshot(undoStack, previous),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to import backup.";
        set({ snapshot: previous, pending: null, error: message });
        throw err;
      }
    },

    resetAll: async () => {
      assertAuthenticated(authGate);
      const { snapshot, pending, undoStack } = get();
      if (pending !== null) return;
      const previous = snapshot;
      set({ pending: { kind: "reset" }, error: null });
      try {
        const next = await apiRequest<DSASnapshot>("/api/dsa/reset", {
          method: "POST",
        });
        set({
          snapshot: next,
          pending: null,
          undoStack: pushUndoSnapshot(undoStack, previous),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to reset progress.";
        set({ snapshot: previous, pending: null, error: message });
        throw err;
      }
    },
  }));
}

type DSAStore = ReturnType<typeof createDSAStore>;

const DSAStoreContext = createContext<DSAStore | null>(null);

export function DSAStoreProvider({
  initialSnapshot,
  isAuthenticated,
  children,
}: {
  initialSnapshot: DSASnapshot;
  isAuthenticated?: boolean;
  children: ReactNode;
}) {
  const auth = useAuth();
  const effectiveAuth = isAuthenticated ?? auth.isAuthenticated;

  const [store] = useState(() =>
    createDSAStore(initialSnapshot, {
      isAuthenticated: effectiveAuth,
      openAuthModal: auth.openAuthModal,
    }),
  );

  useEffect(() => {
    store.setState({ snapshot: initialSnapshot });
  }, [initialSnapshot, store]);

  useEffect(() => {
    store.getState().setAuthGate({
      isAuthenticated: effectiveAuth,
      openAuthModal: auth.openAuthModal,
    });
  }, [auth.openAuthModal, effectiveAuth, store]);

  return <DSAStoreContext.Provider value={store}>{children}</DSAStoreContext.Provider>;
}

export function useDSAStore<T>(selector: (state: DSAState) => T) {
  const store = useContext(DSAStoreContext);
  if (!store) {
    throw new Error("useDSAStore must be used inside DSAStoreProvider.");
  }
  return useStore(store, selector);
}
