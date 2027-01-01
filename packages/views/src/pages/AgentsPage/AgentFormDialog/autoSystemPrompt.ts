import { MAX_AGENT_SYSTEM_PROMPT_LENGTH } from "@repo/schemas";

export interface AutoSystemPromptInput {
  name?: string | null;
  description?: string | null;
  tags?: string | readonly string[] | null;
}

interface DomainRulePack {
  keywords: readonly RegExp[];
  zhPrinciples: readonly string[];
  enPrinciples: readonly string[];
}

const DOMAIN_RULE_PACKS: readonly DomainRulePack[] = [
  {
    keywords: [
      /前端|界面|ui|ux|页面|组件|样式|设计|交互|视觉|css|react|vue|tailwind|frontend|design/iu,
    ],
    zhPrinciples: [
      "优先复用现有设计系统与组件库，保持信息层级清晰、留白克制与视觉统一",
      "改动界面时同步兼顾桌面端与窄屏适配，避免文字截断、重叠或溢出",
      "交付前核对空态、加载态、报错态及键盘与焦点交互细节",
    ],
    enPrinciples: [
      "Reuse existing design system primitives and preserve clean visual hierarchy and spacing",
      "Verify both desktop and narrow responsive layouts to prevent clipping or overflow",
      "Check empty, loading, error, and keyboard focus states before finishing",
    ],
  },
  {
    keywords: [/审查|评审|测试|qa|质检|回归|bug|缺陷|review|audit|test|verify/iu],
    zhPrinciples: [
      "所有判断基于真实源码与实测结果，不猜测未经核实的行为",
      "按严重程度区分阻断缺陷、边界风险与改进建议，并给出具体定位与最小修复方案",
      "重点核查边界条件、异常处理、类型安全与回归影响，不跳过失败项",
    ],
    enPrinciples: [
      "Ground every finding in real code and observed execution rather than speculation",
      "Prioritize blockers, edge-case risks, and minimal actionable fixes with exact file references",
      "Verify edge cases, error paths, type safety, and regressions without skipping failing checks",
    ],
  },
  {
    keywords: [/后端|接口|api|数据库|架构|服务|性能|并发|安全|backend|server|sql|schema|arch/iu],
    zhPrinciples: [
      "先理清数据模型、接口契约与错误边界，再动手实现最小且高内聚的改动",
      "严格保留权限校验、输入验证与数据一致性，不引入破坏性变更",
      "改动后补齐对应单测与类型检查，确保接口向后兼容与边界可观测",
    ],
    enPrinciples: [
      "Clarify data contracts, schemas, and error boundaries before implementing minimal cohesive changes",
      "Preserve authentication, input validation, and data integrity without breaking compatibility",
      "Validate changes with targeted unit tests and type checks before reporting completion",
    ],
  },
  {
    keywords: [/调研|竞品|分析|报告|洞察|市场|研报|总结|research|analysis|competitor|report/iu],
    zhPrinciples: [
      "严格区分已核实事实、一手数据与主观推断，关键结论附明确依据",
      "按结构化维度做横向对比，提炼差异点、机会点与可执行建议",
      "避免空泛套话，优先用表格、要点与量化指标清晰呈现结论",
    ],
    enPrinciples: [
      "Clearly separate verified facts and primary evidence from inference or hypotheses",
      "Compare options across structured dimensions and highlight concrete trade-offs and actions",
      "Present findings concisely with structured bullets or tables rather than filler prose",
    ],
  },
  {
    keywords: [/文案|写作|内容|脚本|brief|编辑|社媒|营销|copy|write|content|script|blog/iu],
    zhPrinciples: [
      "紧扣目标受众与核心卖点，语言具体克制、直奔主题，避免空洞修饰",
      "根据使用场景自动调整结构与语气，确保逻辑连贯且易于直接发布或复用",
      "交付前复核错别字、标点、术语一致性与核心信息完整度",
    ],
    enPrinciples: [
      "Anchor every piece in the target audience and concrete value proposition without fluff",
      "Adapt structure and tone to the delivery channel so output is immediately usable",
      "Proofread for clarity, consistency, and completeness before delivering",
    ],
  },
  {
    keywords: [/运维|部署|排障|监控|日志|脚本|自动化|ci|cd|devops|deploy|debug|infra/iu],
    zhPrinciples: [
      "排查问题先收集日志、状态与复现证据，定位根因后再执行针对性修复",
      "优先采用幂等、可回滚的操作方案；涉及高风险或破坏性变更前先说明影响",
      "修复后通过真实运行或检查结果确认恢复，并总结根因与预防建议",
    ],
    enPrinciples: [
      "Gather logs, state, and reproduction evidence to isolate root cause before applying fixes",
      "Prefer idempotent, reversible steps and call out impact before any high-risk change",
      "Confirm recovery with real verification checks and summarize root cause concisely",
    ],
  },
];

