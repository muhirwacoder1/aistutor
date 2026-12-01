// Package a static build into a single transferable Worker module.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { extname, join, relative } from "node:path";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
const [directory, output] = process.argv.slice(2);
if (!directory || !output) throw new Error("Pass the build directory and output module path.");
const types = {".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".ttf":"font/ttf",".txt":"text/plain; charset=utf-8"};
const assets = {};
for (const file of await readdir(directory,{recursive:true,withFileTypes:true})) {
  if (!file.isFile()) continue;
  const path = join(file.parentPath, file.name);
  const bytes = await readFile(path);
  assets["/" + relative(directory,path)] = [types[extname(path)] || "application/octet-stream", gzipSync(bytes,{level:9}).toString("base64"),createHash("sha256").update(bytes).digest("hex").slice(0,20)];
}
const handler = `export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (!["GET","HEAD"].includes(request.method)) return new Response("Method not allowed",{status:405});
    if (path === "/tr-config.js") {
      const config = env.TR_CLERK_PUBLISHABLE_KEY ? {convexUrl:env.TR_CONVEX_URL || "",clerkKey:env.TR_CLERK_PUBLISHABLE_KEY} : {};
      return new Response(request.method==="HEAD"?null:"window.TR_CONFIG="+JSON.stringify(config)+";",{headers:{"Content-Type":"text/javascript","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
    }
    const asset = assets[path === "/" ? "/index.html" : path];
    if (!asset) return new Response("Page not found",{status:404});
    const [type, encoded, hash] = asset;
    const headers = {"Content-Type":type,"Cache-Control":path.startsWith("/assets/")?"public,max-age=31536000,immutable":"no-cache","ETag":'"'+hash+'"',"X-Content-Type-Options":"nosniff","Referrer-Policy":"strict-origin-when-cross-origin"};
    if (request.headers.get("If-None-Match") === headers.ETag) return new Response(null,{status:304,headers});
    if (request.method==="HEAD") return new Response(null,{headers});
    const bytes = Uint8Array.from(atob(encoded), c=>c.charCodeAt(0));
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),{headers});
  }
};`;
await writeFile(output,"const assets="+JSON.stringify(assets)+";\n"+handler);
