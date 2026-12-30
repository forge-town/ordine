import type { StateCreator } from "zustand";

export type PipelinesViewMode = "card" | "table";

export interface PipelinesPageSlice {
  search: string;
  selectedTags: string[];
  activeFilter: PipelineFilter;
  viewMode: PipelinesViewMode;

  handleSearchInputChange: (value: string) => void;
  handleClearSearchButtonClick: () => void;
  handleTagBadgeClick: (tag: string) => void;
  handleClearTagsButtonClick: () => void;
  handleFilterChange: (filter: PipelineFilter) => void;
  handleViewModeChange: (viewMode: PipelinesViewMode) => void;
}

export const PIPELINE_FILTERS = ["all", "savedSkills", "drafts", "scheduled"] as const;
export type PipelineFilter = (typeof PIPELINE_FILTERS)[number];

export const createPipelinesPageSlice: StateCreator<PipelinesPageSlice> = (set) => ({
  search: "",
  selectedTags: [],
  activeFilter: "all",
  viewMode: "table",

  handleSearchInputChange: (search) => set({ search }),
  handleClearSearchButtonClick: () => set({ search: "" }),
  handleTagBadgeClick: (tag) =>
    set((state) => ({
      selectedTags: state.selectedTags.includes(tag)
        ? state.selectedTags.filter((t) => t !== tag)
        : [...state.selectedTags, tag],
    })),
  handleClearTagsButtonClick: () => set({ selectedTags: [] }),
  handleFilterChange: (activeFilter) => set({ activeFilter }),
  handleViewModeChange: (viewMode) => set({ viewMode }),
});
