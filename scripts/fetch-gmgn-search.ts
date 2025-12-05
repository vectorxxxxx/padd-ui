import fs from "fs/promises";
import path from "path";

async function loadDotEnvLocal() {
    const envPath = path.join(process.cwd(), ".env.local");
    try {
        const txt = await fs.readFile(envPath, "utf8");
        txt.split(/\r?\n/).forEach((line) => {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith("#")) return;
            const eq = trimmed.indexOf("=");
            if (eq === -1) return;
            const key = trimmed.slice(0, eq).trim();
            let val = trimmed.slice(eq + 1).trim();
            // remove surrounding quotes
            if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
                val = val.slice(1, -1);
            }
            process.env[key] = val;
        });
        console.log("[fetch-gmgn-search] loaded .env.local");
    } catch (err) {
        console.warn("[fetch-gmgn-search] no .env.local found, using process.env");
    }
}

async function main() {
    await loadDotEnvLocal();
    const base = process.env.NEXT_PUBLIC_API_URL || "";
    const q = "cas";
    const url = base ? `${base.replace(/\/$/, "")}/api/gmgn/search?q=${encodeURIComponent(q)}` : `/api/gmgn/search?q=${encodeURIComponent(q)}`;
    console.log("[fetch-gmgn-search] fetching", url);
    try {
        const res = await fetch(url);
        if (!res.ok) {
            const text = await res.text();
            console.error(`[fetch-gmgn-search] search returned ${res.status}: ${text}`);
            process.exit(1);
        }
        const json = await res.json();
        const outPath = path.join(process.cwd(), "search-result-sample.json");
        await fs.writeFile(outPath, JSON.stringify(json, null, 2), "utf8");
        console.log("[fetch-gmgn-search] saved to", outPath);
        process.exit(0);
    } catch (err: any) {
        console.error("[fetch-gmgn-search] error", err.message || err);
        process.exit(1);
    }
}

main();
