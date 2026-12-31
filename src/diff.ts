import { Box3, Matrix4, Vector3 } from "three";
import type { Item } from "./parse.ts";
export const tolerance = 0.001;
export const categories = [
  "Added",
  "Removed",
  "Modified",
  "Unchanged",
] as const;
export type Status = (typeof categories)[number];
export type Edit = {
  kind: string;
  field: string;
  before?: string;
  after?: string;
};
export interface Row {
  a?: Item;
  b?: Item;
  item: Item;
  method: "GlobalId" | "Candidate · low confidence" | "None";
  edits: Edit[];
  status: Status;
}
function world(i: Item) {
  const box = new Box3();
  for (let k = 0; k < i.xyz.length; k += 3)
    box.expandByPoint(new Vector3().fromArray(i.xyz, k));
  return box;
}
function local(i: Item) {
  const inv = new Matrix4().fromArray(i.pose!).invert();
  return Array.from({ length: i.xyz.length / 3 }, (_, n) =>
    new Vector3(i.xyz[n * 3], -i.xyz[n * 3 + 2], i.xyz[n * 3 + 1]).applyMatrix4(
      inv,
    ),
  );
}
const orders = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];
// Spatially index triangle centroids. Verify actual corners across cell boundaries.
export function sameMesh(a: Item, b: Item) {
  if (a.indices.length !== b.indices.length) return false;
  const buckets = new Map<string, Vector3[][]>();
  for (const item of [a, b]) {
    const points = local(item);
    for (let n = 0; n < item.indices.length; n += 3) {
      const tri = [0, 1, 2].map((k) => points[item.indices[n + k]]);
      const c = tri
        .reduce((s, v) => s.add(v), new Vector3())
        .divideScalar(3 * tolerance)
        .floor();
      const key = (x = 0, y = 0, z = 0) => [c.x + x, c.y + y, c.z + z].join();
      if (item === a && a !== b) {
        const bucket = buckets.get(key()) || [];
        bucket.push(tri);
        buckets.set(key(), bucket);
        continue;
      }
      if (a === b) return true;
      let matched = false;
      search: for (const x of [0, -1, 1])
        for (const y of [0, -1, 1])
          for (const z of [0, -1, 1]) {
            const bucket = buckets.get(key(x, y, z));
            if (!bucket?.length) continue;
            const index = bucket.findIndex((t) =>
              orders.some((order) =>
                order.every((j, k) => tri[k].distanceTo(t[j]) <= tolerance),
              ),
            );
            if (index >= 0) {
              bucket.splice(index, 1);
              matched = true;
              break search;
            }
          }
      if (!matched) return false;
    }
  }
  return true;
}
function size(i: Item) {
  const v = new Box3().setFromPoints(local(i)).getSize(new Vector3());
  return (
    v
      .toArray()
      .map((n) => Number(n.toFixed(4)))
      .join(" × ") +
    " m · " +
    i.indices.length / 3 +
    " faces"
  );
}
function location(i: Item) {
  const p = i.pose!;
  return (
    p
      .slice(12, 15)
      .map((n) => Number(n.toFixed(5)))
      .join(", ") +
    " m · axes " +
    p
      .slice(0, 12)
      .filter((_, k) => k % 4 !== 3)
      .map((n) => Number(n.toFixed(7)))
      .join(", ")
  );
}
function changes(a: Item, b: Item) {
  const edits: Edit[] = [];
  function add(
    kind: string,
    field: string,
    before: string | undefined,
    after: string | undefined,
    force = false,
  ) {
    if (force || before !== after) edits.push({ kind, field, before, after });
  }
  add("Property", "Name", a.name, b.name);
  add("Type", "IFC class", a.cls, b.cls);
  add("Type", "Type", a.type, b.type);
  add("Material", "Material", a.material, b.material);
  add("Storey", "Spatial path", a.path.join(" / "), b.path.join(" / "));
  for (const key of [
    ...new Set([...Object.keys(a.props), ...Object.keys(b.props)]),
  ].sort())
    add("Property", key, a.props[key], b.props[key]);
  if (!a.indices.length !== !b.indices.length)
    add(
      "Geometry",
      "Mesh availability",
      a.indices.length ? "Present" : "Missing",
      b.indices.length ? "Present" : "Missing",
    );
  if (a.pose && b.pose) {
    const moved =
      new Vector3()
        .fromArray(a.pose, 12)
        .distanceTo(new Vector3().fromArray(b.pose, 12)) > tolerance;
    if (
      moved ||
      a.pose.slice(0, 12).some((v, k) => Math.abs(v - b.pose![k]) > 1e-6)
    )
      add("Placement", "Position and axes", location(a), location(b), true);
    if (a.indices.length && b.indices.length && !sameMesh(a, b))
      add("Geometry", "Local mesh", size(a), size(b), true);
  }
  return edits;
}
export function compare(A: Item[], B: Item[]): Row[] {
  const left = new Map(A.map((i) => [i.guid, i])),
    right = new Set(B.map((i) => i.guid));
  const unmatched = A.filter((i) => !right.has(i.guid)),
    newItems = B.filter((i) => !left.has(i.guid));
  const centers = new Map(
    [...unmatched, ...newItems]
      .filter((i) => i.xyz.length)
      .map((i) => [i, world(i).getCenter(new Vector3())]),
  );
  function candidates(i: Item, list: Item[]) {
    return list.filter(
      (j) =>
        i.cls === j.cls &&
        i.name === j.name &&
        i.type === j.type &&
        i.name !== i.cls &&
        centers.has(i) &&
        centers.has(j) &&
        centers.get(i)!.distanceTo(centers.get(j)!) <= 0.05,
    );
  }
  const rows: Row[] = [];
  for (const b of B) {
    let a = left.get(b.guid);
    if (!a) {
      const matches = candidates(b, unmatched);
      if (matches.length === 1 && candidates(matches[0], newItems).length === 1)
        a = matches[0];
    }
    if (a) left.delete(a.guid);
    const edits = a ? changes(a, b) : [];
    rows.push({
      item: b,
      a,
      b,
      edits,
      method: !a
        ? "None"
        : a.guid === b.guid
          ? "GlobalId"
          : "Candidate · low confidence",
      status: !a ? "Added" : edits.length ? "Modified" : "Unchanged",
    });
  }
  for (const a of left.values())
    rows.push({ item: a, a, method: "None", edits: [], status: "Removed" });
  return rows.sort((a, b) => (a.item.guid < b.item.guid ? -1 : 1));
}
