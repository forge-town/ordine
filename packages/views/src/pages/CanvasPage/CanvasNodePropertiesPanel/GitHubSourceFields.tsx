import {
  DISCLOSURE_MODE_ENUM,
  SOURCE_TYPE_ENUM,
  type DisclosureMode,
  type SourceType,
} from "@repo/schemas";
import { Label } from "@repo/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/select";
import { ExcludedPathsField } from "./ExcludedPathsField";
import { disclosureModeLabelKeys, sourceTypeLabelKeys } from "./nodePropertyLabels";
import { type useNodeProperties } from "./useNodeProperties";

export const GitHubSourceFields = ({
  nodeProperties,
}: {
  nodeProperties: NonNullable<ReturnType<typeof useNodeProperties>>;
}) => {
  const {
    t,
    selectedNode,
    handleNodeAddExcludedPath,
    handleNodeRemoveExcludedPath,
    data,
    handleUpdateNodeData,
    renderTextField,
    renderTextareaField,
  } = nodeProperties;

  return (
    <>
      {data.nodeType === "github-project" && (
        <>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              {t("canvas.propertiesPanel.fields.sourceType")}
            </Label>
            <Select
              value={data.sourceType ?? SOURCE_TYPE_ENUM.GITHUB}
              onValueChange={(value) => handleUpdateNodeData({ sourceType: value as SourceType })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.values(SOURCE_TYPE_ENUM) as SourceType[]).map((type) => (
                  <SelectItem key={type} value={type}>
                    {t(sourceTypeLabelKeys[type])}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {renderTextField({
            field: "owner",
            label: t("canvas.propertiesPanel.fields.owner"),
            value: data.owner,
          })}
          {renderTextField({
            field: "repo",
            label: t("canvas.propertiesPanel.fields.repository"),
            value: data.repo,
          })}
          {renderTextField({
            field: "branch",
            label: t("canvas.propertiesPanel.fields.branch"),
            value: data.branch ?? "",
          })}
          {renderTextField({
            field: "localPath",
            label: t("canvas.propertiesPanel.fields.localPath"),
            value: data.localPath ?? "",
          })}
          {data.sourceType !== SOURCE_TYPE_ENUM.LOCAL && (
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                {t("canvas.propertiesPanel.fields.disclosureMode")}
              </Label>
              <Select
                value={data.disclosureMode ?? DISCLOSURE_MODE_ENUM.TREE}
                onValueChange={(value) =>
                  handleUpdateNodeData({ disclosureMode: value as DisclosureMode })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.values(DISCLOSURE_MODE_ENUM) as DisclosureMode[]).map((mode) => (
                    <SelectItem key={mode} value={mode}>
                      {t(disclosureModeLabelKeys[mode])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <ExcludedPathsField
            excludedPaths={data.excludedPaths}
            nodeId={selectedNode.id}
            onAdd={handleNodeAddExcludedPath}
            onRemove={handleNodeRemoveExcludedPath}
          />
          {renderTextareaField({
            field: "description",
            label: t("canvas.propertiesPanel.fields.description"),
            value: data.description ?? "",
          })}
        </>
      )}
    </>
  );
};
