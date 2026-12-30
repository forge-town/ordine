import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { HeadConfig, UserConfig } from "vitepress";
import { topics } from "./topics.mts";

const origin = "https://docs.ordine.ai";
const titles: Record<string, [string, string]> = {
  index: ["Ordine Documentation", "成序中文文档 | Ordine"],
  "skills/index": ["Agent Skill Library", "智能体技能库"],
  "guide/skills": ["Skills as Operation Executors", "技能与操作执行"],
};
const languages = ["en-US", "zh-CN"];
function route(file: string) {
  return file.replace(/(^|\/)index\.md$/, "$1").replace(/\.md$/, ".html");
}
const publicRoutes = new Set(
  Object.keys(topics).flatMap((key) => [route(key + ".md"), route("zh/" + key + ".md")]),
);

export const seo: UserConfig = {
  srcExclude: ["CHANGELOG.md"],
  sitemap: {
    hostname: origin,
    transformItems: (items) => items.filter((item) => publicRoutes.has(item.url)),
  },
  transformPageData(page, { siteConfig }) {
    const file = page.relativePath;
    const locale = file.startsWith("zh/") ? 1 : 0;
    const key = file.replace(/^zh\//, "").replace(/\.md$/, "");
    const head: HeadConfig[] = [...(page.frontmatter.head ?? [])];
    const frontmatter = { ...page.frontmatter, head };
    if (!Object.hasOwn(topics, key)) {
      head.push(["meta", { name: "robots", content: "noindex" }]);
      return { frontmatter };
    }
    const lang = languages[locale];
    const url = origin + "/" + route(file);
    const name = titles[key]?.[locale] ?? page.title;
    const title = key === "index" ? name : name + (locale ? " | 成序中文文档" : " | Ordine Docs");
    const description = topics[key][locale];
    const image = origin + "/ordine.png";
    const type =
      key === "index" ? "WebSite" : key === "skills/index" ? "CollectionPage" : "TechArticle";
    head.push(["link", { rel: "canonical", href: url }]);
    for (const [index, prefix] of ["", "zh/"].entries()) {
      const alternate = prefix + key + ".md";
      if (!siteConfig.pages.includes(alternate)) continue;
      const href = origin + "/" + route(alternate);
      head.push(["link", { rel: "alternate", hreflang: languages[index], href }]);
      if (index === 0) head.push(["link", { rel: "alternate", hreflang: "x-default", href }]);
    }
    const og = {
      title,
      description,
      url,
      image,
      site_name: "Ordine",
      locale: lang.replace("-", "_"),
      type: type === "TechArticle" ? "article" : "website",
    };
    for (const [property, content] of Object.entries(og)) {
      head.push(["meta", { property: "og:" + property, content }]);
    }
    const schema = {
      "@context": "https://schema.org",
      "@type": type,
      name: title,
      url,
      description,
      inLanguage: lang,
      image,
      ...(type !== "WebSite" && {
        isPartOf: {
          "@type": "WebSite",
          name: titles.index[locale],
          url: origin + (locale ? "/zh/" : "/"),
        },
      }),
    };
    head.push(
      ["meta", { name: "twitter:card", content: "summary" }],
      ["meta", { name: "twitter:image", content: image }],
      ["script", { type: "application/ld+json" }, JSON.stringify(schema).replace(/</g, "\\u003c")],
    );
    return { title, titleTemplate: false, description, frontmatter };
  },
  async buildEnd({ outDir, pages }) {
    const lines = [
      "# Ordine",
      "",
      "> Public guides, agent skills and API documentation for Ordine.",
    ];
    for (const [locale, prefix] of ["", "zh/"].entries()) {
      lines.push("", locale ? "## 中文文档" : "## English documentation", "");
      for (const [key, descriptions] of Object.entries(topics)) {
        const file = prefix + key + ".md";
        if (!pages.includes(file)) continue;
        const label = titles[key]?.[locale] ?? key.split("/").pop();
        lines.push(
          "- [" + label + "](" + origin + "/" + route(file) + "): " + descriptions[locale],
        );
      }
    }
    await writeFile(join(outDir, "llms.txt"), lines.join("\n") + "\n");
    await writeFile(
      join(outDir, "robots.txt"),
      "User-agent: *\nAllow: /\nSitemap: " + origin + "/sitemap.xml\n",
    );
  },
};