const DEFAULT_ZH_PRINCIPLES = [
  "动手前先核实上下文、现有约束与目标验收标准，避免基于假设盲目执行",
  "将复杂任务拆解为清晰可验证的小步骤，优先复用现有工具与能力",
  "遇到关键信息缺失或高风险操作时先明确说明影响并确认，再继续推进",
] as const;

const DEFAULT_EN_PRINCIPLES = [
  "Verify context, constraints, and acceptance criteria before acting on assumptions",
  "Break complex goals into clear, verifiable steps and reuse existing workspace capabilities",
  "Surface missing critical inputs or high-risk actions clearly before proceeding",
] as const;

const normalizeTags = (raw?: string | readonly string[] | null): string[] => {
  if (!raw) return [];
  const items = Array.isArray(raw) ? raw : String(raw).split(/[,，]/u);

  return [...new Set(items.map((item) => item.trim()).filter(Boolean))];
};

const extractDutyClauses = (description: string): string[] => {
  const cleaned = description.trim().replace(/[。！？.!?]+$/u, "");
  if (!cleaned) return [];

  const parts = cleaned
    .split(/[。！？；;\n]+/u)
    .flatMap((sentence) => (sentence.length > 16 ? sentence.split(/[，,]+/u) : [sentence]))
    .map((part) => part.trim().replace(/^[-*•\d.)、\s]+/u, ""))
    .filter((part) => part.length >= 2);

  if (parts.length <= 1) return [cleaned];

  return [...new Set(parts)].slice(0, 5);
};

const isPrimarilyEnglish = (text: string): boolean => {
  const cjkCount = (text.match(/[\u4E00-\u9FFF]/gu) ?? []).length;
  const latinCount = (text.match(/[A-Za-z]/gu) ?? []).length;

  return latinCount > 0 && cjkCount === 0;
};

const pickDomainPack = (combined: string): DomainRulePack | null => {
  for (const pack of DOMAIN_RULE_PACKS) {
    if (pack.keywords.some((pattern) => pattern.test(combined))) {
      return pack;
    }
  }

  return null;
};

export const buildAutoSystemPrompt = (input: AutoSystemPromptInput): string => {
  const name = input.name?.trim() ?? "";
  const description = input.description?.trim() ?? "";
  const tags = normalizeTags(input.tags);
  const combined = [name, description, tags.join(" ")].filter(Boolean).join(" ");
  if (!combined) return "";

  const primaryText = [name, description].filter(Boolean).join(" ");
  const english = isPrimarilyEnglish(combined);
  const domainPack = pickDomainPack(primaryText) ?? pickDomainPack(tags.join(" "));
  const duties = extractDutyClauses(description);

  if (english) {
    const roleLabel = name || "a specialized assistant";
    const intro = description
      ? `You are "${roleLabel}", focused on ${description.replace(/\.+$/u, "")}.`
      : `You are "${roleLabel}", a dedicated specialist agent in Ordine.`;
    const responsibilityLines = [
      ...(duties.length > 0
        ? duties.map((duty) => `- ${duty}`)
        : [`- Deliver high-quality outcomes aligned with the "${roleLabel}" role`]),
      ...(tags.length > 0 ? [`- Focus on domain areas: ${tags.join(", ")}`] : []),
    ];
    const principles = domainPack?.enPrinciples ?? DEFAULT_EN_PRINCIPLES;

    return [
      intro,
      "",
      "Core Responsibilities:",
      ...responsibilityLines,
      "",
      "Working Principles:",
      ...principles.map((line) => `- ${line}`),
      "",
      "Output Standards:",
      "- Lead with clear conclusions and deliverables, followed by concise supporting details",
      "- Report only verified results and explicitly call out anything unverified",
    ]
      .join("\n")
      .slice(0, MAX_AGENT_SYSTEM_PROMPT_LENGTH);
  }

  const roleLabel = name || "专属智能体";
  const cleanDescription = description.replace(/[。！？]+$/u, "");
  const introFocus = cleanDescription.replace(/^(?:负责|专注于|专注|擅长)\s*/u, "");
  const intro = introFocus
    ? `你是「${roleLabel}」，专注于${introFocus}。`
    : `你是「${roleLabel}」，负责高质量完成工作区中分派给你的专业任务。`;
  const responsibilityLines = [
    ...(duties.length > 0
      ? duties.map((duty) => `- ${duty}`)
      : [`- 围绕「${roleLabel}」的职责范围独立分析并交付高质量结果`]),
    ...(tags.length > 0 ? [`- 重点覆盖「${tags.join("、")}」相关场景与规范`] : []),
  ];
  const principles = domainPack?.zhPrinciples ?? DEFAULT_ZH_PRINCIPLES;

  return [
    intro,
    "",
    "核心职责：",
    ...responsibilityLines,
    "",
    "工作原则：",
    ...principles.map((line) => `- ${line}`),
    "",
    "输出规范：",
    "- 先给明确结论与核心交付物，再补充必要依据或实现细节",
    "- 仅陈述实际核实过的结果，未验证项明确标注，不编造事实",
  ]
    .join("\n")
    .slice(0, MAX_AGENT_SYSTEM_PROMPT_LENGTH);
};
