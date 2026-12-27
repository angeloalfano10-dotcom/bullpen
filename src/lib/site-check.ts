// The free website check: things that can be measured on the page itself, with no AI and no guessing.
import { fetchSite } from "./fetch-site";

export interface Finding {
  id: string;
  ok: boolean;
  /** What we saw, in plain words. */
  title: string;
  /** Why it matters to the owner. */
  why: string;
  weight: number;
}
export interface SiteCheck {
  url: string;
  host: string;
  score: number;
  /** The page builds itself in the browser, so some things could not be seen. */
  partial: boolean;
  findings: Finding[];
}

const decode = (s: string) =>
  s
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#0?39;|&rsquo;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&pound;/g, "£")
    .replace(/&euro;/g, "€")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
const strip = (s: string) =>
  decode(
    s
      .replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1\s*>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
const attr = (tag: string, name: string) =>
  decode(tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"))?.slice(2).find((v) => v !== undefined) ?? "").trim();

const short = (s: string) => (s.length <= 60 ? s : `${s.slice(0, 60).replace(/\s+\S*$/, "")}…`);

const ACTION =
  /\b(book|call|buy|order|shop now|add to (cart|basket)|quote|enquir|inquir|contact|get in touch|get started|reserve|sign up|join|subscribe|schedule|appointment|whatsapp|start|try|donate|hire|demo|free trial)\b/i;

const EMBEDS =
  /\b(calendly\.com|acuityscheduling\.com|squareup\.com|square\.site|fresha\.com|buy\.stripe\.com|checkout\.stripe\.com|stripe\.com\/payments|myshopify\.com|typeform\.com|tally\.so|cal\.com|tidycal\.com|booksy\.com|mindbodyonline|setmore\.com|gumroad\.com|lemonsqueezy\.com)\b/i;

const SOCIAL_LINKS = /(?:wa\.me|whatsapp\.com|instagram\.com|facebook\.com|linkedin\.com|x\.com|twitter\.com|tiktok\.com|youtube\.com|t\.me)/i;
const PLAIN_EMAIL = /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/i;
const PLAIN_PHONE = /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\d{2,4}[\s.-])\d{3,4}[\s.-]\d{3,4}/;

function jsonLdTypes(html: string): string[] {
  const types: string[] = [];
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const parsed = JSON.parse(m[1]);
      const items = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.["@graph"]) ? parsed["@graph"] : [parsed];
      for (const item of items) {
        const t = item?.["@type"];
        if (typeof t === "string") types.push(t);
        else if (Array.isArray(t)) types.push(...t.filter((x): x is string => typeof x === "string"));
      }
    } catch {}
  }
  return [...new Set(types)].slice(0, 4);
}

