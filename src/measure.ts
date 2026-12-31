import { Vector3 } from "three";
export function distance(a: Vector3, b: Vector3, scale: number) {
  if (!(scale > 0)) throw Error("Missing length scale");
  return a.distanceTo(b) / scale;
}
export function snap(point: Vector3, vertices: Vector3[]) {
  return vertices.reduce((a, b) =>
    point.distanceToSquared(a) <= point.distanceToSquared(b) ? a : b,
  );
}
