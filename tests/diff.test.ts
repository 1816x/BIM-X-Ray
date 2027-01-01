import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fixture } from "./fixture.ts";
import { compare, sameMesh } from "../src/diff.ts";
const A = await fixture("A"),
  B = await fixture("B");
test("controlled revisions: all reasons and statuses", () => {
  const rows = compare(A.items, B.items);
  const actual = Object.fromEntries(
    rows
      .filter((r) => r.status !== "Unchanged")
      .map((r) => [
        Number(r.item.guid),
        r.edits.length ? r.edits.map((e) => e.kind).sort() : [r.status],
      ]),
  );
  const expected = JSON.parse(readFileSync("samples/truth.json", "utf8"));
  for (const tags of Object.values(expected) as string[][]) tags.sort();
  assert.deepEqual(actual, expected);
  assert.equal(rows.length, 225);
  assert.equal(rows.filter((r) => r.method.startsWith("Candidate")).length, 1);
  assert.equal(
    rows.find((r) => r.item.guid.endsWith("1012"))?.a?.guid.slice(-4),
    "1011",
  );
  assert.equal(rows.filter((r) => r.status === "Unchanged").length, 215);
});
test("ambiguous fallback abstains and submillimetre noise is ignored", () => {
  const a = A.items[0],
    b = { ...a, guid: "other", xyz: a.xyz.map((n) => n + 0.0004) };
  assert.equal(sameMesh(a, b), true);
  assert.equal(compare([a, { ...a, guid: "third" }], [b]).length, 3);
  assert.equal(compare([a], [{ ...a, xyz: b.xyz }])[0].status, "Unchanged");
});
import { html, report } from "../src/report.ts";
test("stable dated exports with escaped model text", async () => {
  const make = () =>
    report(
      { ...A, name: "<script>bad</script>" },
      B,
      compare(A.items, B.items),
    );
  const data = make();
  assert.equal(data.date, "2024-01-02T00:00:00");
  assert.equal(data.changes.length, 11);
  assert.deepEqual(data.totals, {
    Added: 3,
    Removed: 2,
    Modified: 5,
    Unchanged: 215,
  });
  assert.equal(html(data), html(make()));
  assert.equal(JSON.stringify(data), JSON.stringify(make()));
  assert.ok(!html(data).includes("<script>"));
  assert.match(data.versionA.sha256, /^[0-9a-f]{64}$/);
});
test("unchanged legacy control and reversed revision preserve identity", async () => {
  const legacy = await fixture("Legacy");
  assert.equal(
    compare(legacy.items, A.items).filter((r) => r.status !== "Unchanged")
      .length,
    0,
  );
  const reverse = compare(B.items, A.items);
  assert.equal(reverse.filter((r) => r.status === "Removed").length, 3);
  assert.equal(reverse.filter((r) => r.status === "Added").length, 2);
  const rating = reverse
    .find((r) => r.item.guid.endsWith("3001"))!
    .edits.find((e) => e.kind === "Property")!;
  assert.equal(rating.before, "90 min");
  assert.equal(rating.after, "60 min");
});
test("triangle order does not matter, a displaced corner does", () => {
  const a = A.items[0];
  assert.ok(sameMesh(a, { ...a, indices: a.indices.slice().reverse() }));
  const xyz = a.xyz.slice();
  xyz[a.indices[0] * 3] += 0.002;
  assert.equal(sameMesh(a, { ...a, xyz }), false);
});
