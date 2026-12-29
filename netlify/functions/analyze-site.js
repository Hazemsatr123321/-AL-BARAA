const dns = require("node:dns/promises");
const net = require("node:net");

const MAX_PAGE_BYTES = 2 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 12_000;
const ALLOWED_PORTS = new Set(["", "80", "443"]);

exports.handler = async (event) => {
  try {
    if (event.httpMethod !== "GET") return json(405, { error: "طريقة الطلب غير مدعومة." });
    const urlValue = event.queryStringParameters?.url;
    if (!urlValue) return json(400, { error: "رابط الموقع مطلوب." });

    const parsed = new URL(urlValue);
    if (!["http:", "https:"].includes(parsed.protocol)) return json(400, { error: "المسموح روابط HTTP أو HTTPS فقط." });
    if (parsed.username || parsed.password) return json(400, { error: "لا يمكن استخدام بيانات تسجيل دخول داخل الرابط." });
    if (!allowedPort(parsed)) return json(400, { error: "المنافذ غير HTTP أو HTTPS غير مسموحة." });

    const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
    if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
      return json(400, { error: "العناوين المحلية أو الداخلية غير مسموحة." });
    }
    await assertPublicHost(host);

    const html = await fetchPublicPage(parsed);
    await assertPublicHost(new URL(html.finalUrl).hostname);
    return json(200, { url: html.finalUrl, html: html.body });
  } catch (error) {
    const message = error instanceof Error ? error.message : "تعذر تحليل صفحة الموقع.";
    if (/مهلة|timeout|aborted/i.test(message)) return json(504, { error: "انتهت مهلة تحليل الموقع. استخدم لقطة الصفحة أو رفع الصور يدوياً." });
    return json(502, { error: message });
  }
};

function json(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
    body: JSON.stringify(body),
  };
}

function allowedPort(url) {
  return ALLOWED_PORTS.has(url.port);
}

async function assertPublicHost(host) {
  if (net.isIP(host)) {
    if (isPrivateAddress(host)) throw new Error("العناوين الداخلية أو المحجوزة غير مسموحة.");
    return;
  }
  let records;
  try {
    records = await dns.lookup(host, { all: true, verbatim: true });
  } catch {
    throw new Error("تعذر التحقق من عنوان الموقع العام.");
  }
  if (!records.length) throw new Error("عنوان الموقع غير متاح.");
  for (const record of records) {
    if (isPrivateAddress(record.address)) throw new Error("رابط الموقع يحل إلى عنوان داخلي أو محجوز.");
  }
}

function isPrivateAddress(address) {
  const normalized = address.toLowerCase();
  if (normalized === "::1" || normalized === "::" || normalized.startsWith("fc") || normalized.startsWith("fd") || normalized.startsWith("fe80:")) return true;
  if (!net.isIPv4(normalized)) return false;
  const [a, b, c] = normalized.split(".").map(Number);
  return (
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 192 && b === 2) ||
    (a === 192 && b === 88 && c === 99) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

async function fetchPublicPage(initialUrl) {
  let url = initialUrl;
  for (let redirect = 0; redirect <= 4; redirect += 1) {
    await assertPublicHost(url.hostname);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let response;
    try {
      response = await fetch(url, {
        redirect: "manual",
        signal: controller.signal,
        headers: { "User-Agent": "AL-BARAA-Cinema/1.0 Public-Content-Analyzer", Accept: "text/html,application/xhtml+xml" },
      });
    } finally {
      clearTimeout(timeout);
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("الموقع أعاد تحويلاً غير صالح.");
      const next = new URL(location, url);
      if (!["http:", "https:"].includes(next.protocol)) throw new Error("تحويل الموقع إلى بروتوكول غير مسموح.");
      if (!allowedPort(next)) throw new Error("تحويل الموقع إلى منفذ غير مسموح.");
      if (redirect === 4) throw new Error("تجاوز الموقع الحد المسموح لعمليات التحويل.");
      url = next;
      continue;
    }
    if (!response.ok) throw new Error(`رفض الموقع الطلب (HTTP ${response.status}).`);
    const contentType = response.headers.get("content-type") ?? "";
    if (!/^(text\/html|application\/xhtml\+xml)(?:;|$)/i.test(contentType)) throw new Error("الرابط لا يعرض صفحة HTML عامة.");
    const declaredLength = Number(response.headers.get("content-length"));
    if (Number.isFinite(declaredLength) && declaredLength > MAX_PAGE_BYTES) throw new Error("صفحة الموقع أكبر من الحد الآمن للتحليل.");
    if (!response.body) throw new Error("لم يتضمن رد الموقع محتوى قابلاً للتحليل.");
    const reader = response.body.getReader();
    let size = 0;
    const chunks = [];
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_PAGE_BYTES) {
        await reader.cancel();
        throw new Error("صفحة الموقع أكبر من الحد الآمن للتحليل.");
      }
      chunks.push(value);
    }
    const body = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString("utf8");
    return { finalUrl: url.href, body };
  }
  throw new Error("تجاوز الموقع الحد المسموح لعمليات التحويل.");
}
