import * as React from "react";

// Small renderer for model output. Builds React nodes only, so no raw HTML gets through.
function inline(text: string): React.ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|https?:\/\/[^\s)\]]+)/g);
  return parts.map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={i} className="rounded bg-slate-100 px-1 py-0.5 text-[0.9em]">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{inline(part.slice(2, -2))}</strong>;
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    const url = link?.[2] ?? (/^https?:\/\//.test(part) ? part : null);
    if (url) {
      return (
        <a key={i} href={url} target="_blank" rel="noreferrer" className="break-all text-indigo-700 underline">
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
        <pre key={key} className="overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs leading-relaxed text-slate-100">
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
                  <th key={n} className="border-b border-slate-300 px-2 py-1.5 text-left font-semibold">
                    {inline(c)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, n) => (
                <tr key={n}>
                  {r.map((c, m) => (
                    <td key={m} className="border-b border-slate-100 px-2 py-1.5 align-top">
                      {inline(c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    } else if (/^#{1,6}\s/.test(line)) {
      blocks.push(
        <p key={key} className="pt-1 font-semibold text-slate-900">
          {inline(line.replace(/^#+\s/, ""))}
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
      blocks.push(<hr key={key} className="border-slate-200" />);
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
