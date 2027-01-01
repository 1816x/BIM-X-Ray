import { categories, tolerance, type Row } from "./diff.ts";
import type { Model, Item } from "./parse.ts";
function file(m: Model) {
  return {
    name: m.name,
    sha256: m.hash,
    schema: m.schema,
    date: m.date,
    unit: m.length?.label,
    warnings: m.warnings,
  };
}
function snapshot(i?: Item) {
  if (!i) return null;
  return {
    guid: i.guid,
    expressID: i.id,
    name: i.name,
    ifcClass: i.cls,
    path: i.path,
    type: i.type,
    material: i.material,
    properties: i.props,
    placement: i.pose,
    triangles: i.indices.length / 3,
  };
}
export function report(a: Model, b: Model, rows: Row[]) {
  return {
    versionA: file(a),
    versionB: file(b),
    date: b.date,
    dateSource: "Version B IFC FILE_NAME timestamp",
    toleranceMetres: tolerance,
    rotationComponentTolerance: 1e-6,
    matching:
      "GlobalId first, then mutually unique class, name and type within 50 mm (low confidence)",
    totals: Object.fromEntries(
      categories.map((k) => [k, rows.filter((r) => r.status === k).length]),
    ),
    changes: rows
      .filter((r) => r.status !== "Unchanged" || r.method !== "GlobalId")
      .map((r) => ({
        status: r.status,
        method: r.method,
        before: snapshot(r.a),
        after: snapshot(r.b),
        edits: r.edits,
      })),
  };
}
function escape(value: unknown) {
  return String(value ?? "—")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
export function html(data: ReturnType<typeof report>) {
  const summary = { ...data, changes: undefined };
  return `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>BIM X-Ray · Change report</title>
<style>body{font:15px system-ui;color:#18273d;margin:4% auto;padding:0 4%;max-width:980px}pre,td{overflow-wrap:anywhere;white-space:pre-wrap}pre{background:#f2f6fc;padding:16px}table{width:100%;text-align:left;table-layout:fixed}td,th{padding:9px;border-bottom:1px solid #dde3ed}h2{color:#235acf;font-size:18px}section{break-inside:avoid;margin:35px 0}</style>
<h1>BIM X-Ray · Change report</h1><p>${escape(data.versionA.name)} → ${escape(data.versionB.name)}</p>
<p>${Object.entries(data.totals)
    .map(([k, n]) => k + " " + n)
    .join(" · ")}</p>
<pre>${escape(JSON.stringify(summary, null, 2))}</pre>
${data.changes
  .map(
    (
      c,
    ) => `<section><h2>${c.status} · ${escape((c.after || c.before)?.name)}</h2>
<p>${escape((c.after || c.before)?.guid)} · ${c.method}</p>
${c.edits.length ? `<table><tr><th>Change</th><th>A</th><th>B</th></tr>${c.edits.map((e) => `<tr><td>${escape(e.kind)} · ${escape(e.field)}</td><td>${escape(e.before)}</td><td>${escape(e.after)}</td></tr>`).join("")}</table>` : ""}
<details><summary>Element data</summary><pre>${escape(JSON.stringify({ A: c.before, B: c.after }, null, 2))}</pre></details></section>`,
  )
  .join("")}</html>`;
}
export function download(
  a: Model,
  b: Model,
  rows: Row[],
  format: "html" | "json",
) {
  const data = report(a, b, rows);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([format === "html" ? html(data) : JSON.stringify(data, null, 2)], {
      type: format === "html" ? "text/html" : "application/json",
    }),
  );
  link.download = "BIM-X-Ray." + format;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
