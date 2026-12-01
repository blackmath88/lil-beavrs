import { createServer, type IncomingMessage } from "node:http";
import { mkdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { workspace } from "./workspace.ts";

const files = {
  "/": ["./web/index.html", "text/html; charset=utf-8"],
  "/style.css": ["./web/style.css", "text/css"],
  "/app.js": ["./dist/app.js", "application/javascript"],
} as const;

async function body(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > 1024 * 1024) throw new Error("Request too large");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
export function serve(directory: string, port: number) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const app = workspace(directory);
  const server = createServer(async (req, res) => {
    const host = "127.0.0.1:" + req.socket.localPort;
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'",
    );
    function json(status: number, value: unknown) {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(value));
    }
    if (
      req.headers.host !== host ||
      (req.headers.origin && req.headers.origin !== "http://" + host)
    )
      return json(403, "Local origin required");
    const path = req.url ?? "";
    try {
      if (req.method === "GET" && path === "/api/case") return json(200, app.snapshot());
      if (req.method === "GET" && path === "/api/retention") return json(200, app.recovery());
      if (
        req.method === "POST" &&
        ["/api/case", "/api/admission", "/api/retention"].includes(path)
      ) {
        if (
          req.headers.origin !== "http://" + host ||
          req.headers["content-type"] !== "application/json"
        )
          return json(403, "Same-origin JSON required");
        const input = await body(req);
        if (path === "/api/admission") return json(200, app.preview(input));
        if (path === "/api/retention") {
          app.eraseInvalid(input);
          return json(200, null);
        }
        return json(200, app.apply(input));
      }
      if (req.method === "GET" && Object.hasOwn(files, path)) {
        const [file, type] = files[path as keyof typeof files];
        const data = readFileSync(new URL(file, import.meta.url));
        res.writeHead(200, { "Content-Type": type });
        return res.end(data);
      }
      json(404, "Unknown route");
    } catch (error) {
      json(400, error instanceof Error ? error.message : "Invalid request");
    }
  });
  return server.listen(port, "127.0.0.1");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.BEAVER_PORT ?? 4187);
  const server = serve(".workbench-case", port);
  server.on("listening", () => console.log("Little Beaver · http://127.0.0.1:" + port));
}
