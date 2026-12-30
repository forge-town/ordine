import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@repo/ui/lib/utils";

const MARKDOWN_PLUGINS = [remarkGfm];

const MARKDOWN_COMPONENTS: Components = {
  a: ({ href, children, ...props }) => (
    <a
      className="text-primary underline underline-offset-2 transition-opacity hover:opacity-80"
      href={href}
      rel="noopener noreferrer"
      target="_blank"
      {...props}
    >
      {children}
    </a>
  ),
  table: ({ children, ...props }) => (
    <div className="my-2.5 w-full overflow-x-auto rounded-lg border border-border/70">
      <table className="w-full border-collapse text-left text-[11.5px]" {...props}>
        {children}
      </table>
    </div>
  ),
  thead: ({ children, ...props }) => (
    <thead className="bg-surface-2/60 text-[11px] font-semibold text-foreground" {...props}>
      {children}
    </thead>
  ),
  th: ({ children, ...props }) => (
    <th className="border-b border-border/70 px-2.5 py-1.5 font-semibold" {...props}>
      {children}
    </th>
  ),
  td: ({ children, ...props }) => (
    <td className="border-t border-border/50 px-2.5 py-1.5 align-top" {...props}>
      {children}
    </td>
  ),
};

export interface MarkdownContentProps {
  className?: string;
  content: string;
}

export const MarkdownContent = ({ className, content }: MarkdownContentProps) => (
  <div
    className={cn(
      "min-w-0 break-words text-[12.5px] leading-relaxed text-foreground",
      "[&_h1]:mt-4 [&_h1]:mb-2 [&_h1]:text-[15px] [&_h1]:font-semibold [&_h1]:tracking-[-0.015em] [&_h1]:first:mt-0",
      "[&_h2]:mt-3.5 [&_h2]:mb-1.5 [&_h2]:text-[13.5px] [&_h2]:font-semibold [&_h2]:tracking-[-0.01em] [&_h2]:first:mt-0",
      "[&_h3]:mt-3 [&_h3]:mb-1 [&_h3]:text-[12.5px] [&_h3]:font-semibold [&_h3]:first:mt-0",
      "[&_h4]:mt-2.5 [&_h4]:mb-1 [&_h4]:text-[12px] [&_h4]:font-semibold [&_h4]:first:mt-0",
      "[&_p]:my-1.5 [&_p]:first:mt-0 [&_p]:last:mb-0",
      "[&_strong]:font-semibold [&_strong]:text-foreground",
      "[&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5",
      "[&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5",
      "[&_li]:leading-relaxed [&_li>p]:my-0.5",
      "[&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-border-strong [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground",
      "[&_hr]:my-3 [&_hr]:border-border/70",
      "[&_code]:rounded [&_code]:bg-surface-2 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[11px] [&_code]:text-foreground",
      "[&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:border [&_pre]:border-border/70 [&_pre]:bg-surface-2/70 [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-[11.5px] [&_pre]:leading-relaxed",
      "[&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-inherit",
      className,
    )}
    data-slot="markdown-content"
  >
    <Markdown components={MARKDOWN_COMPONENTS} remarkPlugins={MARKDOWN_PLUGINS}>
      {content}
    </Markdown>
  </div>
);
