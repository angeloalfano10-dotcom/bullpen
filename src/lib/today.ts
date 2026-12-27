// Works out what needs the owner now, most valuable first. No AI: it only reads what is saved.
import { day, money, niceDay, total } from "./money";
import { progress } from "./progress";
import type { State } from "./state";

export interface Todo {
  id: string;
  title: string;
  detail: string;
  button: string;
  href: string;
}

type Known = Pick<State, "customers" | "quotes" | "page" | "fixes" | "checked" | "tasks">;

export function todos(state: Known): Todo[] {
  const list: Todo[] = [];
  const today = day();
  for (const c of state.customers.filter((c) => c.stage === "new" && c.source === "page")) {
    list.push({ id: `new-${c.id}`, title: `Reply to ${c.name}`, detail: c.need || "They left their details on your page.", button: "Write back", href: `/app/customers/${c.id}` });
  }
  const seen = new Set(list.map((t) => t.href));
  for (const c of state.customers.filter((c) => c.followUp && c.followUp <= today && c.stage !== "lost").sort((a, b) => a.followUp!.localeCompare(b.followUp!))) {
    const href = `/app/customers/${c.id}`;
    if (seen.has(href)) continue;
    const quote = state.quotes.find((q) => q.customerId === c.id && q.status === "sent");
    const detail = quote ? `Your ${money(total(quote), quote.currency)} quote went out ${niceDay(quote.sentAt!)}. ${quote.openedAt ? "They've opened it but haven't answered." : "They haven't opened it yet."}` : c.log.at(-1)?.text ?? c.need;
    list.push({ id: `follow-${c.id}`, title: `Follow up with ${c.name}`, detail, button: "Write a follow-up", href });
  }
  for (const q of state.quotes.filter((q) => q.status === "draft")) {
    const name = state.customers.find((c) => c.id === q.customerId)?.name ?? "your customer";
    list.push({ id: `draft-${q.id}`, title: `Finish the quote for ${name}`, detail: `${q.title || "Untitled"}, ${money(total(q), q.currency)} so far.`, button: "Open the quote", href: `/app/quotes/${q.id}` });
  }
  if (state.page && !state.page.published) list.push({ id: "page", title: "Put your page up", detail: "Sam has drafted it. Once it's up, anyone who fills it in lands straight in Customers.", button: "Look it over", href: "/app/website" });
  const { current } = progress(state);
  if (current && current.kind !== "page") {
    const ready = state.tasks.some((t) => t.fix === current.id && t.status === "done");
    list.push({ id: current.id, title: current.title, detail: ready ? "It's written and waiting for you to use it." : current.why, button: ready ? "Read it" : "Open it", href: "/app/plan" });
  }
  return list;
}
