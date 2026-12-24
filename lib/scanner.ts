import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import zlib from "node:zlib";
import { found, mainFinding, scoreFindings, type Finding, type Problem } from "./catalog.ts";

export type Report = { url: string; finalUrl: string; status: "problems" | "healthy" | "unclear"; note?: string; findings: Finding[]; problem?: Problem; score: number; ms: number };
export class BadAddress extends Error {}

/** Addresses the scanner must never touch: visitors choose the URL, so without this
 *  they could use the server to read its own network. */
const blocked = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4]] as const) blocked.addSubnet(net, bits, "ipv4");
const publicV6 = new BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");
const tunnels = new BlockList();
for (const [net, bits] of [["2001::", 32], ["2002::", 16], ["2001:db8::", 32]] as const) tunnels.addSubnet(net, bits, "ipv6");
export function isPublic(ip: string) {
  const v = isIP(ip);
  if (v === 4) return !blocked.check(ip, "ipv4");
  return v === 6 && publicV6.check(ip, "ipv6") && !tunnels.check(ip, "ipv6");
}

/** Runs at connect time, so a name can’t pass the check and then resolve to something else. */
const safeLookup: LookupFunction = (host, options, cb) => {
  dns.lookup(host, { ...options, all: true }, (err, list) => {
    if (err) return cb(err, "", 0);
    const ok = list.filter((a) => isPublic(a.address));
    if (!ok.length) return cb(Object.assign(new Error("private address"), { code: "EPRIVATE" }), "", 0);
    if (options.all) return (cb as unknown as (e: null, l: dns.LookupAddress[]) => void)(null, ok);
    cb(null, ok[0].address, ok[0].family);
  });
};

export function parseAddress(input: string): URL {
  const raw = input.trim();
  let url: URL;
  try { url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^[^/]+:\d+/.test(raw) ? raw : `https://${raw}`); } catch { throw new BadAddress("That doesn’t look like a web address. Try something like example.com."); }
  if (!["http:", "https:"].includes(url.protocol) || url.port || url.username || url.password) throw new BadAddress("Enter a plain web address such as example.com, without a port or login.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) || !host.includes(".")) throw new BadAddress("Enter a domain name such as example.com.");
  url.hash = "";
  return url;
}

type Page = { status: number; body: string; location?: string; ms: number };
const MAX = 800_000;
function get(url: URL, o: { insecure?: boolean; timeout: number }): Promise<Page> {
  return new Promise((resolve, reject) => {
    const start = performance.now();
    if (isIP(url.hostname.replace(/^\[|\]$/g, "")) || url.port) return reject(Object.assign(new Error("blocked"), { code: "EPRIVATE" }));
    const req = (url.protocol === "https:" ? https : http).request(url, {
      lookup: safeLookup, agent: false, rejectUnauthorized: !o.insecure,
      headers: { "user-agent": "KetukSiteCheck/1.0", accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.5", "accept-encoding": "gzip, br, identity" },
    }, (res) => {
      const ms = performance.now() - start;
      const chunks: Buffer[] = []; let size = 0;
      const enc = res.headers["content-encoding"];
      const stream = enc === "gzip" ? res.pipe(zlib.createGunzip()) : enc === "br" ? res.pipe(zlib.createBrotliDecompress()) : res;
      const finish = () => { clearTimeout(timer); resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString("utf8"), location: res.headers.location, ms }); req.destroy(); };
      stream.on("data", (c: Buffer) => { chunks.push(c); size += c.length; if (size > MAX) finish(); });
      stream.on("end", finish); stream.on("error", finish); res.on("error", finish);
    });
    const timer = setTimeout(() => req.destroy(Object.assign(new Error("timeout"), { code: "ETIMEDOUT" })), o.timeout);
    req.on("error", (e) => { clearTimeout(timer); reject(e); });
    req.end();
  });
}
const CERT = /^(CERT_|ERR_TLS|DEPTH_ZERO|SELF_SIGNED|UNABLE_TO_VERIFY|UNABLE_TO_GET_ISSUER)/;
/** Codes that say something about the site. Anything else may be the connection in between. */
const TELLING = new Set(["ECONNREFUSED", "ETIMEDOUT", "EHOSTUNREACH"]);
async function follow(url: URL, o: { insecure?: boolean; timeout: number }) {
  try { return await walk(url, o); }
  catch (e) {
    const c = String((e as { code?: string }).code ?? "");
    if (c === "EPRIVATE" || c === "ENOTFOUND" || CERT.test(c)) throw e;
    return walk(url, o);
  }
}
async function walk(url: URL, o: { insecure?: boolean; timeout: number }) {
  let ms = 0;
  for (let hop = 0; hop < 6; hop++) {
    const page = await get(url, o); ms += page.ms;
    if (page.status >= 300 && page.status < 400 && page.location) {
      const next = new URL(page.location, url);
      if (!["http:", "https:"].includes(next.protocol)) return { page, url, ms };
      url = next; continue;
    }
    return { page, url, ms };
  }
  throw Object.assign(new Error("redirect loop"), { code: "ELOOP" });
}

const SPAM = ["slot gacor", "slot online", "situs slot", "judi online", "judi bola", "agen bola", "togel", "maxwin", "scatter hitam", "online casino", "casino bonus", "buy viagra", "cialis online", "sex cam"];
const PARKED = /(this domain (name )?(is|may be) for sale|buy this domain|domain is parked|parked free|domain has expired|hugedomains\.com|sedoparking|dan\.com\/buy-domain|afternic\.com\/forsale)/i;
const SOCIAL = /(^|\.)(facebook\.com|instagram\.com|linktr\.ee|wa\.me|tiktok\.com|business\.site)$/i;

