// The languages a paste can be highlighted as (components/paste_highlighted_text.tsx), as people write them.
const languageNames: Record<string, string> = {
  auto: "Automatic",
  php: "PHP",
  text: "Plain text",
  python: "Python",
  javascript: "JavaScript",
  typescript: "TypeScript",
  json: "JSON",
  bash: "Bash",
  html: "HTML",
  css: "CSS",
  markdown: "Markdown",
  sql: "SQL",
  go: "Go",
  rust: "Rust",
  yaml: "YAML",
}

export function describeLanguage(language: string): string {
  return languageNames[language] ?? language
}
