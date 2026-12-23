// Deletes translation files of languages that are not being built (NEXT_PUBLIC_LOCALES, e.g. "ar,en"). Run in CI/Netlify before `next build`:
// the build would otherwise bundle ~2,800 unused JSON files and run out of memory. Never run it in your working copy if you still need those languages.
import { readdirSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";
const keep = new Set((process.env.NEXT_PUBLIC_LOCALES || "").split(",").map((s) => s.trim()).filter(Boolean).concat("en"));
if (keep.size <= 1 && !process.env.NEXT_PUBLIC_LOCALES) { console.log("prune-locales: NEXT_PUBLIC_LOCALES not set, nothing to do"); process.exit(0); }
let n = 0;
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith(".json") && !keep.has(f.slice(0, -5))) { unlinkSync(p); n++; } } };
walk("src/messages");
console.log(`prune-locales: removed ${n} files, kept ${[...keep].join(", ")}`);
