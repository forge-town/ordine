import { useState, type ChangeEvent } from "react";
import { Eye, EyeOff, Loader2, Unplug } from "lucide-react";
import type { Connector } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@repo/ui/dialog";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import { cn } from "@repo/ui/lib/utils";
import type { BuiltinConnectorDefinition } from "./connectorCatalog";

export interface ConnectorSetupDialogProps {
  definition: BuiltinConnectorDefinition | null;
  connector: Connector | null;
  fieldValues: Record<string, string>;
  saving: boolean;
  disconnecting: boolean;
  canSubmit: boolean;
  onOpenChange: (open: boolean) => void;
  onFieldChange: (key: string, value: string) => void;
  onSave: () => void;
  onDisconnect: () => void;
}

export const ConnectorSetupDialog = ({
  definition,
  connector,
  fieldValues,
  saving,
  disconnecting,
  canSubmit,
  onOpenChange,
  onFieldChange,
  onSave,
  onDisconnect,
}: ConnectorSetupDialogProps) => {
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  if (!definition) return null;

  const Icon = definition.icon;
  const isConnected = Boolean(connector && connector.status === "connected");
  const handleOpenChange = (open: boolean) => onOpenChange(open);
  const handleCancel = () => onOpenChange(false);
  const handleSaveClick = () => onSave();
  const handleDisconnectClick = () => onDisconnect();
  const handleInputChange = (key: string) => (event: ChangeEvent<HTMLInputElement>) =>
    onFieldChange(key, event.target.value);
  const handleToggleReveal = (key: string) => () =>
    setRevealedKeys((current) => ({ ...current, [key]: !current[key] }));

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[86vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="flex-row items-center gap-3 border-b border-border/70 px-6 py-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 ring-1 ring-border/80">
            <Icon className={cn("size-5", definition.iconClassName)} />
          </span>
          <div className="min-w-0 text-left">
            <DialogTitle className="text-[15px] font-semibold tracking-tight">
              {isConnected ? `管理 ${definition.name}` : `连接 ${definition.name}`}
            </DialogTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">{definition.description}</p>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {definition.fields.map((field) => {
            const value = fieldValues[field.key] ?? "";
            const isRevealed = Boolean(revealedKeys[field.key]);
            const inputId = `connector-field-${definition.id}-${field.key}`;

            return (
              <div key={field.key} className="space-y-1.5">
                <Label className="text-xs font-medium text-foreground/85" htmlFor={inputId}>
                  <span>{field.label}</span>
                  {field.required ? <span className="ml-0.5 text-destructive">*</span> : null}
                </Label>
                <div className="flex items-center gap-1.5">
                  <Input
                    className={cn("h-9 rounded-lg text-sm", field.secret && "font-mono text-xs")}
                    data-testid={inputId}
                    id={inputId}
                    placeholder={
                      field.secret && isConnected ? "已配置，留空保持不变" : field.placeholder
                    }
                    type={field.secret && !isRevealed ? "password" : "text"}
                    value={value}
                    onChange={handleInputChange(field.key)}
                  />
                  {field.secret ? (
                    <Button
                      aria-label={isRevealed ? "隐藏密钥" : "显示密钥"}
                      className="size-9 shrink-0 rounded-lg"
                      size="icon-sm"
                      type="button"
                      variant="ghost"
                      onClick={handleToggleReveal(field.key)}
                    >
                      {isRevealed ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </Button>
                  ) : null}
                </div>
                {field.hint ? (
                  <p className="text-[11px] text-muted-foreground">{field.hint}</p>
                ) : null}
              </div>
            );
          })}
        </div>

        <DialogFooter className="flex items-center justify-between gap-2 border-t border-border/70 bg-surface-2/35 px-6 py-3.5 sm:justify-between">
          <div>
            {connector ? (
              <Button
                className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                data-testid="connector-disconnect-button"
                disabled={saving || disconnecting}
                size="sm"
                type="button"
                variant="ghost"
                onClick={handleDisconnectClick}
              >
                {disconnecting ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Unplug className="size-3.5" />
                )}
                断开连接
              </Button>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <Button
              disabled={saving || disconnecting}
              size="sm"
              type="button"
              variant="outline"
              onClick={handleCancel}
            >
              取消
            </Button>
            <Button
              className="gap-1.5"
              data-testid="connector-save-button"
              disabled={!canSubmit || saving || disconnecting}
              size="sm"
              type="button"
              onClick={handleSaveClick}
            >
              {saving ? <Loader2 className="size-3.5 animate-spin" /> : null}
              {isConnected ? "保存配置" : "确认连接"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
