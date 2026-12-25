export function parsePublicWebsiteUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("أدخل رابطاً كاملاً مثل https://example.com");
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("المسموح روابط HTTP أو HTTPS فقط.");
  }
  if (url.username || url.password) {
    throw new Error("لا يمكن استخدام رابط يحتوي على بيانات تسجيل دخول.");
  }

  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!host || !host.includes(".") || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".home.arpa")) {
    throw new Error("العناوين المحلية أو الداخلية غير مسموحة.");
  }
  if (host.includes(":")) {
    throw new Error("عناوين IPv6 المباشرة غير مدعومة؛ استخدم اسم موقع عام.");
  }

  const octets = host.split(".").map(Number);
  if (octets.length === 4 && octets.every((part) => Number.isInteger(part) && part >= 0 && part <= 255)) {
    const [a, b] = octets;
    const privateAddress =
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 192 && b === 2) ||
      (a === 192 && b === 88 && octets[2] === 99) ||
      (a === 198 && (b === 18 || b === 19)) ||
      (a === 198 && b === 51 && octets[2] === 100) ||
      (a === 203 && b === 0 && octets[2] === 113) ||
      (a === 100 && b >= 64 && b <= 127);
    if (privateAddress) throw new Error("عناوين IP الخاصة أو المحجوزة غير مسموحة.");
  }

  return url;
}
