import { placement } from "./placement.ts";
import { metadata, type Meta } from "./metadata.ts";
import type { IfcAPI } from "web-ifc";
import { Vector3, Matrix4 } from "three";
export function schemaOf(bytes: Uint8Array) {
  const head = new TextDecoder().decode(bytes.subarray(0, 65536));
  const schema = head
    .match(/FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'/i)?.[1]
    ?.toUpperCase();
  if (
    !head.includes("ISO-10303-21;") ||
    !schema ||
    !new TextDecoder().decode(bytes.slice(-4096)).includes("END-ISO-10303-21;")
  )
    throw Error("Invalid or truncated IFC STEP file.");
  if (!["IFC2X3", "IFC4"].includes(schema))
    throw Error("Unsupported schema " + schema + ". Choose IFC2X3 or IFC4.");
  return schema;
}
export interface Item extends Meta {
  pose: number[] | null;
  id: number;
  guid: string;
  name: string;
  cls: string;
  xyz: Float64Array;
  indices: Uint32Array;
}
export async function parse(
  api: IfcAPI,
  bytes: Uint8Array,
  name: string,
  progress = (n: number) => {
    void n;
  },
) {
  const start = performance.now(),
    schema = schemaOf(bytes);
  const hash = BufferHex(await crypto.subtle.digest("SHA-256", bytes.slice()));
  const mid = api.OpenModel(bytes);
  if (mid < 0) throw Error("Could not open IFC data.");
  try {
    const items: Item[] = [],
      warnings = new Set<string>();
    const ids = api.GetLineIDsWithType(
      mid,
      api.GetTypeCodeFromName("IFCELEMENT"),
      true,
    );
    const { length, describe } = metadata(api, mid, warnings);
    const seen = new Set<string>();
    for (let i = 0; i < ids.size(); i++) {
      if (i % 20 === 0) progress(Math.round(10 + (85 * i) / ids.size()));
      const id = ids.get(i),
        e = api.GetLine(mid, id),
        cls = api.GetNameFromTypeCode(e.type);
      if (
        [
          "IfcOpeningElement",
          "IfcOpeningStandardCase",
          "IfcVoidingFeature",
        ].includes(cls)
      ) {
        warnings.add("Excluded subtraction: " + cls);
        continue;
      }
      const guid = String(e.GlobalId?.value || "");
      if (!guid || seen.has(guid))
        throw Error("Missing or duplicate GlobalId at #" + id);
      seen.add(guid);
      const mesh = api.GetFlatMesh(mid, id),
        positions: number[] = [],
        faces: number[] = [];
      for (let j = 0; j < mesh.geometries.size(); j++) {
        const p = mesh.geometries.get(j),
          g = api.GetGeometry(mid, p.geometryExpressID);
        const v = api.GetVertexArray(g.GetVertexData(), g.GetVertexDataSize()),
          ind = api.GetIndexArray(g.GetIndexData(), g.GetIndexDataSize()),
          offset = positions.length / 3;
        const mat = new Matrix4().fromArray(p.flatTransformation),
          point = new Vector3();
        for (let k = 0; k < v.length; k += 6) {
          point.fromArray(v, k).applyMatrix4(mat);
          positions.push(point.x, point.y, point.z);
        }
        for (const index of ind) faces.push(index + offset);
        g.delete();
      }
      mesh.delete?.();
      if (!faces.length)
        warnings.add("No renderable geometry: " + cls + " #" + id);
      if (!positions.every(Number.isFinite))
        throw Error("Invalid coordinates at #" + id);
      const pose =
        placement(
          api,
          mid,
          e.ObjectPlacement?.value,
          length?.scale,
        )?.toArray() ?? null;
      if (!pose) warnings.add("Unresolved placement: #" + id);
      items.push({
        pose,
        ...describe(id),
        id,
        guid,
        name: String(e.Name?.value || cls),
        cls,
        xyz: new Float64Array(positions),
        indices: new Uint32Array(faces),
      });
    }
    if (!items.some((i) => i.indices.length))
      throw Error(
        "No renderable IfcElement geometry. Spaces, annotations and grids are outside scope. " +
          [...warnings].slice(0, 3).join(", "),
      );
    const date =
      new TextDecoder()
        .decode(bytes.subarray(0, 65536))
        .match(/FILE_NAME\s*\(\s*'(?:''|[^'])*'\s*,\s*'([^']+)'/i)?.[1] ??
      "Unknown";
    return {
      date,
      length,
      name,
      hash,
      schema,
      items,
      warnings: [...warnings],
      ms: performance.now() - start,
    };
  } finally {
    api.CloseModel(mid);
  }
}
function BufferHex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
}
export type Model = Awaited<ReturnType<typeof parse>>;
