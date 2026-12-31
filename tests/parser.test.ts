import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./fixture.ts";
import { schemaOf } from "../src/parse.ts";
test("rejects broken and unsupported files", () => {
  assert.throws(() => schemaOf(new Uint8Array()), /Invalid/);
  assert.throws(
    () =>
      schemaOf(
        new TextEncoder().encode(
          "ISO-10303-21;FILE_SCHEMA(('IFC4X3'));END-ISO-10303-21;",
        ),
      ),
    /Unsupported/,
  );
});
for (const version of ["A", "Legacy"])
  test("renders " + version, async () => {
    const model = await fixture(version);
    assert.equal(model.items.length, 222);
    assert.equal(model.items[0].indices.length, 36);
    assert.equal(
      model.items.find((i) => i.guid.endsWith("1006"))?.cls,
      "IfcSlab",
    );
    assert.deepEqual(model.warnings, []);
  });
import { si } from "../src/metadata.ts";
test("model units and relationships", async () => {
  assert.equal(si("METRE", "CENTI").scale, 0.01);
  const m = await fixture("B");
  assert.equal(m.length?.scale, 0.001);
  const wall = m.items.find((i) => i.guid.endsWith("3001"))!;
  assert.equal(wall.props["Pset_WallCommon.Height"], "3150 mm");
  assert.equal(wall.props["BaseQuantities.GrossSideArea"], "23.31 m²");
  assert.equal(wall.material, "Precast concrete");
  assert.deepEqual(wall.path, [
    "Atlas House",
    "Riverside Site",
    "Building A",
    "Level 03",
  ]);
});
