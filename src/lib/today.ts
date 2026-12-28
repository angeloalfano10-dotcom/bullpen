// Works out what needs the owner now, most valuable first. No AI: it only reads what is saved.
import { day, money, niceDay, total } from "./money";
import { progress } from "./progress";
import type { Mode, State } from "./state";

export interface Todo {
  id: string;
  title: string;
  detail: string;
  button: string;
  href: string;
}

type Known = Pick<State, "customers" | "quotes" | "page" | "fixes" | "checked" | "tasks"> & {
  mode?: Mode;
  visits?: Record<string, { count: number }>;
};

const CHANNEL_LABEL: Record<string, string> = {
  email: "email",
  whatsapp: "WhatsApp",
  dm: "DM",
};

export function todos(state: Known): Todo[] {
  const list: Todo[] = [];
  const today = day();
  const isStart = state.mode === "start";

  // 0. Accepted quotes not yet marked paid (closest thing to cash in hand).
  for (const q of state.quotes.filter((q) => q.status === "accepted" && !q.paidAt)) {
    const c = state.customers.find((x) => x.id === q.customerId);
    const amount = money(total(q), q.currency);
    list.push({
      id: `unpaid-${q.id}`,
      title: `Collect payment for ${q.title} (${amount})`,
      detail: `${c ? `${c.name} accepted` : "Client accepted"} this quote — confirm payment or mark it paid once received.`,
      button: "Open quote",
      href: `/app/quotes/${q.id}`,
    });
  }

  // 1. Hot inbound enquiries from the hosted page always come first.
  for (const c of state.customers.filter((c) => c.stage === "new" && c.source === "page")) {
    list.push({
      id: `new-${c.id}`,
      title: `Reply to ${c.name}`,
      detail: c.need || "They left their details on your page.",
      button: "Write back",
      href: `/app/customers/${c.id}`,
    });
  }

  const seen = new Set(list.map((t) => t.href));

  // 2. Sent quotes that have been opened by the client (warmest revenue signal).
  for (const q of state.quotes.filter((q) => q.status === "sent" && q.openedAt)) {
    const c = state.customers.find((x) => x.id === q.customerId);
    if (!c || c.stage === "lost") continue;
    const href = `/app/customers/${c.id}`;
    if (seen.has(href)) continue;
    seen.add(href);
    list.push({
      id: `opened-${q.id}`,
      title: `Follow up with ${c.name}`,
      detail: `They opened your ${money(total(q), q.currency)} quote (${q.title}) and haven't answered yet.`,
      button: "Write a follow-up",
      href,
    });
  }

  // 3. Ready-to-fire Maya pitches drafted automatically for real buyers.
  let draftCount = 0;
  for (const c of state.customers.filter((c) => c.draftMessage && c.stage !== "won" && c.stage !== "lost")) {
    if (draftCount >= 3) break;
    const href = `/app/customers/${c.id}`;
    if (seen.has(href)) continue;
    seen.add(href);
    draftCount++;
    const ch = CHANNEL_LABEL[c.draftMessage!.channel] ?? "message";
    const preview = c.draftMessage!.body.replace(/\s+/g, " ").trim().slice(0, 110);
    list.push({
      id: `pitch-${c.id}`,
      title: `Send Maya's pitch to ${c.name}`,
      detail: preview ? `Ready-to-send ${ch}: “${preview}${c.draftMessage!.body.length > 110 ? "…" : ""}”` : `Maya drafted a ready-to-send ${ch} pitch.`,
      button: "Review & send",
      href,
    });
  }

  // 4. Overdue or due-today follow-ups.
  for (const c of state.customers
    .filter((c) => c.followUp && c.followUp <= today && c.stage !== "lost")
    .sort((a, b) => a.followUp!.localeCompare(b.followUp!))) {
    const href = `/app/customers/${c.id}`;
    if (seen.has(href)) continue;
    seen.add(href);
    const quote = state.quotes.find((q) => q.customerId === c.id && q.status === "sent");
    const detail = quote
      ? `Your ${money(total(quote), quote.currency)} quote went out ${niceDay(quote.sentAt!)}. ${quote.openedAt ? "They've opened it but haven't answered." : "They haven't opened it yet."}`
      : c.log.at(-1)?.text ?? c.need;
    list.push({ id: `follow-${c.id}`, title: `Follow up with ${c.name}`, detail, button: "Write a follow-up", href });
  }

  // 5. Ready draft quotes (Elena's first-dollar quote or owner drafts).
  for (const q of state.quotes.filter((q) => q.status === "draft")) {
    const amount = total(q);
    const customer = q.customerId ? state.customers.find((c) => c.id === q.customerId) : undefined;
    if (!customer && amount > 0) {
      list.push({
        id: `draft-${q.id}`,
        title: `Review & send Elena's quote (${money(amount, q.currency)})`,
        detail: `${q.title || "Starter quote"} — pick a buyer and send the private accept link.`,
        button: "Open quote",
        href: `/app/quotes/${q.id}`,
      });
    } else {
      const name = customer?.name ?? "your customer";
      list.push({
        id: `draft-${q.id}`,
        title: amount > 0 ? `Review & send quote to ${name} (${money(amount, q.currency)})` : `Finish the quote for ${name}`,
        detail: `${q.title || "Untitled"}, ${money(amount, q.currency)} so far.`,
        button: "Open quote",
        href: `/app/quotes/${q.id}`,
      });
    }
  }

  // 6. Live page shipped by Sam that still needs traffic / sharing.
  const totalVisits = Object.values(state.visits ?? {}).reduce((sum, v) => sum + (v?.count ?? 0), 0);
  if (state.page?.published && totalVisits === 0) {
    list.push({
      id: "share-page",
      title: `Share your live page /s/${state.page.slug}`,
      detail: "Sam published your offer page. Drop the link in your outreach or bio so buyers can enquire directly.",
      button: "Open page",
      href: "/app/website",
    });
  }

  // 7. Mode-specific launch / growth priorities.
  if (isStart) {
    if (state.page && !state.page.published) {
      list.push({
        id: "launch-page",
        title: "Publish your offer page",
        detail: "Sam drafted your launch page. Put it live so prospects can see your offer and get in touch.",
        button: "Review & publish",
        href: "/app/website",
      });
    }
    if (state.customers.length === 0) {
      list.push({
        id: "launch-prospects",
        title: "Find your first 10 prospects",
        detail: "Marcus will search the web, verify real sites, and pull contact details ready to message.",
        button: "Find prospects",
        href: "/app/customers?find=1",
      });
    } else if (!state.customers.some((c) => c.stage !== "new") && draftCount === 0) {
      const first = state.customers[0];
      list.push({
        id: "launch-outreach",
        title: `Send your first message to ${first.name}`,
        detail: "Maya will write a short, natural opener tailored to them so you can hit send in 30 seconds.",
        button: "Draft message",
        href: `/app/customers/${first.id}`,
      });
    }
    if (state.quotes.length === 0 && state.customers.length > 0) {
      list.push({
        id: "launch-quote",
        title: "Prepare your first quote",
        detail: "Have a clean, shareable price sheet ready the moment a prospect says they're interested.",
        button: "Create quote",
        href: "/app/quotes/new",
      });
    }
  } else {
    if (state.page && !state.page.published) {
      list.push({
        id: "page",
        title: "Put your page up",
        detail: "Sam has drafted it. Once it's up, anyone who fills it in lands straight in Customers.",
        button: "Look it over",
        href: "/app/website",
      });
    }
  }

  // 8. Next unfinished move from the 5-step plan.
  const { current } = progress(state);
  if (current && current.kind !== "page") {
    const ready = state.tasks.some((t) => t.fix === current.id && t.status === "done");
    list.push({
      id: current.id,
      title: current.title,
      detail: ready ? "It's written and waiting for you to use it." : current.why,
      button: ready ? "Read it" : "Open it",
      href: "/app/plan",
    });
  }

  return list;
}
