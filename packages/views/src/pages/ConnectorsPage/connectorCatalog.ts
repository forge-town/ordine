import type { ComponentType, SVGProps } from "react";
import { Webhook } from "lucide-react";
import type { Connector } from "@repo/schemas";
import {
  FeishuIcon,
  FigmaIcon,
  GoogleDriveIcon,
  LinearIcon,
  NotionIcon,
  SiGitHubIcon,
  SlackIcon,
} from "../../components/icons";

export type ConnectorCategory = "engineering" | "workspace" | "automation";
export type ConnectorFilter = "all" | "connected" | ConnectorCategory;

export interface ConnectorFieldSpec {
  key: string;
  label: string;
  placeholder: string;
  secret?: boolean;
  required?: boolean;
  hint?: string;
}

export interface BuiltinConnectorDefinition {
  id: string;
  name: string;
  category: ConnectorCategory;
  categoryLabel: string;
  description: string;
  capabilities: readonly string[];
  scopes: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  iconClassName?: string;
  fields: readonly ConnectorFieldSpec[];
}

export const CONNECTOR_FILTERS: ReadonlyArray<{ id: ConnectorFilter; label: string }> = [
  { id: "all", label: "全部" },
  { id: "connected", label: "已连接" },
  { id: "engineering", label: "研发与设计" },
  { id: "workspace", label: "文档与知识库" },
  { id: "automation", label: "消息与自动化" },
];

