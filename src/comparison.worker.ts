import { compare } from "./diff";
onmessage = ({ data }) => {
  try {
    const rows = compare(data.a, data.b);
    postMessage(
      { rows },
      {
        transfer: rows.flatMap((r) =>
          [r.a, r.b].flatMap((i) =>
            i ? [i.xyz.buffer, i.indices.buffer] : [],
          ),
        ) as ArrayBuffer[],
      },
    );
  } catch (e) {
    postMessage({ error: String(e) });
  }
};
