import { createRoot } from "react-dom/client";
import { useRef, useState, useEffect } from "react";
import type { Model } from "./parse";
import { Workspace } from "./Workspace";
import "./style.css";
async function sample(version: string) {
  const name = "Atlas_" + version + ".ifc";
  const res = await fetch("/" + name);
  if (!res.ok) throw Error("Sample unavailable");
  return new File([await res.blob()], name);
}
function read(
  file: File,
  signal: AbortSignal,
  onProgress: (n: number) => void,
): Promise<Model> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL("./parser.worker.ts", import.meta.url), {
      type: "module",
    });
    function end() {
      worker.terminate();
      signal.removeEventListener("abort", cancel);
    }
    function cancel() {
      end();
      reject(Error("Cancelled"));
    }
    signal.addEventListener("abort", cancel);
    worker.onmessage = ({ data }) => {
      if (data.progress !== undefined) return onProgress(data.progress);
      end();
      if (data.error) reject(Error(data.error));
      else resolve(data.model);
    };
    worker.onerror = (e) => {
      end();
      reject(
        Error(
          e.message ||
            "IFC worker failed. Check the file and available memory.",
        ),
      );
    };
    worker.postMessage(file);
  });
}

import { download } from "./report";
import {
  Download,
  FileText,
  FileJson,
  FolderOpen,
  ArrowRight,
  ChevronDown,
  GitCompareArrows,
  X,
  ShieldCheck,
  Box,
  Upload,
  FileBox,
} from "lucide-react";
import type { Row } from "./diff";
function diff(a: Model, b: Model, signal: AbortSignal): Promise<Row[]> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(
      new URL("./comparison.worker.ts", import.meta.url),
      { type: "module" },
    );
    signal.addEventListener(
      "abort",
      () => {
        worker.terminate();
        reject(Error("Cancelled"));
      },
      { once: true },
    );
    worker.onmessage = ({ data }) => {
      worker.terminate();
      if (data.error) reject(Error(data.error));
      else resolve(data.rows);
    };
    worker.onerror = (e) => {
      worker.terminate();
      reject(Error(e.message || "Comparison failed"));
    };
    worker.postMessage({ a: a.items, b: b.items });
  });
}
type Session = { a: Model; b?: Model; rows?: Row[] };
function App() {
  const [session, set] = useState<Session>(),
    [error, setError] = useState(""),
    [progress, setProgress] = useState("");
  const task = useRef<AbortController | null>(null),
    open = useRef<HTMLInputElement>(null),
    compare = useRef<HTMLInputElement>(null);
  const [menu, show] = useState(false),
    [exports, expand] = useState(false);
  async function load(
    first: File | Promise<File> | Model,
    second?: File | Promise<File>,
  ) {
    show(false);
    task.current?.abort();
    const control = (task.current = new AbortController());
    expand(false);
    setError("");
    setProgress("Opening…");
    async function parse(file: File | Promise<File>) {
      const f = await file;
      return read(f, control.signal, (n) =>
        setProgress(f.name + " · " + n + "%"),
      );
    }
    try {
      const a = "items" in first ? first : await parse(first);
      if (second) {
        const b = await parse(second);
        setProgress("Comparing elements…");
        const rows = await diff(a, b, control.signal);
        set({ a, b, rows });
      } else set({ a });
    } catch (e) {
      if (!control.signal.aborted) setError(String(e));
    } finally {
      if (task.current === control) setProgress("");
    }
  }
  function demo() {
    void load(sample("A"), sample("B"));
  }
  useEffect(demo, []);
  const { a, b, rows } = session || {};
  function files(list: FileList) {
    if (list.length) void load(list[0], list[1]);
  }
  return (
    <div
      id="app"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        files(e.dataTransfer.files);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          show(false);
          expand(false);
        }
      }}
    >
      <header>
        <div className="brand">
          <svg
            viewBox="0 0 32 34"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinejoin="round"
          >
            <path d="M16 2 30 10V25L16 33 2 25V10Z M2 10 16 18 30 10 M16 18V33 M2 17 16 25 30 17 M9 6 23 14V29" />
          </svg>
          BIM X-Ray
        </div>
        <div className="files">
          {a && (
            <>
              <em>A</em>
              <span title={a.name}>{a.name}</span>
              {b && (
                <>
                  <ArrowRight />
                  <em>B</em>
                  <span title={b.name}>{b.name}</span>
                </>
              )}
            </>
          )}
        </div>
        <input
          hidden
          ref={open}
          type="file"
          multiple
          accept=".ifc"
          aria-label="Open IFC files"
          onChange={(e) => {
            files(e.target.files!);
            e.target.value = "";
          }}
        />
        <input
          hidden
          ref={compare}
          type="file"
          accept=".ifc"
          aria-label="Compare with B"
          onChange={(e) => {
            if (a && e.target.files?.length) void load(a, e.target.files[0]);
            e.target.value = "";
          }}
        />
        <div className="menu">
          <button
            className="outline"
            onClick={() => show(!menu)}
            aria-expanded={menu}
          >
            <FolderOpen /> Open IFC <ChevronDown />
          </button>
          {menu && (
            <>
              <div className="backdrop" onClick={() => show(false)} />
              <div className="popup">
                <button
                  onClick={() => {
                    show(false);
                    open.current?.click();
                  }}
                >
                  <Upload />
                  Open one or two files
                </button>
                {a && (
                  <button
                    onClick={() => {
                      show(false);
                      compare.current?.click();
                    }}
                  >
                    <GitCompareArrows />
                    Compare A with…
                  </button>
                )}
                <button onClick={demo}>
                  <FileBox />
                  Sample comparison
                </button>
                {b && (
                  <button
                    onClick={() => {
                      set({ a: a! });
                      show(false);
                    }}
                  >
                    <Box />
                    View A only
                  </button>
                )}
                {a && (
                  <button
                    onClick={() => {
                      set(undefined);
                      show(false);
                    }}
                  >
                    <X />
                    Close models
                  </button>
                )}
              </div>
            </>
          )}
        </div>
        {!b && a && (
          <button className="primary" onClick={() => compare.current?.click()}>
            <GitCompareArrows />
            Compare
          </button>
        )}
        {a && b && rows && (
          <div className="menu">
            <button
              className="primary"
              onClick={() => expand(!exports)}
              aria-expanded={exports}
            >
              <Download />
              Export report
              <ChevronDown />
            </button>
            {exports && (
              <>
                <div className="backdrop" onClick={() => expand(false)} />
                <div className="popup">
                  <button
                    onClick={() => {
                      download(a, b, rows, "html");
                      expand(false);
                    }}
                  >
                    <FileText />
                    HTML report
                  </button>
                  <button
                    onClick={() => {
                      download(a, b, rows, "json");
                      expand(false);
                    }}
                  >
                    <FileJson />
                    JSON data
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </header>
      {a ? (
        <Workspace key={a.hash + b?.hash} model={a} other={b} rows={rows} />
      ) : (
        <main className="empty">
          {!progress && (
            <>
              <Box />
              <h1>Drop one or two IFC files here</h1>
              <p>
                IFC2X3 or IFC4 · <ShieldCheck /> Processed locally
              </p>
              <button className="primary" onClick={demo}>
                Sample comparison
              </button>
            </>
          )}
        </main>
      )}
      {progress && (
        <div className="overlay">
          <aside role="status">
            <progress />
            {progress}
            <button onClick={() => task.current?.abort()}>Cancel</button>
          </aside>
        </div>
      )}
      {error && (
        <aside role="alert">
          {error}
          <button onClick={() => setError("")}>Dismiss</button>
        </aside>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
