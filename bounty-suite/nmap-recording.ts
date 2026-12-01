import { createHash } from "node:crypto";
import { SaxesParser } from "saxes";
import { Schema } from "effect";
import { Hostname, type Reading } from "./contracts.ts";

// Consume only the host/hostname and port inventory fields in Nmap's published XML DTD.
export function recordedPorts(xml: string): Reading[] {
  const parser = new SaxesParser({ xmlns: false });
  const path: string[] = [];
  const rows: Reading[] = [];
  let captured = "";
  let host: { hostname?: string; at: number } | undefined;
  let port: { transport: string; number: number; state?: string; service?: string } | undefined;

  parser.on("doctype", (name) => {
    if (name.trim() !== "nmaprun") throw new Error("External and internal DTDs are unsupported");
  });
  parser.on("opentag", ({ name, attributes: a }) => {
    path.push(name);
    if (path.length > 32) throw new Error("Recording nesting limit exceeded");
    if (path.length === 1) {
      if (name !== "nmaprun" || a.scanner !== "nmap" || !a.version || a.xmloutputversion !== "1.05")
        throw new Error("Expected a recorded Nmap XML 1.05 document");
      captured = a.start;
    }
    switch (path.join("/")) {
      case "nmaprun/host": {
        const seconds = a.endtime ?? captured;
        if (!seconds || !/^\d{1,10}$/.test(seconds))
          throw new Error("Missing or invalid capture time");
        host = { at: Number(seconds) * 1000 };
        break;
      }
      case "nmaprun/host/hostnames/hostname":
        if (!host || host.hostname) throw new Error("Expected exactly one synthetic hostname");
        host.hostname = Schema.decodeUnknownSync(Hostname)(a.name);
        break;
      case "nmaprun/host/ports/port":
        if (
          !["tcp", "udp"].includes(a.protocol) ||
          !/^\d{1,5}$/.test(a.portid) ||
          Number(a.portid) > 65535
        )
          throw new Error("Unsupported port identifier");
        port = { transport: a.protocol, number: Number(a.portid) };
        break;
      case "nmaprun/host/ports/port/state":
        if (port) port.state = a.state;
        break;
      case "nmaprun/host/ports/port/service":
        if (port) port.service = a.name;
        break;
    }
  });
  parser.on("closetag", () => {
    if (path.join("/") === "nmaprun/host/ports/port" && port) {
      if (!host?.hostname || !port.state) throw new Error("Incomplete recorded port");
      const asset = host.hostname.split(".")[0];
      const identity = [host.hostname, host.at, port.transport, port.number].join("|");
      const evidence = "port-" + createHash("sha256").update(identity).digest("hex").slice(0, 20);
      rows.push({
        evidence,
        asset,
        role: "service",
        dependency: null,
        adapter: "nmap-xml",
        hostname: host.hostname,
        observedAt: host.at,
        note: `Recorded ${port.transport}/${port.number}: ${port.state}; service label ${port.service ?? "unreported"}.`,
      });
      port = undefined;
    }
    if (path.join("/") === "nmaprun/host") host = undefined;
    path.pop();
  });
  parser.write(xml).close();
  if (!rows.length) throw new Error("No supported host inventory in recording");
  return rows;
}
