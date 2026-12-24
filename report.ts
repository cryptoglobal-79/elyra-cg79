/*
 * REPORT · what the client receives.
 * This module turns a Findings object into a readable Markdown report.
 * The format is:
 *   1. A short verdict (title) as a heading.
 *   2. Key numeric results (points) listed as bullet items.
 *   3. Evidence links or explanations (evidence) listed as a separate bullet list.
 *   4. Optional raw data block for debugging (if provided).
 *   5. Optional evidence for each point to make the report more precise.
 */
export type Findings = {
  title: string; // short verdict, e.g. "Wallet gained $12,345 in the last 30 days"
  points: string[]; // key numbers or statements, e.g. "30‑day PnL: $12,345 (+8.5%)"
  evidence: string[]; // URLs or explanations supporting the points
  evidencePerPoint?: string[]; // one evidence string per point, if available
  data?: unknown; // optional raw data for debugging, not shown to end‑users unless needed
};

/**
 * Render a Findings object as Markdown.
 * The output is a string that can be sent directly to the client.
 */
export function render(f: Findings): string {
  const lines: string[] = [];
  // Verdict as level‑2 heading
  lines.push(`## ${f.title}`);
  lines.push("\n");

  // Numeric results
  if (f.points.length) {
    lines.push("**Key results:**");
    lines.push("\n");
    for (let i = 0; i < f.points.length; i++) {
      const point = f.points[i];
      const evidence = f.evidencePerPoint && f.evidencePerPoint[i] ? ` (${f.evidencePerPoint[i]})` : "";
      lines.push(`- ${point}${evidence}`);
    }
    lines.push("\n");
  }

  // Evidence section (overall evidence)
  if (f.evidence.length) {
    lines.push("**Evidence:**");
    lines.push("\n");
    for (const e of f.evidence) {
      lines.push(`- ${e}`);
    }
    lines.push("\n");
  }

  // Optional raw data for debugging (hidden in a collapsible block)
  if (f.data !== undefined) {
    lines.push("<details><summary>Raw data (debug)</summary>");
    lines.push("\n");
    lines.push("```json");
    lines.push(JSON.stringify(f.data, null, 2));
    lines.push("```");
    lines.push("</details>");
  }
  return lines.join("\n");
}
