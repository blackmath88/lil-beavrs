import cytoscape, { type Core, type ElementDefinition } from "cytoscape";
import type { Snapshot } from "../workspace.ts";

export const lenses = ["Technology", "Organisation", "Scope", "Evidence", "History"] as const;
export type Lens = (typeof lenses)[number];
export type Asset = Snapshot["explorer"]["assets"][number];
type Row = Asset["records"][number];
export const title = (s: string) =>
  s
    .split("-")
    .map((p) =>
      ["api", "mcp", "ai"].includes(p) ? p.toUpperCase() : p[0]?.toUpperCase() + p.slice(1),
    )
    .join(" ");
export const colors: Record<string, string> = {
  application: "#60cbbb",
  interface: "#97baff",
  service: "#b2a6e8",
  identity: "#eac386",
  department: "#d4dde7",
  "third-party": "#e7a191",
  unknown: "#99acba",
};
export function category(a: Asset) {
  return (a.records as Row[]).find((r) => r.category)?.category ?? "unknown";
}
export function elementsFor(
  data: Snapshot,
  lens: Lens,
  selected: string,
  scope: string,
  focus: boolean,
  cutoff: number,
) {
  const assets = data.explorer.assets;
  const rows = (data.report.sourceReported as Row[]).filter(
    (r) =>
      lens !== "History" ||
      cutoff === Infinity ||
      (r.observedAt !== undefined && r.observedAt <= cutoff),
  );
  const nodeIds = new Set(
    assets.filter((a) => scope === "all" || a.scope === scope).map((a) => a.asset),
  );
  const visibleRows = rows.filter((r) => lens !== "Organisation" || r.relation === "owned-by");
  if (lens === "History" || lens === "Organisation") {
    const members = new Set(visibleRows.flatMap((r) => [r.asset, r.dependency]));
    for (const id of nodeIds) if (!members.has(id)) nodeIds.delete(id);
  }
  if (focus) {
    const neighbors = new Set([selected]);
    rows.forEach((r) => {
      if (r.asset === selected && r.dependency) neighbors.add(r.dependency);
      if (r.dependency === selected) neighbors.add(r.asset);
    });
    for (const id of nodeIds) if (!neighbors.has(id)) nodeIds.delete(id);
  }
  const elements: ElementDefinition[] = [];
  for (const a of assets.filter((a) => nodeIds.has(a.asset))) {
    const type =
      lens === "History"
        ? (rows.find((r) => r.asset === a.asset && r.category)?.category ?? "unknown")
        : category(a);
    const color =
      lens === "Scope"
        ? { included: "#65cbb7", excluded: "#eaa28d", unknown: "#e4c481" }[
            a.scope as "included" | "excluded" | "unknown"
          ]
        : lens === "Evidence" && a.conflictingRoles
          ? "#f0bd70"
          : (colors[type] ?? colors.unknown);
    elements.push({
      data: {
        id: "asset:" + a.asset,
        asset: a.asset,
        label: title(a.asset),
        color,
        shape:
          type === "department"
            ? "hexagon"
            : type === "interface"
              ? "diamond"
              : type === "application"
                ? "round-rectangle"
                : "ellipse",
      },
      classes: a.asset === selected ? "active" : "",
    });
  }
  for (const r of visibleRows.filter((r) => nodeIds.has(r.asset))) {
    let target = r.dependency && nodeIds.has(r.dependency) ? "asset:" + r.dependency : null;
    if (lens === "Evidence") {
      target = "source:" + r.source;
      if (!elements.some((e) => e.data.id === target))
        elements.push({
          data: {
            id: target,
            label: title(r.source),
            color: "#debc7f",
            shape: "hexagon",
            publisher: r.source,
          },
        });
    }
    if (target)
      elements.push({
        data: {
          id: "row:" + r.evidence,
          source: "asset:" + r.asset,
          target,
          asset: r.asset,
          evidence: r.evidence,
        },
      });
  }
  return elements;
}

export function graphView(
  container: HTMLElement,
  data: Snapshot,
  lens: Lens,
  selected: string,
  scope: string,
  focus: boolean,
  cutoff: number,
  select: (asset: string, evidence?: string) => void,
  showSource: (publisher: string) => void,
) {
  const elements = elementsFor(data, lens, selected, scope, focus, cutoff);
  const cy: Core = cytoscape({
    container,
    elements,
    minZoom: 0.25,
    maxZoom: 3,
    wheelSensitivity: 0.3,
    layout: {
      name: "concentric",
      padding: 38,
      minNodeSpacing: 69,
      avoidOverlap: true,
      spacingFactor: 1.12,
      concentric: (n) => n.degree(),
      levelWidth: () => 3,
    },
    style: [
      {
        selector: "node",
        style: {
          "background-color": "data(color)",
          shape: "data(shape)" as never,
          width: 25,
          height: 25,
          label: "data(label)",
          color: "#e9f0f5",
          "font-family": "system-ui",
          "font-size": 12,
          "text-valign": "bottom",
          "text-margin-y": 7,
          "text-background-color": "#162637",
          "text-background-opacity": 0.88,
          "text-background-padding": "2px",
          "border-width": 2,
          "border-color": "#2e4354",
        },
      },
      {
        selector: "edge",
        style: {
          "line-color": "#60798c",
          "target-arrow-color": "#7790a2",
          "target-arrow-shape": "triangle",
          "curve-style": "bezier",
          width: 1.5,
          "arrow-scale": 0.75,
        },
      },
      {
        selector: ".active",
        style: {
          "border-color": "#ffffff",
          "border-width": 3,
          "underlay-color": "#65d6ca",
          "underlay-opacity": 0.19,
          "underlay-padding": 8,
        },
      },
    ],
  });
  cy.on("tap", "node,edge", (e) => {
    const item = e.target;
    cy.nodes().removeClass("active");
    if (item.data("publisher")) {
      item.addClass("active");
      showSource(item.data("publisher"));
      return;
    }
    cy.getElementById("asset:" + item.data("asset")).addClass("active");
    select(item.data("asset"), item.data("evidence"));
  });
  const resize = new ResizeObserver(() => {
    if (!cy.destroyed()) {
      cy.resize();
      cy.fit(undefined, container.clientWidth < 500 ? 18 : 32);
    }
  });
  resize.observe(container);
  cy.on("destroy", () => resize.disconnect());
  return cy;
}
