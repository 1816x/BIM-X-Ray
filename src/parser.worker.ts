import { IfcAPI } from "web-ifc";
import wasm from "web-ifc/web-ifc.wasm?url";
import { parse } from "./parse";
onmessage = async ({ data }: { data: File }) => {
  try {
    const api = new IfcAPI();
    await api.Init(() => new URL(wasm, location.href).href, true);
    const model = await parse(
      api,
      new Uint8Array(await data.arrayBuffer()),
      data.name,
      (progress) => postMessage({ progress }),
    );
    postMessage(
      { model },
      {
        transfer: model.items.flatMap((i) => [
          i.xyz.buffer,
          i.indices.buffer,
        ]) as ArrayBuffer[],
      },
    );
  } catch (error) {
    postMessage({ error: String(error) });
  }
};
