import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { parse } from "../src/parse.ts";
const { IfcAPI } = createRequire(import.meta.url)("web-ifc");
export async function fixture(version: string) {
  const api = new IfcAPI();
  await api.Init();
  const name = "Atlas_" + version + ".ifc";
  try {
    return await parse(api, readFileSync("public/" + name), name);
  } finally {
    api.Dispose();
  }
}
