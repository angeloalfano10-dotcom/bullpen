import * as React from "react";

// Small renderer for model output. Builds React nodes only, so no raw HTML gets through.
// Uses Bullpen CSS tokens exclusively so both dark and light themes stay readable.
function inline(text: string): React.ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|https?:\/\/[^\s)\]]+)/g);
  return parts.map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={i} className="rounded border border-line bg-night/70 px-1.5 py-0.5 text-[0.88em] text-ink">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{inline(part.slice(2, -2))}</strong>;
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) return <em key={i}>{inline(part.slice(1, -1))}</em>;
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    const url = link?.[2] ?? (/^https?:\/\//.test(part) ? part : null);
    if (url) {
      return (
        <a key={i} href={url} target="_blank" rel="noreferrer" className="break-all text-ink underline underline-offset-4">
          {link?.[1] ?? part}
        </a>
      );
    }
    return part;
  });
}

const cells = (row: string) => row.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

export function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const key = i;

    if (line.startsWith("```")) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) code.push(lines[i++]);
      i++;
      blocks.push(
        <pre key={key} className="overflow-x-auto rounded-lg border border-line bg-night/70 p-3 text-xs leading-relaxed text-ink">
          {code.join("\n")}
        </pre>
      );
    } else if (/^\s*\|/.test(line) && /^\s*\|[\s:|-]+$/.test(lines[i + 1] ?? "")) {
      const head = cells(line.trim());
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(cells(lines[i++].trim()));
      blocks.push(
        <div key={key} className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr>
                {head.map((c, n) => (
                  <th key={n} className="border-b border-strong px-2 py-1.5 text-left font-semibold text-ink">
                    {inline(c)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, n) => (
                <tr key={n}>
                  {r.map((c, m) => (
                    <td key={m} className="border-b border-line px-2 py-1.5 align-top">
                      {inline(c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    } else if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i++].replace(/^\s*>\s?/, ""));
      }
      blocks.push(
        <blockquote key={key} className="border-l-2 border-strong bg-surface/60 py-1.5 pl-3 pr-2 text-label">
          {quoteLines.map((q, n) => (
            <p key={n}>{inline(q)}</p>
          ))}
        </blockquote>
      );
    } else if (/^(#{1,6})\s/.test(line)) {
      const level = line.match(/^(#{1,6})\s/)?.[1].length ?? 3;
      const content = line.replace(/^#+\s/, "");
      const cls =
        level <= 2
          ? "pt-2 font-display text-lg font-normal text-ink"
          : level === 3
            ? "pt-1.5 text-base font-semibold text-ink"
            : "pt-1 text-sm font-semibold text-ink";
      blocks.push(
        <p key={key} className={cls}>
          {inline(content)}
        </p>
      );
      i++;
    } else if (/^\s*([-*]|\d+\.)\s/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const start = ordered ? parseInt(line, 10) : undefined;
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s/.test(lines[i])) {
        items.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s/, ""));
      }
      const Tag = ordered ? "ol" : "ul";
      blocks.push(
        <Tag key={key} start={start} className={`space-y-1 pl-5 ${ordered ? "list-decimal" : "list-disc"}`}>
          {items.map((item, n) => (
            <li key={n}>{inline(item)}</li>
          ))}
        </Tag>
      );
    } else if (/^\s*(---|\*\*\*)\s*$/.test(line)) {
      blocks.push(<hr key={key} className="border-line" />);
      i++;
    } else if (!line.trim()) {
      i++;
    } else {
      blocks.push(<p key={key}>{inline(line)}</p>);
      i++;
    }
  }

  return <div className="space-y-2 break-words">{blocks}</div>;
}