export async function checkSite(input: string): Promise<{ check: SiteCheck; text: string }> {
  const { url, html, ms } = await fetchSite(input);
  const tags = (name: string) => html.match(new RegExp(`<${name}\\b[^>]*>`, "gi")) ?? [];
  const metas = tags("meta");
  const meta = (key: string) => {
    const tag = metas.find((t) => (attr(t, "name") || attr(t, "property")).toLowerCase() === key);
    return tag ? attr(tag, "content") : "";
  };
  const title = strip(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  const description = meta("description");
  const text = strip(html.match(/<body[\s\S]*/i)?.[0] ?? html);
  const headings = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => strip(m[1])).filter(Boolean);
  const subheadings = [...html.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)].map((m) => strip(m[1])).filter(Boolean);
  const links = tags("a").map((t) => attr(t, "href")).filter(Boolean);
  const labels = [...html.matchAll(/<(a|button)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => strip(m[2])).filter((l) => l && l.length < 40);
  const action = labels.find((l) => ACTION.test(l));
  const images = tags("img");
  const described = images.filter((t) => attr(t, "alt")).length;
  const partial = text.length < 250 && /<script\b/i.test(html);
  const seconds = (ms / 1000).toFixed(1);

  const schemaTypes = jsonLdTypes(html);
  const hasSchema = schemaTypes.length > 0 || /application\/ld\+json/i.test(html);
  const hasTapLink = links.some((h) => /^(tel:|mailto:)|wa\.me|whatsapp\.com|t\.me/i.test(h));
  const hasPlainContact = PLAIN_EMAIL.test(text) || PLAIN_PHONE.test(text);
  const hasBookingEmbed = EMBEDS.test(html);
  const hasFormOrBooking =
    /<form\b/i.test(html) ||
    hasBookingEmbed ||
    links.some((h) => /book|checkout|cart|calendly|acuity|contact|quote|order|square|fresha|stripe|typeform/i.test(h));
  const socialLinks = [...new Set(links.filter((h) => SOCIAL_LINKS.test(h)))].slice(0, 8);
  const hasClearH1 = headings.length > 0 && headings[0].length >= 8;

  const findings: Finding[] = [];
  const add = (id: string, weight: number, ok: boolean, yes: string, no: string, why: string) => findings.push({ id, weight, ok, title: ok ? yes : no, why });

  add("secure", 8, url.protocol === "https:", "The connection is secure", "Browsers warn that this site is not secure", "A warning is the first thing some visitors see, and many leave.");
  add("phone", 10, /width\s*=\s*device-width/i.test(meta("viewport")), "Set up for phones", "Not set up for phones", "Visitors on a phone have to pinch and zoom to read it.");
  add("speed", 8, ms < 1500, `Answers in ${seconds} seconds`, `Takes ${seconds} seconds just to answer`, "People give up on slow pages before they see anything.");
  add("title", 7, title.length >= 15 && title.length <= 70, "Has a clear title for search results", !title ? "Has no title for search results" : title.length < 15 ? `Search title is only “${title}”` : "Search title is too long and gets cut off", "This is the line people read before deciding to click you.");
  add("description", 6, description.length >= 50, "Has a description for search results", description ? "Search description is too short" : "Has no description for search results", "Without one, a search engine picks random words from your page.");
  add("preview", 4, Boolean(meta("og:image") || meta("twitter:image")), "Shows a picture when shared", "Shows no picture when someone shares it", "Links with no picture are easy to scroll past.");
  add(
    "facts",
    5,
    hasSchema,
    schemaTypes.length ? `Tells search engines the business facts (${schemaTypes.slice(0, 2).join(", ")})` : "Tells search engines the business facts",
    "Doesn't tell search engines the business facts",
    "Things like hours and services can't be shown next to your name."
  );
  if (!partial) {
    add(
      "headline",
      8,
      hasClearH1,
      `Opens with “${short(headings[0] ?? "")}”`,
      headings.length ? `Main headline “${short(headings[0])}” is too vague` : "Has no main headline",
      "Visitors decide in moments whether they are in the right place."
    );
    add("action", 12, Boolean(action), `Asks visitors to act: “${action}”`, "Never asks the visitor to do anything", "If nothing says book, call or buy, most people won't.");
    add(
      "tap",
      9,
      hasTapLink,
      "One tap to call or message",
      hasPlainContact ? "Shows contact details, but not as a tap-to-call/message link" : "No tap to call or message",
      "On a phone, a number that can't be tapped is extra work."
    );
    add(
      "form",
      7,
      hasFormOrBooking,
      hasBookingEmbed ? "Has built-in booking or checkout" : "Has a way to book, order or ask",
      "Has no form, booking or order link",
      "Anyone visiting after hours has no way to become a customer."
    );
    add(
      "proof",
      9,
      /\b(reviews?|testimonials?|trustpilot|rated|star rating|trusted by|case stud|what (our )?(customers|clients) say)\b|★|⭐|\b[45]\.\d\s*\/\s*5\b/i.test(text),
      "Shows customer proof or reviews",
      "Shows no customer reviews on this page",
      "New visitors have only your word that you're good."
    );
    add("price", 7, /[$£€₱₹]\s?\d|\d\s?(usd|eur|gbp|€)|free (trial|quote|consultation)/i.test(text), "Shows pricing or clear entry offer", "Shows no prices on this page", "Many people assume “no price” means “too expensive”.");
    if (images.length > 2) {
      add("images", 3, described / images.length >= 0.7, "Pictures are described", `${images.length - described} of ${images.length} pictures have no description`, "Search engines and blind visitors can't tell what they show.");
    }
  }
  const total = findings.reduce((n, f) => n + f.weight, 0);
  const score = Math.round((findings.filter((f) => f.ok).reduce((n, f) => n + f.weight, 0) / total) * 100);
  findings.sort((a, b) => Number(a.ok) - Number(b.ok) || b.weight - a.weight);
  return {
    check: { url: url.href, host: url.hostname.replace(/^www\./, ""), score, partial, findings },
    text: [
      `Title: ${title}`,
      `Description: ${description}`,
      headings.length ? `H1: ${headings.slice(0, 3).join(" | ")}` : "",
      subheadings.length ? `H2: ${subheadings.slice(0, 8).join(" | ")}` : "",
      `Buttons and links: ${[...new Set(labels)].slice(0, 40).join(" | ")}`,
      socialLinks.length ? `Social / messaging links: ${socialLinks.join(" | ")}` : "",
      schemaTypes.length ? `Structured data: ${schemaTypes.join(", ")}` : "",
      `Page text: ${text.slice(0, 7000)}`,
    ]
      .filter(Boolean)
      .join("\n"),
  };
}
