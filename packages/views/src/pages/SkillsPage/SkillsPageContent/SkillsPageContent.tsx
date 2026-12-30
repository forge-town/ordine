import { useState } from "react";
import { Download, Plus, Search, Wand2 } from "lucide-react";
import { Badge } from "@repo/ui/badge";
import { Button } from "@repo/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@repo/ui/dialog";
import { Input } from "@repo/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@repo/ui/tabs";
import { cn } from "@repo/ui/lib/utils";
import { PageHeader } from "../../../components/PageHeader";
import { PageLoadingState } from "../../../components/PageLoadingState";
import { PageState } from "../../../components/PageState";
import { SkillCard } from "../SkillCard";
import { useSkillLibrary } from "./useSkillLibrary";

export const SkillsPageContent = () => {
  const skillLibrary = useSkillLibrary();
  const [showImportDialog, setShowImportDialog] = useState(false);
  const {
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
  } = skillLibrary;

  const handleOpenImportDialog = () => setShowImportDialog(true);
  const handleCloseImportDialog = () => setShowImportDialog(false);
  const handleImportDialogOpenChange = (open: boolean) => setShowImportDialog(open);
  const handleSourceChange = (next: string | null) => {
    if (!next) return;
    const matched = visibleSourceFilters.find((item) => item === next);
    if (matched) handleSetSource(matched);
  };

  if (skillsQuery.isLoading) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader
          actions={
            <>
              <Button disabled size="sm" variant="outline">
                <Download className="size-3.5" />
                {t("common.import")}
              </Button>
              <Button size="sm" onClick={handleOpenCreateDialogClick}>
                <Plus className="size-4" />
                {t("skills.createSkill")}
              </Button>
            </>
          }
          icon={<Wand2 className="size-[18px] text-muted-foreground" />}
          sub="管理可复用的技能指令，支持新建或从本地目录导入。"
          title={t("skills.title")}
        />
        <PageLoadingState variant="skills" />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader
        actions={
          <>
            <Button size="sm" variant="outline" onClick={handleOpenImportDialog}>
              <Download className="size-3.5" />
              {t("common.import")}
            </Button>
            <Button size="sm" onClick={handleOpenCreateDialogClick}>
              <Plus className="size-4" />
              {t("skills.createSkill")}
            </Button>
          </>
        }
        icon={<Wand2 className="size-[18px] text-muted-foreground" />}
        sub="管理可复用的技能指令，支持新建或从本地目录导入。"
        title={t("skills.title")}
      />

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-7">
        <Tabs value={source} onValueChange={handleSourceChange}>
          <TabsList className="max-w-full flex-nowrap overflow-x-auto no-bar">
            {visibleSourceFilters.map((item) => (
              <TabsTrigger key={item} className="shrink-0 whitespace-nowrap" value={item}>
                {item}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-60">
          <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-8 pl-8 text-sm"
            placeholder={t("skills.search")}
            value={search}
            onChange={(event) => handleSetSearch(event.target.value)}
          />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-8 pt-1 sm:px-7">
        {filtered.length === 0 ? (
          <PageState
            action={
              skills.length === 0 ? (
                <Button size="sm" onClick={handleOpenCreateDialogClick}>
                  <Plus className="size-3.5" />
                  {t("skills.createSkill")}
                </Button>
              ) : undefined
            }
            icon={<Wand2 />}
            title={skills.length === 0 ? t("skills.noSkills") : t("common.noResults")}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3">
            {filtered.map((skill) => (
              <SkillCard
                key={skill.id}
                item={skill}
                onCreateOperation={handleCreateOperationClick}
                onDelete={handleDeleteSkillClick}
              />
            ))}
          </div>
        )}
      </div>

      <Dialog open={showImportDialog} onOpenChange={handleImportDialogOpenChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("common.import")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="flex items-center gap-2">
              <Input
                className="h-8 flex-1 text-sm"
                placeholder={t("skills.importPath")}
                value={importPath}
                onChange={handleImportPathInputChange}
              />
              <Button
                className="h-8 shrink-0"
                disabled={!importPath.trim() || isPreviewing}
                size="sm"
                variant="outline"
                onClick={handlePreviewImportClick}
              >
                <Download className="size-3.5" />
                {isPreviewing ? t("skills.scanning") : t("skills.previewImport")}
              </Button>
            </div>
            {importErrors.length > 0 ? (
              <div className="space-y-1">
                {importErrors.map((error) => (
                  <p key={error} className="text-xs text-destructive">
                    {error}
                  </p>
                ))}
              </div>
            ) : null}
            {importCandidates.length > 0 ? (
              <div className="grid max-h-72 grid-cols-1 gap-2 overflow-y-auto">
                {importCandidates.map((candidate) => {
                  const isOwned = ownedSkillNames.has(candidate.name);
                  const isSelected = selectedCandidateIds.has(candidate.id);

                  return (
                    <Button
                      key={candidate.id}
                      unstyled
                      className={cn(
                        "rounded-lg border bg-background p-3 text-left text-sm transition-colors",
                        isOwned
                          ? "cursor-not-allowed border-border opacity-50"
                          : isSelected
                            ? "border-primary"
                            : "border-border hover:border-primary/50",
                      )}
                      disabled={isOwned}
                      type="button"
                      onClick={() => handleCandidateToggle(candidate.id)}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium">{candidate.label}</span>
                        <Badge variant={isOwned ? "outline" : isSelected ? "default" : "secondary"}>
                          {isOwned
                            ? t("skills.owned")
                            : isSelected
                              ? t("skills.selected")
                              : t("skills.skipped")}
                        </Badge>
                      </div>
                      <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                        {candidate.description.split("\n")[0]}
                      </p>
                    </Button>
                  );
                })}
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={handleCloseImportDialog}>
              {t("common.cancel")}
            </Button>
            {importCandidates.length > 0 ? (
              <Button
                disabled={selectedCandidateIds.size === 0 || isImporting}
                size="sm"
                onClick={handleImportClick}
              >
                {isImporting
                  ? t("skills.importing")
                  : t("skills.importSelected", { count: selectedCandidateIds.size })}
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showCreateDialog} onOpenChange={handleCreateDialogOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("skills.createSkill")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <label className="block text-xs font-medium">
              {t("common.name")}
              <Input
                className="mt-1 h-8 text-sm"
                placeholder="skill-name"
                value={createForm.name}
                onChange={handleCreateFieldChange("name")}
              />
            </label>
            <label className="block text-xs font-medium">
              {t("skills.label")}
              <Input
                className="mt-1 h-8 text-sm"
                placeholder="Skill Label"
                value={createForm.label}
                onChange={handleCreateFieldChange("label")}
              />
            </label>
            <label className="block text-xs font-medium">
              {t("common.description")}
              <Input
                className="mt-1 h-8 text-sm"
                placeholder={t("skills.descriptionPlaceholder")}
                value={createForm.description}
                onChange={handleCreateFieldChange("description")}
              />
            </label>
          </div>
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={handleCreateDialogCancelClick}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={!createForm.name.trim() || !createForm.label.trim()}
              size="sm"
              onClick={handleCreateSkillClick}
            >
              {t("common.create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
