import { useMemo, useState, type ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { useCreate, useDataProvider, useDelete, useList } from "@refinedev/core";
import type { Skill } from "@repo/schemas";
import { ResourceName } from "../../../constants";
import { SKILL_SOURCE_FILTERS, useSkillsPageStore } from "../_store";
import {
  type SkillImportCandidate,
  type SkillImportPreview,
  toSkillCardItem,
} from "./skillProjection";

export const useSkillLibrary = () => {
  const { t } = useTranslation();

  const { result: skillsResult, query: skillsQuery } = useList<Skill>({
    resource: ResourceName.skills,
  });

  const getDataProvider = useDataProvider();

  const dataProvider = getDataProvider();

  const skills = skillsResult.data;

  const [importPath, setImportPath] = useState("");

  const [importCandidates, setImportCandidates] = useState<SkillImportCandidate[]>([]);

  const [selectedCandidateIds, setSelectedCandidateIds] = useState<Set<string>>(new Set());

  const [importErrors, setImportErrors] = useState<string[]>([]);

  const [isPreviewing, setIsPreviewing] = useState(false);

  const [isImporting, setIsImporting] = useState(false);

  const [showCreateDialog, setShowCreateDialog] = useState(false);

  const [createForm, setCreateForm] = useState({ name: "", label: "", description: "" });

  const { mutateAsync: createSkill } = useCreate();

  const { mutateAsync: deleteSkill } = useDelete();

  const store = useSkillsPageStore();

  const search = useStore(store, (state) => state.search);

  const source = useStore(store, (state) => state.source);

  const handleSetSearch = useStore(store, (state) => state.handleSetSearch);

  const handleSetSource = useStore(store, (state) => state.handleSetSource);

  const handleCreateOperationClick = useStore(store, (state) => state.handleCreateOperationClick);

  const skillCards = useMemo(() => skills.map(toSkillCardItem), [skills]);

  const visibleSourceFilters = useMemo(() => {
    const availableSources = new Set(skillCards.map((skill) => skill.source));

    return SKILL_SOURCE_FILTERS.filter(
      (item) =>
        item === "All" ||
        item === "Claude Code" ||
        item === "Codex" ||
        item === "Hermes" ||
        availableSources.has(item),
    );
  }, [skillCards]);

  const searchLower = search.toLowerCase();

  const filtered = useMemo(
    () =>
      skillCards.filter((skill) => {
        const matchesSearch =
          !searchLower ||
          skill.name.toLowerCase().includes(searchLower) ||
          skill.title.toLowerCase().includes(searchLower) ||
          skill.description.toLowerCase().includes(searchLower) ||
          skill.operation.toLowerCase().includes(searchLower) ||
          skill.tags.some((tag) => tag.toLowerCase().includes(searchLower));

        return matchesSearch && (source === "All" || skill.source === source);
      }),
    [searchLower, skillCards, source],
  );

  const ownedSkillNames = new Set(skills.map((skill) => skill.name));

  const handlePreviewImportClick = async () => {
    setIsPreviewing(true);
    const response = await dataProvider.custom!<SkillImportPreview>({
      url: "skills/previewImport",
      method: "get",
      payload: { rootPath: importPath },
    });
    const preview = response.data;
    setImportCandidates(preview.candidates);
    setSelectedCandidateIds(
      new Set(
        preview.candidates
          .filter((candidate) => !ownedSkillNames.has(candidate.name))
          .map((candidate) => candidate.id),
      ),
    );
    setImportErrors(preview.errors);
    setIsPreviewing(false);
  };

  const handleCandidateToggle = (candidateId: string) => {
    const candidate = importCandidates.find((item) => item.id === candidateId);
    if (candidate && ownedSkillNames.has(candidate.name)) return;
    setSelectedCandidateIds((current) => {
      const next = new Set(current);
      if (next.has(candidateId)) next.delete(candidateId);
      else next.add(candidateId);

      return next;
    });
  };

  const handleImportClick = async () => {
    setIsImporting(true);
    const candidates = importCandidates.filter((candidate) =>
      selectedCandidateIds.has(candidate.id),
    );
    await dataProvider.custom!({
      url: "skills/importCandidates",
      method: "post",
      payload: { candidates },
    });
    await skillsQuery.refetch();
    setImportCandidates([]);
    setSelectedCandidateIds(new Set());
    setIsImporting(false);
  };

  const handleCreateSkillClick = async () => {
    await createSkill({
      resource: ResourceName.skills,
      values: {
        id: crypto.randomUUID(),
        name: createForm.name.trim(),
        label: createForm.label.trim(),
        description: createForm.description.trim(),
        category: "custom",
        tags: ["custom"],
      },
    });
    setCreateForm({ name: "", label: "", description: "" });
    setShowCreateDialog(false);
    await skillsQuery.refetch();
  };

  const handleDeleteSkillClick = async (skillId: string) => {
    await deleteSkill({ resource: ResourceName.skills, id: skillId });
    await skillsQuery.refetch();
  };

  const handleOpenCreateDialogClick = () => setShowCreateDialog(true);

  const handleCreateDialogOpenChange = (open: boolean) => setShowCreateDialog(open);

  const handleCreateDialogCancelClick = () => setShowCreateDialog(false);

  const handleImportPathInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    setImportPath(event.target.value);
  };

  const handleCreateFieldChange =
    (field: keyof typeof createForm) => (event: ChangeEvent<HTMLInputElement>) => {
      setCreateForm((current) => ({ ...current, [field]: event.target.value }));
    };

  return {
    t,
    skillsQuery,
    skills,
    importPath,
    importCandidates,
    selectedCandidateIds,
    importErrors,
    isPreviewing,
    isImporting,
    showCreateDialog,
    createForm,
    search,
    source,
    handleSetSearch,
    handleSetSource,
    handleCreateOperationClick,
    visibleSourceFilters,
    filtered,
    ownedSkillNames,
    handlePreviewImportClick,
    handleCandidateToggle,
    handleImportClick,
    handleCreateSkillClick,
    handleDeleteSkillClick,
    handleOpenCreateDialogClick,
    handleCreateDialogOpenChange,
    handleCreateDialogCancelClick,
    handleImportPathInputChange,
    handleCreateFieldChange,
  };
};
