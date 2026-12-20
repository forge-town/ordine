import { useTranslation } from "react-i18next";
import { Button } from "@repo/ui/button";
import { ExecutionJsonObjectSchema, type ExecutionPortDefinition } from "@repo/schemas";
import { TextField } from "./TextField";
import { ChoiceField } from "./ChoiceField";
import { ToggleField } from "./ToggleField";
import { JsonField } from "./JsonField";
export const PortsEditor = ({
  label,
  ports,
  onChange,
}: {
  label: string;
  ports: ExecutionPortDefinition[];
  onChange: (ports: ExecutionPortDefinition[]) => void;
}) => {
  const { t } = useTranslation();

  const update = (index: number, patch: Partial<ExecutionPortDefinition>) =>
    onChange(ports.map((port, current) => (current === index ? { ...port, ...patch } : port)));
  const handleAddPort: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
    onChange([
      ...ports,
      {
        id: `port${ports.length + 1}`,
        valueType: "text",
        cardinality: "one",
        required: true,
        allowEmpty: false,
      },
    ]);

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-medium">{label}</h3>
        <Button disabled={ports.length >= 64} size="sm" variant="outline" onClick={handleAddPort}>
          {t("executionUi.addPort")}
        </Button>
      </div>
      {ports.length === 0 && (
        <p className="text-sm text-muted-foreground">{t("executionUi.noPortsDefined")}</p>
      )}
      {ports.map((port, index) => {
        const handleIdChange: NonNullable<React.ComponentProps<typeof TextField>["onChange"]> = (
          id,
        ) => update(index, { id });
        const handleTypeChange: NonNullable<
          React.ComponentProps<typeof ChoiceField>["onChange"]
        > = (kind) =>
          update(index, {
            valueType: kind as ExecutionPortDefinition["valueType"],
            jsonSchema: undefined,
            mimeTypes: undefined,
          });
        const handleCardinalityChange: NonNullable<
          React.ComponentProps<typeof ChoiceField>["onChange"]
        > = (cardinality) => update(index, { cardinality: cardinality as "one" | "many" });
        const handleRequiredChange: NonNullable<
          React.ComponentProps<typeof ToggleField>["onChange"]
        > = (required) => update(index, { required });
        const handleAllowEmptyChange: NonNullable<
          React.ComponentProps<typeof ToggleField>["onChange"]
        > = (allowEmpty) => update(index, { allowEmpty });
        const handleRemovePort: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
          onChange(ports.filter((_, current) => current !== index));
        const handleMimeTypesChange: NonNullable<
          React.ComponentProps<typeof TextField>["onChange"]
        > = (value) =>
          update(index, {
            mimeTypes: value
              ? value
                  .split(",")
                  .map((item) => item.trim())
                  .filter(Boolean)
              : undefined,
          });
        const handleSchemaCommit: NonNullable<
          React.ComponentProps<typeof JsonField>["onCommit"]
        > = (value) => update(index, { jsonSchema: ExecutionJsonObjectSchema.parse(value) });

        return (
          <div key={index} className="space-y-3 rounded-lg bg-surface-2 p-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <TextField
                label={t("executionUi.portId")}
                value={port.id}
                onChange={handleIdChange}
              />
              <ChoiceField
                label={t("executionUi.valueType")}
                options={[
                  { value: "text", label: t("executionUi.text") },
                  { value: "json", label: "JSON" },
                  { value: "artifact", label: t("executionUi.fileArtifact") },
                  {
                    value: "image-inline",
                    label: t("executionUi.inlineImageUnsupported"),
                    disabled: true,
                  },
                ]}
                value={port.valueType}
                onChange={handleTypeChange}
              />
              <ChoiceField
                label={t("executionUi.count")}
                options={[
                  { value: "one", label: t("executionUi.singleValue") },
                  { value: "many", label: t("executionUi.multipleValuesOrdered") },
                ]}
                value={port.cardinality}
                onChange={handleCardinalityChange}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <ToggleField
                checked={port.required}
                label={t("executionUi.required")}
                onChange={handleRequiredChange}
              />
              <ToggleField
                checked={port.allowEmpty}
                label={t("executionUi.emptyAllowed")}
                onChange={handleAllowEmptyChange}
              />
              <Button size="sm" variant="ghost" onClick={handleRemovePort}>
                {t("executionUi.removePort")}
              </Button>
            </div>
            {port.valueType === "artifact" && (
              <TextField
                label={t("executionUi.mimeRestrictionsOptionalCommaSeparated")}
                value={port.mimeTypes?.join(", ") ?? ""}
                onChange={handleMimeTypesChange}
              />
            )}
            {port.valueType === "json" && (
              <JsonField
                label={t("executionUi.jsonSchemaOptional")}
                schema={ExecutionJsonObjectSchema}
                value={port.jsonSchema ?? {}}
                onCommit={handleSchemaCommit}
              />
            )}
          </div>
        );
      })}
    </section>
  );
};
