"use client";

import { create } from "zustand";

type UiState = {
  selectedTopicId: string | null;
  dsaProblemId: number | null;
  startDateOpen: boolean;
  commandOpen: boolean;
  openTopic: (topicId: string) => void;
  closeTopic: () => void;
  setDsaProblemId: (problemId: number | null) => void;
  setStartDateOpen: (open: boolean) => void;
  setCommandOpen: (open: boolean) => void;
};

export const useUiStore = create<UiState>()((set) => ({
  selectedTopicId: null,
  dsaProblemId: null,
  startDateOpen: false,
  commandOpen: false,
  openTopic: (selectedTopicId) => set({ selectedTopicId }),
  closeTopic: () => set({ selectedTopicId: null }),
  setDsaProblemId: (dsaProblemId) => set({ dsaProblemId }),
  setStartDateOpen: (startDateOpen) => set({ startDateOpen }),
  setCommandOpen: (commandOpen) => set({ commandOpen }),
}));
