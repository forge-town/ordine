import { useTranslation } from "react-i18next";
import { ExecutionValueSchema, type ExecutionCondition } from "@repo/schemas";
import { ChoiceField } from "./ChoiceField";
import { TextField } from "./TextField";
import { ToggleField } from "./ToggleField";
import { JsonField } from "./JsonField";
export const ConditionEditor = ({
  value,
  onChange,
  valueType = "text",
  optional = true,
}: {
  value?: ExecutionCondition;
  onChange: (value: ExecutionCondition | undefined) => void;
  valueType?: "text" | "json" | "artifact";
  optional?: boolean;
}) => {
  const { t } = useTranslation();

  const handleOperatorChange: NonNullable<React.ComponentProps<typeof ChoiceField>["onChange"]> = (
    operator,
  ) =>
    onChange(
      operator === "always"
        ? undefined
        : operator === "non_empty"
          ? { operator, negate: false }
          : operator === "contains"
            ? { operator, expected: "", negate: false }
            : {
                operator: "equals",
                expected:
                  valueType === "json"
                    ? { kind: "json", value: {} }
                    : valueType === "artifact"
                      ? { kind: "artifact", artifactId: "" }
                      : { kind: "text", value: "" },
                negate: false,
              },
    );
  const handleInvertChange: NonNullable<React.ComponentProps<typeof ToggleField>["onChange"]> = (
    negate,
  ) => {
    if (!value) return;

    return onChange({ ...value, negate });
  };
  const handleTextChange: NonNullable<React.ComponentProps<typeof TextField>["onChange"]> = (
    expected,
  ) => {
    if (value?.operator !== "contains") return;

    return onChange({ ...value, expected });
  };
  const handleJsonCommit: NonNullable<React.ComponentProps<typeof JsonField>["onCommit"]> = (
    next,
  ) => {
    if (value?.operator !== "equals") return;

    return onChange({
      ...value,
      expected: ExecutionValueSchema.parse({ kind: "json", value: next }),
    });
  };
  const handleComparisonChange: NonNullable<React.ComponentProps<typeof TextField>["onChange"]> = (
    expected,
  ) => {
    if (value?.operator !== "equals") return;

    return onChange({
      ...value,
      expected:
        valueType === "artifact"
          ? { kind: "artifact", artifactId: expected }
          : { kind: "text", value: expected },
    });
  };

  return (
    <div className="space-y-3">
      <ChoiceField
        label={t("executionUi.executionCondition")}
        options={[
          ...(optional ? [{ value: "always", label: t("executionUi.always") }] : []),
          { value: "non_empty", label: t("executionUi.notEmpty") },
          { value: "equals", label: t("executionUi.equals") },
          {
            value: "contains",
            label: t("executionUi.containsText"),
            disabled: valueType !== "text",
          },
        ]}
        value={value?.operator ?? "always"}
        onChange={handleOperatorChange}
      />
      {value && (
        <ToggleField
          checked={value.negate}
          label={t("executionUi.invertCondition")}
          onChange={handleInvertChange}
        />
      )}
      {value?.operator === "contains" && (
        <TextField
          label={t("executionUi.textToMatch")}
          value={value.expected}
          onChange={handleTextChange}
        />
      )}
      {value?.operator === "equals" &&
        (value.expected.kind === "json" ? (
          <JsonField
            label={t("executionUi.jsonValueToMatch")}
            value={value.expected.value}
            onCommit={handleJsonCommit}
          />
        ) : (
          <TextField
            label={
              value.expected.kind === "artifact"
                ? t("executionUi.artifactIdToMatch")
                : t("executionUi.textToCompare")
            }
            value={
              value.expected.kind === "artifact" ? value.expected.artifactId : value.expected.value
            }
            onChange={handleComparisonChange}
          />
        ))}
    </div>
  );
};