export const BUILTIN_CONNECTOR_CATALOG: readonly BuiltinConnectorDefinition[] = [
  {
    id: "github",
    name: "GitHub",
    category: "engineering",
    categoryLabel: "研发与设计",
    description: "读取代码仓库、Pull Request 与 Issue，支持在流水线中自动执行代码评审与变更追踪。",
    capabilities: ["仓库代码", "Pull Requests", "Issues"],
    scopes: "repo, pull_requests, issues",
    icon: SiGitHubIcon,
    iconClassName: "text-foreground",
    fields: [
      {
        key: "token",
        label: "Personal Access Token",
        placeholder: "ghp_... 或 github_pat_...",
        secret: true,
        required: true,
        hint: "建议授予 repo 与 read:org 最小必要权限。",
      },
      {
        key: "owner",
        label: "默认组织 / 用户名",
        placeholder: "例如：acme-org（可选）",
      },
    ],
  },
  {
    id: "feishu",
    name: "飞书",
    category: "workspace",
    categoryLabel: "文档与知识库",
    description: "连接飞书开放平台，在流水线中读写云文档与知识库，并向群聊推送执行摘要与提醒。",
    capabilities: ["云文档", "知识库", "群消息"],
    scopes: "docx:read, docx:write, wiki:read, im:message",
    icon: FeishuIcon,
    fields: [
      {
        key: "appId",
        label: "App ID",
        placeholder: "cli_...",
        required: true,
      },
      {
        key: "appSecret",
        label: "App Secret",
        placeholder: "输入飞书自建应用密钥",
        secret: true,
        required: true,
      },
      {
        key: "webhookUrl",
        label: "默认群机器人 Webhook",
        placeholder: "https://open.feishu.cn/open-apis/bot/v2/hook/...（可选）",
      },
    ],
  },
  {
    id: "linear",
    name: "Linear",
    category: "engineering",
    categoryLabel: "研发与设计",
    description: "查询与创建研发 Issue、更新状态流转与回写验收证据，打通需求到交付闭环。",
    capabilities: ["Issues", "项目追踪", "验收流转"],
    scopes: "issues:read, issues:write, projects:read",
    icon: LinearIcon,
    iconClassName: "text-foreground",
    fields: [
      {
        key: "apiKey",
        label: "Personal API Key",
        placeholder: "lin_api_...",
        secret: true,
        required: true,
      },
      {
        key: "teamKey",
        label: "默认团队标识",
        placeholder: "例如：ENG（可选）",
      },
    ],
  },
  {
    id: "notion",
    name: "Notion",
    category: "workspace",
    categoryLabel: "文档与知识库",
    description: "检索知识库页面与数据库条目，将流水线生成的调研报告与文档自动归档至 Notion。",
    capabilities: ["页面读写", "数据库查询", "内容归档"],
    scopes: "pages:read, pages:write, databases:read",
    icon: NotionIcon,
    iconClassName: "text-foreground",
    fields: [
      {
        key: "token",
        label: "Internal Integration Secret",
        placeholder: "ntn_... 或 secret_...",
        secret: true,
        required: true,
      },
      {
        key: "rootPageId",
        label: "默认根页面 / 数据库 ID",
        placeholder: "可选，用于默认归档位置",
      },
    ],
  },
  {
    id: "figma",
    name: "Figma",
    category: "engineering",
    categoryLabel: "研发与设计",
    description: "读取设计稿画板结构、组件 Token 与批注评论，为前端开发与设计走查提供精确上下文。",
    capabilities: ["设计稿节点", "设计标注", "评论上下文"],
    scopes: "files:read, comments:read",
    icon: FigmaIcon,
    iconClassName: "text-foreground",
    fields: [
      {
        key: "token",
        label: "Personal Access Token",
        placeholder: "figd_...",
        secret: true,
        required: true,
      },
      {
        key: "teamId",
        label: "默认团队 ID",
        placeholder: "可选",
      },
    ],
  },
  {
    id: "google-drive",
    name: "Google Drive",
    category: "workspace",
    categoryLabel: "文档与知识库",
    description: "访问云端文档、表格与素材目录，作为流水线输入源或自动上传交付产物。",
    capabilities: ["云端文件", "文档导出", "目录检索"],
    scopes: "drive.readonly, drive.file",
    icon: GoogleDriveIcon,
    iconClassName: "text-foreground",
    fields: [
      {
        key: "token",
        label: "Access Token / 凭证密钥",
        placeholder: "输入 OAuth Token 或服务账号凭证",
        secret: true,
        required: true,
      },
      {
        key: "folderId",
        label: "默认文件夹 ID",
        placeholder: "可选，限定默认读写目录",
      },
    ],
  },
  {
    id: "slack",
    name: "Slack",
    category: "automation",
    categoryLabel: "消息与自动化",
    description: "向指定频道发送流水线执行结果、失败告警与人工确认请求，实时同步团队进度。",
    capabilities: ["频道通知", "运行告警", "审批提醒"],
    scopes: "chat:write, channels:read",
    icon: SlackIcon,
    fields: [
      {
        key: "botToken",
        label: "Bot User OAuth Token",
        placeholder: "xoxb-...",
        secret: true,
        required: true,
      },
      {
        key: "channelId",
        label: "默认通知频道 ID",
        placeholder: "例如：C01234567（可选）",
      },
    ],
  },
  {
    id: "webhook",
    name: "Webhook",
    category: "automation",
    categoryLabel: "消息与自动化",
    description: "通过标准 HTTP POST 回调连接任意自建服务、内部审批流或外部自动化平台。",
    capabilities: ["HTTP 回调", "事件推送", "自定义鉴权"],
    scopes: "http:post, events:dispatch",
    icon: Webhook,
    iconClassName: "text-foreground",
    fields: [
      {
        key: "endpointUrl",
        label: "Endpoint URL",
        placeholder: "https://api.example.com/webhooks/ordine",
        required: true,
      },
      {
        key: "secret",
        label: "签名密钥 / Bearer Token",
        placeholder: "可选，用于请求签名校验",
        secret: true,
      },
    ],
  },
];

export const extractProviderId = (connector: Connector): string | null => {
  const config = connector.config as Record<string, unknown> | undefined;
  if (config && typeof config["providerId"] === "string" && config["providerId"].trim()) {
    return config["providerId"].trim().toLowerCase();
  }
  const normalizedName = connector.name.trim().toLowerCase();
  const matched = BUILTIN_CONNECTOR_CATALOG.find(
    (item) => item.id === normalizedName || item.name.toLowerCase() === normalizedName,
  );

  return matched ? matched.id : null;
};

export const readConnectorFields = (connector: Connector | null): Record<string, string> => {
  if (!connector) return {};
  const config = connector.config as Record<string, unknown> | undefined;
  const rawFields =
    config && typeof config["fields"] === "object" && config["fields"] !== null
      ? (config["fields"] as Record<string, unknown>)
      : null;
  if (!rawFields) return {};

  return Object.fromEntries(
    Object.entries(rawFields).flatMap(([key, value]) =>
      typeof value === "string" ? [[key, value]] : [],
    ),
  );
};
