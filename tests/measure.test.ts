import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { distance, snap } from "../src/measure.ts";
import { fixture } from "./fixture.ts";
test("snap to nearest vertex and measure in feet", () => {
  const a = new Vector3(),
    b = new Vector3(3, 4, 0);
  assert.equal(snap(new Vector3(3, 3.9, 0), [a, b]), b);
  assert.equal(distance(a, b, 0.3048), 5 / 0.3048);
  assert.throws(() => distance(a, b, 0));
});
test("measure 18200 mm IFC slab edge", async () => {
  const m = await fixture("Legacy");
  const slab = m.items.find((i) => i.guid.endsWith("1006"))!;
  const points = Array.from({ length: slab.xyz.length / 3 }, (_, i) =>
    new Vector3().fromArray(slab.xyz, 3 * i),
  );
  assert.ok(
    Math.abs(
      distance(
        snap(new Vector3(-1, 0, 1), points),
        snap(new Vector3(17, 0, 1), points),
        m.length!.scale!,
      ) - 18200,
    ) < 0.001,
  );
});
