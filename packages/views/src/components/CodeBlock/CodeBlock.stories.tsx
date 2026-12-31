import type { Meta, StoryObj } from "@storybook/react";
import { CodeBlock } from "./CodeBlock";

const meta: Meta<typeof CodeBlock> = {
  title: "Components/CodeBlock",
  component: CodeBlock,
};

export default meta;
type Story = StoryObj<typeof CodeBlock>;

export const JavaScript: Story = {
  args: {
    language: "javascript",
    title: "executor.mjs",
    code: [
      'import { readFileSync } from "node:fs";',
      "",
      "const payload = JSON.parse(readFileSync(0, 'utf8'));",
      "const items = payload.inputs?.items ?? [];",
      "console.log(JSON.stringify({ count: items.length }));",
    ].join("\n"),
  },
};
