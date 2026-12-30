import { useEffect, useState, type ChangeEvent } from "react";
import { Eye, EyeOff, KeyRound, Plus, Save, Trash2 } from "lucide-react";
import type { AgentRuntime } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";

interface EnvRow {
  id: string;
  key: string;
  value: string;
}

const RUNTIME_ENV_HINTS: Partial<
  Record<
    AgentRuntime,
    { description: string; suggestedKeys: readonly { key: string; hint: string }[] }
  >
> = {
  zcode: {
    description:
      "添加智谱 Coding Plan API Key（BIGMODEL_API_KEY）后，底部状态栏将直接读取 ZCode 真实的 5 小时模型额度百分比与重置倒计时。",
    suggestedKeys: [{ key: "BIGMODEL_API_KEY", hint: "智谱 Coding Plan API Key" }],
  },
  "deepseek-harness": {
    description: "配置 DeepSeek API 密钥以支持实时余额展示与模型调用。",
    suggestedKeys: [{ key: "DEEPSEEK_API_KEY", hint: "DeepSeek API Key" }],
  },
};

const toRows = (env?: Record<string, string>): EnvRow[] =>
  Object.entries(env ?? {}).map(([key, value], index) => ({
    id: `env-${index}-${key}`,
    key,
    value,
  }));

const toEnvRecord = (rows: readonly EnvRow[]): Record<string, string> => {
  const result: Record<string, string> = {};
  for (const row of rows) {
    const trimmedKey = row.key.trim();
    if (!trimmedKey) continue;
    result[trimmedKey] = row.value.trim();
  }

  return result;
};

const envEquals = (
  left: Record<string, string> | undefined,
  right: Record<string, string>,
): boolean => {
  const leftEntries = Object.entries(left ?? {}).filter(([key]) => key.trim().length > 0);
  const rightEntries = Object.entries(right);
  if (leftEntries.length !== rightEntries.length) return false;

  return leftEntries.every(([key, value]) => right[key] === value);
};

export interface RuntimeEnvCardProps {
  disabled?: boolean;
  runtimeType: AgentRuntime;
  showSaveButton?: boolean;
  value?: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
}

export const RuntimeEnvCard = ({
  disabled = false,
  runtimeType,
  showSaveButton = true,
  value,
  onChange: handleEnvChange,
}: RuntimeEnvCardProps) => {
  const [rows, setRows] = useState<EnvRow[]>(() => toRows(value));
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setRows(toRows(value));
  }, [value]);

  const hintMeta = RUNTIME_ENV_HINTS[runtimeType];
  const currentRecord = toEnvRecord(rows);
  const isDirty = !envEquals(value, currentRecord);
  const existingKeySet = new Set(rows.map((row) => row.key.trim()));

  const commitIfImmediate = (nextRows: EnvRow[]) => {
    setRows(nextRows);
    if (!showSaveButton) {
      handleEnvChange(toEnvRecord(nextRows));
    }
  };

  const handleAddRow = (presetKey = "") => {
    const nextRow: EnvRow = {
      id: `env-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      key: presetKey,
      value: "",
    };
    commitIfImmediate([...rows, nextRow]);
  };

  const handleRemoveRow = (id: string) => {
    commitIfImmediate(rows.filter((row) => row.id !== id));
  };

  const handleKeyInput = (id: string, event: ChangeEvent<HTMLInputElement>) => {
    const nextKey = event.target.value;
    commitIfImmediate(rows.map((row) => (row.id === id ? { ...row, key: nextKey } : row)));
  };

  const handleValueInput = (id: string, event: ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value;
    commitIfImmediate(rows.map((row) => (row.id === id ? { ...row, value: nextValue } : row)));
  };

  const handleToggleReveal = (id: string) => {
    setRevealedIds((current) => ({ ...current, [id]: !current[id] }));
  };

  const handleSaveClick = () => {
    handleEnvChange(currentRecord);
  };

  const handleAddEmptyClick = () => handleAddRow("");

  return (
    <div className="space-y-3" data-testid="runtime-env-card">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <KeyRound className="size-3.5 text-muted-foreground" />
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              环境变量
            </h3>
          </div>
          <p className="text-xs leading-5 text-muted-foreground">
            {hintMeta?.description ?? "为此运行时配置额外的环境变量（如 API Key 或端点覆盖）。"}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            className="h-7 gap-1 px-2 text-xs"
            data-testid="runtime-env-add"
            disabled={disabled}
            size="sm"
            type="button"
            variant="outline"
            onClick={handleAddEmptyClick}
          >
            <Plus className="size-3" />
            添加变量
          </Button>
          {showSaveButton ? (
            <Button
              className="h-7 gap-1 px-2.5 text-xs"
              data-testid="runtime-env-save"
              disabled={disabled || !isDirty}
              size="sm"
              type="button"
              onClick={handleSaveClick}
            >
              <Save className="size-3" />
              保存
            </Button>
          ) : null}
        </div>
      </div>

      {hintMeta?.suggestedKeys.some((item) => !existingKeySet.has(item.key)) ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {hintMeta.suggestedKeys
            .filter((item) => !existingKeySet.has(item.key))
            .map((item) => {
              const handlePresetClick = () => handleAddRow(item.key);

              return (
                <Button
                  key={item.key}
                  className="h-6 gap-1 rounded-md px-2 font-mono text-[11px]"
                  data-testid={`runtime-env-preset-${item.key}`}
                  disabled={disabled}
                  size="sm"
                  type="button"
                  variant="secondary"
                  onClick={handlePresetClick}
                >
                  <Plus className="size-3" />
                  <span>{item.key}</span>
                  <span className="font-sans text-[10px] text-muted-foreground">({item.hint})</span>
                </Button>
              );
            })}
        </div>
      ) : null}

      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-surface-2/40 px-4 py-4 text-center text-xs text-muted-foreground">
          暂未配置自定义环境变量
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((row) => {
            const revealed = Boolean(revealedIds[row.id]);
            const handleRowKeyChange = (event: ChangeEvent<HTMLInputElement>) =>
              handleKeyInput(row.id, event);
            const handleRowValueChange = (event: ChangeEvent<HTMLInputElement>) =>
              handleValueInput(row.id, event);
            const handleRowRevealClick = () => handleToggleReveal(row.id);
            const handleRowRemoveClick = () => handleRemoveRow(row.id);

            return (
              <div
                key={row.id}
                className="flex flex-col gap-2 rounded-lg border border-border/80 bg-surface-2/40 p-2.5 sm:flex-row sm:items-center"
                data-testid={`runtime-env-row-${row.key || "new"}`}
              >
                <Input
                  aria-label="环境变量名"
                  className="h-8 font-mono text-xs sm:w-52 sm:shrink-0"
                  disabled={disabled}
                  placeholder="例如 BIGMODEL_API_KEY"
                  value={row.key}
                  onChange={handleRowKeyChange}
                />
                <div className="flex min-w-0 flex-1 items-center gap-1">
                  <Input
                    aria-label="环境变量值"
                    className="h-8 min-w-0 flex-1 font-mono text-xs"
                    disabled={disabled}
                    placeholder="输入值"
                    type={revealed ? "text" : "password"}
                    value={row.value}
                    onChange={handleRowValueChange}
                  />
                  <Button
                    aria-label={revealed ? "隐藏变量值" : "显示变量值"}
                    className="size-8 shrink-0"
                    disabled={disabled}
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                    onClick={handleRowRevealClick}
                  >
                    {revealed ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  </Button>
                  <Button
                    aria-label="删除变量"
                    className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                    disabled={disabled}
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                    onClick={handleRowRemoveClick}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
