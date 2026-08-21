import { writeFile } from "node:fs/promises";

const workerUrl = new URL("../dist/server/index.js", import.meta.url);
workerUrl.searchParams.set("vercel-static-build", Date.now().toString());

const { default: worker } = await import(workerUrl.href);
const response = await worker.fetch(
  new Request("https://tsunagu-mimamori.vercel.app/", {
    headers: { accept: "text/html" },
  }),
  {
    ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
  },
  { waitUntil() {}, passThroughOnException() {} },
);

if (!response.ok) {
  throw new Error(`Static HTML generation failed: HTTP ${response.status}`);
}

const html = await response.text();
await writeFile(new URL("../dist/client/index.html", import.meta.url), html, "utf8");
console.log(`Generated dist/client/index.html (${Buffer.byteLength(html)} bytes)`);