/** Reads a page the way a visitor would and lists what is wrong. Pure, so it is easy to test. */
export function inspect(html: string, year = new Date().getFullYear()): Finding[] {
  const out: Finding[] = [];
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1].trim() ?? "";
  const text = html.replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&copy;|&#169;/g, "©").replace(/\s+/g, " ").trim();
  if (PARKED.test(html.slice(0, 60000)) && text.length < 4000) return [found.parked()];
  // One mention can be an article about gambling. Two different phrases, or one in the title, is a hack.
  const low = `${text} ${html.match(/<a\b[^>]*>/gi)?.join(" ") ?? ""}`.toLowerCase();
  const hits = SPAM.filter((w) => low.includes(w));
  const inTitle = SPAM.find((w) => title.toLowerCase().includes(w));
  if (hits.length >= 2 || inTitle) out.push(found.spamPage(inTitle ?? hits[0]));
  const scripted = /<script[^>]+src=/i.test(html);
  if (text.length < 900 && /(coming soon|under construction|segera hadir|dalam perbaikan|website is being built)/i.test(text)) out.push(found.comingSoon());
  else if (text.length < 80 && !scripted) out.push(found.blank());
  if (!/<meta[^>]+name=["']?viewport/i.test(html)) out.push(found.noViewport());
  const years = [...text.matchAll(/(?:©|\(c\)|copyright)\s*(?:©\s*)?(?:(?:19|20)\d{2}\s*[-–—]\s*)?((?:19|20)\d{2})/gi)].map((m) => +m[1]);
  if (years.length && Math.max(...years) <= year - 3) out.push(found.oldFooter(Math.max(...years)));
  if (!title) out.push(found.noTitle());
  if (!/<meta[^>]+(name=["']?description|property=["']?og:description)/i.test(html)) out.push(found.noDescription());
  return out;
}

export async function scan(input: string): Promise<Report> {
  const start = parseAddress(input), findings: Finding[] = [];
  const done = (status: Report["status"], finalUrl: URL, ms = 0, note?: string): Report =>
    ({ url: start.href, finalUrl: finalUrl.href, status, note, findings, problem: findings.length ? mainFinding(findings).kind : undefined, score: scoreFindings(findings), ms: Math.round(ms) });
  const code = (e: unknown) => String((e as { code?: string }).code ?? "");
  const secure = new URL(start); secure.protocol = "https:";
  const plain = new URL(start); plain.protocol = "http:";
  if (SOCIAL.test(start.hostname)) { findings.push(found.socialOnly(start.hostname.replace(/^www\./, ""))); return done("problems", start); }

  let result: Awaited<ReturnType<typeof follow>>;
  try { result = await follow(secure, { timeout: 8000 }); }
  catch (e) {
    const c = code(e);
    if (c === "EPRIVATE") throw new BadAddress("That address points to a private network, so it can’t be checked.");
    if (c === "ENOTFOUND") { findings.push(found.noDomain()); return done("problems", start); }
    if (c === "EAI_AGAIN") return done("unclear", start, 0, "The name lookup failed on our side. Try again in a minute.");
    const broken = "The connection was cut off before the page arrived. That can be the site or the network in between, so we don’t call it broken.";
    if (CERT.test(c)) {
      findings.push(found.badCert());
      try { result = await follow(secure, { timeout: 8000, insecure: true }); } catch { return done("problems", start); }
    } else {
      try { result = await follow(plain, { timeout: 8000 }); }
      catch (e2) {
        const c2 = code(e2);
        if (c2 === "EPRIVATE") throw new BadAddress("That address points to a private network, so it can’t be checked.");
        if (CERT.test(c2)) { findings.push(found.badCert()); return done("problems", start); }
        if (!TELLING.has(c) || !TELLING.has(c2)) return done("unclear", start, 0, broken);
        findings.push(found.unreachable()); return done("problems", start);
      }
      if (result.url.protocol === "http:") {
        if (!TELLING.has(c) && c !== "EPROTO") return done("unclear", start, 0, broken);
        findings.push(found.noHttps());
      }
    }
  }
  const { page, url, ms } = result;
  if ([401, 403, 405, 406, 429].includes(page.status) || (page.status === 503 && /cloudflare|captcha|just a moment/i.test(page.body)))
    return done(findings.length ? "problems" : "unclear", url, ms, "The site turned our check away, so we can’t say more. Open it yourself to judge it.");
  if (page.status >= 400) { findings.push(found.status(page.status)); return done("problems", url, ms); }
  if (SOCIAL.test(url.hostname)) { findings.push(found.socialOnly(url.hostname.replace(/^www\./, ""))); return done("problems", url, ms); }
  findings.push(...inspect(page.body));
  if (ms > 4000) findings.push(found.slow(ms / 1000));
  if (!findings.some((f) => f.kind === "domain")) {
    try {
      const map = await follow(new URL("/sitemap.xml", url), { timeout: 5000, insecure: true });
      if (map.page.status === 200) {
        const bad = [...map.page.body.matchAll(/<loc>([^<]+)<\/loc>/gi)].filter((m) => /(slot-?gacor|situs-?slot|judi-|togel|maxwin|online-casino|viagra|cialis)/i.test(m[1])).length;
        if (bad) findings.push(found.spamMap(bad));
      }
    } catch { /* No sitemap is normal. */ }
  }
  return done(findings.length ? "problems" : "healthy", url, ms);
}
