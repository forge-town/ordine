import type { Preview } from "@storybook/react-vite";
import { StoryWorkspace } from "./StoryWorkspace";
import "@xyflow/react/dist/style.css";
import "../src/lib/i18n";
import "../src/styles.css";

const preview: Preview = {
  parameters: {
    layout: "fullscreen",
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    a11y: {
      // 'todo' - show a11y violations in the test UI only
      // 'error' - fail CI on a11y violations
      // 'off' - skip a11y checks entirely
      test: "todo",
    },
  },
  decorators: [
    (Story, context) => (
      <StoryWorkspace key={context.id} workspace={context.title === "Pages/ExecutionWorkspacePage"}>
        <Story />
      </StoryWorkspace>
    ),
  ],
};
export default preview;
