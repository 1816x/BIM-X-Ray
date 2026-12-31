import { useEffect, useRef, useState, useMemo } from "react";
import {
  Box,
  Boxes,
  Building2,
  MapPin,
  Layers,
  ChevronRight,
  PanelLeft,
  PanelRight,
  Search,
  BrickWall,
  DoorOpen,
  Square,
  Columns2,
  Component,
  X,
  Scan,
  EyeOff,
  Eye,
  Ghost,
  Focus,
  Plus,
  Minus,
  Pencil,
  Equal,
  GitCompareArrows,
  ListTree,
  ShieldCheck,
  CheckCheck,
  ArrowRight,
  SlidersHorizontal,
  Info,
} from "lucide-react";
import { Viewer } from "./Viewer";
import type { Item, Model } from "./parse";
function icon(i: Item) {
  return (
    (
      {
        IfcWall: BrickWall,
        IfcSlab: Layers,
        IfcDoor: DoorOpen,
        IfcColumn: Columns2,
        IfcWindow: Square,
      } as Record<string, typeof Box>
    )[i.cls] || Box
  );
}
function Tree({
  items,
  selected,
  pick,
  level = 0,
}: {
  items: Item[];
  selected?: Item;
  pick: (i: Item) => void;
  level?: number;
}) {
  const groups = Map.groupBy(items, (i) => i.path[level]);
  return [...groups].map(([label, list]) =>
    label === undefined ? (
      list.map((i) => {
        const Icon = icon(i);
        return (
          <button
            key={i.guid}
            className={"leaf " + (selected === i ? "active" : "")}
            onClick={() => pick(i)}
            title={i.name + " #" + i.id}
          >
            <Icon />
            <span>{i.name}</span>
          </button>
        );
      })
    ) : (
      <Branch key={label} {...{ label, list, level, selected, pick }} />
    ),
  );
}
function Branch({
  label,
  list,
  level,
  selected,
  pick,
}: {
  label: string;
  list: Item[];
  level: number;
  selected?: Item;
  pick: (i: Item) => void;
}) {
  const [open, toggle] = useState(level < 3);
  const Icon = [Boxes, MapPin, Building2, Layers][level] || Box;
  useEffect(() => {
    if (selected && list.includes(selected)) toggle(true);
  }, [selected]);
  return (
    <div>
      <button
        className="branch"
        onClick={() => toggle(!open)}
        aria-expanded={open}
      >
        <ChevronRight className={open ? "down" : ""} />
        <Icon />
        <span>{label}</span>
        <small>{list.length}</small>
      </button>
      {open && (
        <div className="indent">
          <Tree items={list} level={level + 1} {...{ selected, pick }} />
        </div>
      )}
    </div>
  );
}
export function Details({ item: i }: { item: Item }) {
  return (
    <>
      <h4>Element details</h4>
      {Object.entries({
        GlobalId: i.guid,
        "IFC class": i.cls,
        Type: i.type || "—",
        Storey: i.storey,
        Material: i.material || "—",
        Location: i.path.join(" / "),
      }).map(([k, v]) => (
        <div className="pair" key={k}>
          <span>{k}</span>
          <b>{v}</b>
        </div>
      ))}
      {[
        ...Map.groupBy(Object.entries(i.props), ([k]) =>
          k.slice(0, k.lastIndexOf(".")),
        ),
      ].map(([set, rows]) => (
        <section key={set}>
          <h4>{set}</h4>
          {rows.map(([k, v]) => (
            <div key={k} className="pair">
              <span>{k.split(".").pop()}</span>
              <b>{v}</b>
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
import { categories, type Row, type Status } from "./diff";
const marks = {
  Added: Plus,
  Removed: Minus,
  Modified: Pencil,
  Unchanged: Equal,
};
function Badge({ status }: { status: Status }) {
  const Mark = marks[status];
  return (
    <span className={"badge " + status}>
      <Mark />
      {status}
    </span>
  );
}
function Changes({ row: r }: { row: Row }) {
  return (
    <div className="changes">
      {[r.a, r.b].some((i) => i && (!i.pose || !i.indices.length)) && (
        <p className="warning">
          Incomplete geometry or placement. Check model warnings.
        </p>
      )}
      {r.method !== "None" && (
        <div className={"match " + (r.method === "GlobalId" ? "" : "warning")}>
          <CheckCheck />
          {r.method === "GlobalId" ? "Matched by GlobalId" : r.method}
        </div>
      )}
      {r.method.startsWith("Candidate") && (
        <p>
          {r.a?.guid} → {r.b?.guid}
        </p>
      )}
      {r.edits.length ? (
        <>
          <div className="versions">
            <span>
              <em>A</em> Before
            </span>
            <span>
              <em>B</em> After
            </span>
          </div>
          {r.edits.map((e, k) => (
            <div key={k} className="edit">
              <b>{e.kind === "Property" ? e.field.split(".").pop() : e.kind}</b>
              <small>
                {e.field.includes(".")
                  ? e.field.slice(0, e.field.lastIndexOf("."))
                  : e.field === e.kind
                    ? ""
                    : e.field}
              </small>
              <div>
                <span>{e.before || "—"}</span>
                <ArrowRight />
                <span>{e.after || "—"}</span>
              </div>
            </div>
          ))}
        </>
      ) : (
        <p>
          {r.status === "Added"
            ? "Only in version B"
            : r.status === "Removed"
              ? "Only in version A"
              : "No differences detected in compared fields."}
        </p>
      )}
    </div>
  );
}
export function Workspace({
  model,
  other,
  rows,
}: {
  model: Model;
  other?: Model;
  rows?: Row[];
}) {
  const items = useMemo(
    () => rows?.map((r) => r.item) || model.items,
    [model, rows],
  );
  const index = useMemo(() => new Map(rows?.map((r) => [r.item, r])), [rows]);
  const [listMode, list] = useState(!!rows),
    [status, filterStatus] = useState<Status>(),
    [details, properties] = useState(!rows);
  const [selected, select] = useState<Item | undefined>(
      rows?.find((r) => r.status === "Modified" && r.edits.length > 1)?.item ||
        rows?.find((r) => r.status !== "Unchanged")?.item,
    ),
    [focus, setFocus] = useState<Item>();
  const [query, search] = useState(""),
    [storey, floor] = useState(""),
    [cls, kind] = useState("");
  const [left, L] = useState(innerWidth > 760),
    [right, R] = useState(innerWidth > 1020);
  const current = selected && index.get(selected);
  const tree = useRef<HTMLDivElement>(null);
  const [hidden, hide] = useState<Item[]>([]),
    [only, isolate] = useState<Item>(),
    [ghost, fade] = useState(false);
  function reset() {
    filterStatus(undefined);
    hide([]);
    isolate(undefined);
    fade(false);
    search("");
    floor("");
    kind("");
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey)
        return;
      if (e.key === "Escape") reset();
      if (e.key === "i") isolate(selected);
      if (e.key === "h" && selected) hide([...hidden, selected]);
      if (e.key === "g") fade(!ghost);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const visible = items
    .filter((i) => !status || index.get(i)?.status === status)
    .filter((i) => !hidden.includes(i) && (!only || i === only))
    .filter(
      (i) =>
        (!storey || i.storey === storey) &&
        (!cls || i.cls === cls) &&
        [i.name, i.guid, i.cls, i.material, i.type, ...Object.values(i.props)]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    );
  function pick(i?: Item) {
    select(i);
    if (i) {
      if (rows) properties(false);
      R(true);
      if (innerWidth <= 760) L(false);
    }
  }
  useEffect(() => {
    requestAnimationFrame(() =>
      tree.current
        ?.querySelector(".active")
        ?.scrollIntoView({ block: "nearest" }),
    );
  }, [selected, left, listMode]);
  function filter(
    field: "storey" | "cls",
    value: string,
    set: (x: string) => void,
    label: string,
  ) {
    return (
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        <option value="">{label}</option>
        {[...new Set(items.map((i) => i[field]))].sort().map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    );
  }
  const warnings = [...model.warnings, ...(other?.warnings || [])];
  const count = rows?.filter((r) => r.status !== "Unchanged").length;
  const groups = Map.groupBy(visible, (i) => index.get(i)?.status);
  return (
    <>
      <div className="work">
        {left ? (
          <nav>
            <h2>
              <SlidersHorizontal />
              Explorer
              <button title="Collapse explorer" onClick={() => L(false)}>
                <PanelLeft />
              </button>
            </h2>
            {rows && (
              <div className="tabs">
                <button
                  className={listMode ? "chosen" : ""}
                  onClick={() => list(true)}
                >
                  <GitCompareArrows />
                  Changes <small>{count}</small>
                </button>
                <button
                  className={!listMode ? "chosen" : ""}
                  onClick={() => list(false)}
                >
                  <ListTree />
                  Model tree
                </button>
              </div>
            )}
            <div className="search">
              <Search />
              <input
                aria-label="Search elements"
                placeholder="Search elements…"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </div>
            <div className="filters">
              {filter("storey", storey, floor, "All storeys")}
              {filter("cls", cls, kind, "All classes")}
            </div>
            <div className="scroll tree" ref={tree}>
              {listMode ? (
                <>
                  {(["Modified", "Added", "Removed", "Unchanged"] as const).map(
                    (key) => {
                      const group = groups.get(key);
                      if (!group?.length) return null;
                      return (
                        <details
                          className="group"
                          key={key}
                          open={
                            key !== "Unchanged" ||
                            !!status ||
                            !!query ||
                            current?.status === key
                          }
                        >
                          <summary>
                            <ChevronRight />
                            <Badge status={key} />
                            <b>{group.length}</b>
                          </summary>
                          {group.map((i) => {
                            const Icon = icon(i);
                            return (
                              <button
                                key={i.guid}
                                className={
                                  "result " + (selected === i ? "active" : "")
                                }
                                onClick={() => {
                                  pick(i);
                                  setFocus(i);
                                }}
                              >
                                <div className="tile">
                                  <Icon />
                                </div>
                                <div>
                                  <strong>{i.name}</strong>
                                  <small>
                                    {i.cls} · {i.storey}
                                  </small>
                                </div>
                                {index
                                  .get(i)
                                  ?.method.startsWith("Candidate") ? (
                                  <Info />
                                ) : (
                                  <ChevronRight />
                                )}
                              </button>
                            );
                          })}
                        </details>
                      );
                    },
                  )}
                </>
              ) : (
                <Tree items={visible} selected={selected} pick={pick} />
              )}
              {!visible.length && <p>No matching elements</p>}
            </div>
          </nav>
        ) : (
          <button
            className="opener"
            title="Model explorer"
            onClick={() => L(true)}
          >
            <PanelLeft />
          </button>
        )}
        <Viewer
          unit={other?.length || model.length}
          index={index}
          legend={
            rows && (
              <div className="legend">
                {categories.map((key) => {
                  const Mark = marks[key];
                  return (
                    <button
                      key={key}
                      className={
                        key + (status && status !== key ? " muted" : "")
                      }
                      aria-pressed={status === key}
                      onClick={() =>
                        filterStatus(status === key ? undefined : key)
                      }
                    >
                      <Mark />
                      {key}
                      <b>{rows.filter((r) => r.status === key).length}</b>
                    </button>
                  );
                })}
              </div>
            )
          }
          {...{ ghost, items, visible, selected, select: pick, focus }}
        />
        {right ? (
          <article>
            <h2>
              <Component />
              Inspector
              <button title="Close inspector" onClick={() => R(false)}>
                <X />
              </button>
            </h2>
            <div className="scroll">
              {selected ? (
                <>
                  <div className="identity">
                    <div className="symbol">
                      {(() => {
                        const Icon = icon(selected);
                        return <Icon />;
                      })()}
                    </div>
                    <div>
                      <strong>{selected.name}</strong>
                      <small>
                        {selected.cls} · {selected.storey}
                      </small>
                    </div>
                    <button title="Focus" onClick={() => setFocus(selected)}>
                      <Scan />
                    </button>
                  </div>
                  <div className="tagline">
                    {current && <Badge status={current.status} />}
                    <code title="GlobalId">{selected.guid}</code>
                  </div>
                  <div className="actions">
                    <button
                      title="Isolate (I)"
                      onClick={() => isolate(selected)}
                    >
                      <Focus />
                      Isolate
                    </button>
                    <button
                      title="Hide (H)"
                      onClick={() => hide([...hidden, selected])}
                    >
                      <EyeOff />
                      Hide
                    </button>
                    <button
                      className={ghost ? "active" : ""}
                      title="Ghost (G)"
                      onClick={() => fade(!ghost)}
                    >
                      <Ghost />
                      Ghost
                    </button>
                  </div>
                  {current && (
                    <div className="tabs">
                      <button
                        className={!details ? "chosen" : ""}
                        onClick={() => properties(false)}
                      >
                        Changes <small>{current.edits.length}</small>
                      </button>
                      <button
                        className={details ? "chosen" : ""}
                        onClick={() => properties(true)}
                      >
                        Properties
                      </button>
                    </div>
                  )}
                  {details || !current ? (
                    <Details item={selected} />
                  ) : (
                    <Changes row={current} />
                  )}
                </>
              ) : (
                <p>Choose an element in the model or tree to inspect it.</p>
              )}
            </div>
          </article>
        ) : (
          <button
            className="opener end"
            title="Inspector"
            onClick={() => R(true)}
          >
            <PanelRight />
          </button>
        )}
      </div>
      <footer>
        <button title="Show all (Esc)" onClick={reset}>
          <Eye />
          Show all
        </button>
        {model.schema}
        {other && other.schema !== model.schema && " / " + other.schema} ·{" "}
        {other?.length?.label || model.length?.label || "Unknown units"} ·{" "}
        {visible.length} {visible.length === 1 ? "element" : "elements"}{" "}
        {warnings.length > 0 && (
          <details>
            <summary>{warnings.length} warnings</summary>
            <aside>{warnings.join(" · ")}</aside>
          </details>
        )}
        <span className="local">
          <ShieldCheck />
          Local processing
        </span>
      </footer>
    </>
  );
}
