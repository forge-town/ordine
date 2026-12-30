import type { EndNodeData } from "@repo/schemas";
import { Label } from "@repo/ui/label";
import { Textarea } from "@repo/ui/textarea";
import { fieldId } from "./nodePropertyLabels";

export interface EndNodePropertiesFieldsProps {
  data: EndNodeData;
  nodeId: string;
  onUpdate: (patch: Partial<EndNodeData>) => void;
}

export const EndNodePropertiesFields = ({
  data,
  nodeId,
  onUpdate,
}: EndNodePropertiesFieldsProps) => {
  const handleDescriptionChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    onUpdate({ description: event.target.value });
  };

  return (
    <div className="space-y-3">
      <p className="rounded-lg border border-border/70 bg-surface-2/40 px-2.5 py-2 text-xs leading-relaxed text-muted-foreground">
        结束节点仅用于标记流程或分支终止，不参与数据落盘或网络推送。需要通过 HTTP
        推送或本地文件交付结果时，请在对应的输出节点中配置输出去向。
      </p>

      <div className="space-y-1.5">
        <Label
          className="text-xs font-medium text-muted-foreground"
          htmlFor={fieldId(nodeId, "description")}
        >
          说明
        </Label>
        <Textarea
          className="min-h-16 text-xs"
          id={fieldId(nodeId, "description")}
          placeholder="可选：备注结束条件或流程说明"
          value={data.description ?? ""}
          onChange={handleDescriptionChange}
        />
      </div>
    </div>
  );
};
