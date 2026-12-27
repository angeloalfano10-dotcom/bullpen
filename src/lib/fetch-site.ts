// Loads a web page someone typed in. Server only.
// Because the address comes from a stranger, it may only reach the public internet: every address
// is checked at the moment of connecting, including after each redirect.
import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import zlib from "node:zlib";
import { LlmError } from "./llm";

const blocked = new net.BlockList();
for (const [ip, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] as const) {
  blocked.addSubnet(ip, bits, "ipv4");
}
// Only ordinary public IPv6 (2000::/3) is allowed, minus ranges that wrap an IPv4 address.
const publicV6 = new net.BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");
const wrappedV6 = new net.BlockList();
wrappedV6.addSubnet("2002::", 16, "ipv6");
wrappedV6.addSubnet("2001::", 23, "ipv6");
wrappedV6.addSubnet("2001:db8::", 32, "ipv6");

export const isPublic = (ip: string) =>
  net.isIPv4(ip) ? !blocked.check(ip, "ipv4") : net.isIPv6(ip) && publicV6.check(ip, "ipv6") && !wrappedV6.check(ip, "ipv6");

const lookup: net.LookupFunction = (host, options, done) => {
  dns.lookup(host, { ...options, all: true }, (err, found) => {
    if (err) return done(err, "", 0);
    const safe = found.filter((a) => isPublic(a.address));
    if (!safe.length) return done(new Error("private address"), "", 0);
    if (options.all) return done(null, safe);
    done(null, safe[0].address, safe[0].family);
  });
};

/** Turns "myshop.com" into a proper address, or explains what is wrong. */
export function cleanUrl(input: string): URL {
  let url: URL;
  try {
    url = new URL(/^[a-z]+:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`);
  } catch {
    throw new LlmError("That doesn't look like a website address.", 400);
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!/^https?:$/.test(url.protocol) || url.port || url.username || url.password || (!host.includes(".") && !net.isIP(host))) {
    throw new LlmError("That doesn't look like a website address.", 400);
  }
  if (net.isIP(host) && !isPublic(host)) throw new LlmError("That address can't be checked.", 400);
  url.hash = "";
  return url;
}

const MAX = 2_000_000;
const BOT_UA = "Mozilla/5.0 (compatible; BullpenCheck/1.0)";
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36";

function get(url: URL, userAgent: string): Promise<{ status: number; location?: string; type: string; body: Buffer }> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const req = (url.protocol === "https:" ? https : http).get(
      url,
      {
        lookup,
        agent: false,
        signal: AbortSignal.timeout(12_000),
        headers: {
          "User-Agent": userAgent,
          Accept: "text/html,application/xhtml+xml,*/*;q=0.5",
          "Accept-Encoding": "gzip, deflate, br",
          "Accept-Language": "en-US,en;q=0.9",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const head = { status, location: res.headers.location, type: res.headers["content-type"] ?? "" };
        if (status >= 300 && status < 400) {
          settled = true;
          res.destroy();
          req.destroy();
          return resolve({ ...head, body: Buffer.alloc(0) });
        }
        const encoding = (res.headers["content-encoding"] ?? "").toLowerCase();
        const zlibOpts = { maxOutputLength: MAX + 65_536 };
        const stream =
          encoding === "gzip"
            ? res.pipe(zlib.createGunzip(zlibOpts))
            : encoding === "deflate"
              ? res.pipe(zlib.createInflate(zlibOpts))
              : encoding === "br"
                ? res.pipe(zlib.createBrotliDecompress(zlibOpts))
                : res;
        const parts: Buffer[] = [];
        let size = 0;
        const cleanup = () => {
          if (stream !== res) stream.destroy();
          res.destroy();
          req.destroy();
        };
        const finish = () => {
          if (settled) return;
          settled = true;
          cleanup();
          resolve({ ...head, body: Buffer.concat(parts) });
        };
        const failWith = (err: Error) => {
          if (settled) return;
          // If maxOutputLength fired after we already have HTML up to MAX, keep what we read.
          if (size > 0 && (err as NodeJS.ErrnoException).code === "ERR_BUFFER_OUT_OF_RANGE") {
            return finish();
          }
          settled = true;
          cleanup();
          reject(err);
        };
        stream.on("data", (part: Buffer) => {
          if (settled) return;
          const remaining = MAX - size;
          if (part.length >= remaining) {
            if (remaining > 0) parts.push(part.subarray(0, remaining));
            size = MAX;
            finish();
            return;
          }
          parts.push(part);
          size += part.length;
        });
        stream.on("end", finish);
        stream.on("error", failWith);
        res.on("error", failWith);
      }
    );
    req.on("error", (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

export async function fetchSite(input: string): Promise<{ url: URL; html: string; ms: number }> {
  let url = cleanUrl(input);
  let triedPlain = false;
  let triedBrowserUa = false;
  let ua = BOT_UA;

  for (let hop = 0; hop < 6; hop++) {
    const started = Date.now();
    let res;
    try {
      res = await get(url, ua);
    } catch (err) {
      // Some old sites have no secure version. That is a finding, not a dead end.
      if (hop === 0 && !triedPlain && url.protocol === "https:" && !/^https:/i.test(input.trim())) {
        triedPlain = true;
        url = new URL(url.href.replace(/^https:/, "http:"));
        continue;
      }
      console.warn("Site check failed:", (err as Error).message);
      throw new LlmError("We couldn't open that website. Check the spelling and try again.", 400);
    }
    if (res.status >= 300 && res.status < 400 && res.location) {
      url = cleanUrl(new URL(res.location, url).href);
      continue;
    }
    if ((res.status === 403 || res.status === 503) && !triedBrowserUa) {
      triedBrowserUa = true;
      ua = BROWSER_UA;
      hop--;
      continue;
    }
    if ([401, 403, 429, 503].includes(res.status)) {
      throw new LlmError("That website blocks automatic visits, so we can't check it. You can describe your business instead.", 400);
    }
    if (res.status >= 400) throw new LlmError(`That page answered with an error (${res.status}).`, 400);
    if (!/html/i.test(res.type)) throw new LlmError("That address isn't a web page.", 400);
    return { url, html: res.body.toString("utf8"), ms: Date.now() - started };
  }
  throw new LlmError("That website keeps redirecting, so we couldn't open it.", 400);
}
