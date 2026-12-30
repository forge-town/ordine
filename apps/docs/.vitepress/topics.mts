// Only reviewed public topics are included in the discovery files.
// Skill pages share command names across languages, so localize the summaries explicitly.
export const topics: Record<string, [string, string]> = {
  index: [
    "Get started with Ordine, compose operations into pipelines and follow AI agent runs with the guides, skill library and API reference.",
    "从安装成序（Ordine）开始，学习如何把操作编排成流水线、跟踪智能体任务，并查阅技能库与接口文档。",
  ],
  "guide/what-is-ordine": [
    "See how Ordine combines AI agents, scripts and plugins into reusable workflows, starting with automated code quality checks.",
    "了解成序如何把智能体、脚本和插件组织成可复用的工作流，以及如何将其用于代码质量检查。",
  ],
  "guide/quick-start": [
    "Set up Ordine locally, start its services and open the workflow editor for the first time.",
    "按步骤安装依赖、启动本地服务并打开成序的工作流编辑器。",
  ],
  "guide/core-concepts": [
    "Learn how objects, operations, pipelines, skills, rules and jobs fit together in Ordine.",
    "了解对象、操作、流水线、技能、规则和任务在成序中的关系。",
  ],
  "guide/objects": [
    "Review the types of objects that supply inputs to Ordine pipelines and how operations use them.",
    "查看流水线支持的输入对象类型，了解操作如何接收和处理对象。",
  ],
  "guide/operations": [
    "Define a single task by choosing an operation executor and configuring its inputs and outputs.",
    "了解操作的执行器类型、输入和输出，确定单个任务的执行方式。",
  ],
  "guide/pipelines": [
    "Model a multi-step workflow with pipeline nodes and edges, then follow data through the graph.",
    "了解流水线节点和连线的含义，跟踪数据在多步骤工作流中的传递。",
  ],
  "guide/skills": [
    "Understand the fields of an Ordine skill and how an operation references an agent capability.",
    "查阅技能的字段定义，了解操作如何引用智能体能力来执行任务。",
  ],
  "guide/rules": [
    "Learn how Ordine rules define when events should trigger pipeline enforcement.",
    "了解成序怎样使用规则，在指定事件发生时自动触发流水线。",
  ],
  "guide/jobs": [
    "Track pipeline runs with jobs, inspect their current state and read structured results.",
    "通过任务跟踪流水线的执行进度，查看状态和结构化结果。",
  ],
  "api/rest": [
    "Find the default Ordine REST endpoint, resource paths and HTTP methods for the server API.",
    "查阅成序 REST API 的默认地址、资源路径和 HTTP 请求方法。",
  ],
  "api/trpc": [
    "Look up Ordine tRPC procedures and how the typed API is served alongside REST.",
    "查看成序提供的 tRPC 过程及其与 REST 接口共用服务的方式。",
  ],
  "skills/index": [
    "Browse ready-to-copy agent instructions for creating operations, running pipelines and inspecting jobs in Ordine.",
    "浏览可直接交给智能体的技能指令，按任务选择创建操作、运行流水线或排查错误的用法。",
  ],
  "skills/ordine-quickstart": [
    "Give an agent the Ordine quick-start instructions covering the core entities, CLI and API.",
    "将成序的入门指令提供给智能体，帮助它理解实体关系、命令行和接口用法。",
  ],
  "skills/ordine-list-entities": [
    "Use this skill to discover existing operations, pipelines and best practices before creating new ones.",
    "让智能体列出现有的操作、流水线和最佳实践，便于复用已有配置。",
  ],
  "skills/ordine-list-pipelines": [
    "Ask an agent to list available Ordine pipelines and inspect their summaries.",
    "让智能体列出可用的流水线并查看每条流水线的概要。",
  ],
  "skills/ordine-create-operation": [
    "Give an agent instructions to create an operation, select its executor and set the inputs and outputs.",
    "让智能体创建操作，选择执行器并配置输入和输出。",
  ],
  "skills/ordine-create-pipeline": [
    "Use this skill to assemble an Ordine pipeline by defining nodes and connecting them with edges.",
    "让智能体定义节点和连线，组装一条可执行的成序流水线。",
  ],
  "skills/ordine-create-skill": [
    "Register an agent skill in Ordine so that an operation can use it as an executor.",
    "让智能体在成序中注册技能，供操作选作执行器。",
  ],
  "skills/ordine-create-bestpractice": [
    "Ask an agent to create a best practice with its conditions, guidance and checks.",
    "让智能体创建最佳实践，说明适用条件、规范内容和检查要求。",
  ],
  "skills/ordine-create-recipe": [
    "Create a recipe that connects an Ordine operation to the best practices it should follow.",
    "让智能体创建配方，将操作和需要遵守的最佳实践关联起来。",
  ],
  "skills/ordine-create-rule": [
    "Have an agent configure a custom check with a script, severity and applicable object types.",
    "让智能体创建自定义检查规则，配置检查脚本、严重级别和适用对象类型。",
  ],
  "skills/ordine-create-project": [
    "Use the project creation skill to link a GitHub repository for pipeline-based quality checks.",
    "使用项目创建技能关联 GitHub 仓库，供代码质量检查流水线使用。",
  ],
  "skills/ordine-run-pipeline": [
    "Ask an agent to run a pipeline, monitor the resulting job and investigate failures.",
    "让智能体执行流水线、监控任务状态并排查运行失败的原因。",
  ],
  "skills/ordine-manage-job": [
    "List and filter Ordine jobs, then examine run status, logs and results with an agent.",
    "让智能体筛选运行记录并查看任务状态、日志和结果。",
  ],
  "skills/ordine-browse-traces": [
    "Read job traces with an agent to identify the step that failed or produced an unexpected result.",
    "让智能体读取任务的追踪日志，定位发生错误或产生异常结果的步骤。",
  ],
  "skills/ordine-browse-filesystem": [
    "Use this agent skill to list a project directory or inspect a recursive file tree.",
    "让智能体列出项目目录内容或获取递归文件树。",
  ],
  "skills/ordine-manage-checklist": [
    "Use an agent to add, update and remove checklist items attached to a best practice.",
    "让智能体为最佳实践添加、更新或删除检查清单条目。",
  ],
  "skills/ordine-manage-codesnippet": [
    "Add, edit or remove code examples associated with a best practice using agent instructions.",
    "让智能体维护最佳实践对应的代码示例，包括添加、修改和移除片段。",
  ],
  "skills/ordine-export-import": [
    "Export or import best-practice data with its related checklists and code examples.",
    "让智能体导出或导入最佳实践及其关联的检查清单和代码示例。",
  ],
};
