import { Matrix4, Vector3 } from "three";
import type { IfcAPI } from "web-ifc";
export function placement(
  api: IfcAPI,
  mid: number,
  id: number | undefined,
  scale: number | undefined,
  depth = 0,
): Matrix4 | null {
  if (!id) return new Matrix4();
  if (!scale || depth > 64) return null;
  const p = api.GetLine(mid, id);
  if (!p.RelativePlacement) return null;
  const a = api.GetLine(mid, p.RelativePlacement.value);
  const pos = api
    .GetLine(mid, a.Location.value)
    .Coordinates.map((n: { value: number }) => Number(n.value));
  function direction(ref: { value: number }, fallback: Vector3) {
    if (!ref) return fallback;
    const v = api.GetLine(mid, ref.value).DirectionRatios;
    return new Vector3(
      +v[0].value,
      +v[1].value,
      +(v[2]?.value || 0),
    ).normalize();
  }
  const z = direction(a.Axis, new Vector3(0, 0, 1)),
    x = direction(a.RefDirection, new Vector3(1, 0, 0));
  const y = new Vector3().crossVectors(z, x).normalize();
  x.crossVectors(y, z);
  const local = new Matrix4()
    .makeBasis(x, y, z)
    .setPosition(pos[0] * scale, pos[1] * scale, (pos[2] || 0) * scale);
  const parent = placement(api, mid, p.PlacementRelTo?.value, scale, depth + 1);
  return parent && parent.multiply(local);
}
