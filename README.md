# BIM X-Ray

Compare two IFC revisions locally in a browser and inspect the evidence behind each addition, removal and modification.

![Atlas House with an exterior wall selected, including its material, fire rating and geometry changes](docs/comparison.png)

## Start

Use Node 24 and npm from the repository root.

```sh
npm ci && npm run dev
```

Open the local address printed by Vite in a WebGL 2 browser. Atlas A and B load automatically. Choose **Open IFC → Sample comparison** to restore them. For a controlled file order, open A alone, click **Compare** and choose B. Dropping two files or choosing two at once uses browser file order. Check the header before interpreting additions.

- The browser reads local files with the File API. The app loads its bundled worker, WASM and sample assets locally. No external parsing service, login or file upload is involved. Exported files contain model data and should be handled accordingly.
- Select a change to focus its geometry. Use the legend to filter by category. The tree, search, storey and IFC class filters use version B for pairs and A for removals. Expand **Unchanged** to inspect a candidate with a regenerated ID.
- Review the old and new fields in **Changes**. **Properties** shows the displayed version's identity, location, type, materials, supported property sets and quantities. Check footer warnings for incomplete comparisons.
- Drag to orbit, right-drag to pan and scroll to zoom. **F** fits the model. **Views** offers standard projections. **I**, **H** and **G** isolate, hide and ghost context. **Esc** clears filters and tools. The section slider clips horizontally and the storey selector places it at the midpoint of the storey's geometry. Measure by picking two triangles. Each pick snaps to the nearest visible-side vertex of that triangle.
- Export standalone HTML or JSON. Exports ignore view filters, include SHA-256 hashes, model metadata, the declared B date and all changes, and retain low-confidence pairs for review. The same named inputs and build produce repeatable reports.

## What the tests establish

The original [CC0 samples](samples/README.md) are generated from one design. [Ground truth](samples/truth.json) declares the expected edits by numeric GlobalId suffix. The [comparison tests](tests/diff.test.ts) check exact agreement, reverse revisions, ambiguous IDs, noise, changed corners, triangle order, the IFC2X3 control and deterministic exports.

| Classification or reason | True positives | False positives | False negatives | Precision | Recall |
| ------------------------ | -------------: | --------------: | --------------: | --------: | -----: |
| Added                    |              3 |               0 |               0 |      100% |   100% |
| Removed                  |              2 |               0 |               0 |      100% |   100% |
| Modified                 |              5 |               0 |               0 |      100% |   100% |
| Unchanged                |            215 |               0 |               0 |      100% |   100% |
| Property                 |              1 |               0 |               0 |      100% |   100% |
| Material                 |              2 |               0 |               0 |      100% |   100% |
| Geometry                 |              2 |               0 |               0 |      100% |   100% |
| Placement                |              1 |               0 |               0 |      100% |   100% |
| Type                     |              1 |               0 |               0 |      100% |   100% |
| Storey                   |              1 |               0 |               0 |      100% |   100% |

The [independent validator](samples/validate.py) reported zero schema or EXPRESS issues with IfcOpenShell 0.9.0.post1. It generated 222 meshes for A, 223 for B and 222 for Legacy. See the [reproduction commands](samples/README.md).

No mismatches on this pair. Reasons overlap. The entrance door (1011 → 1012) is the single low-confidence unchanged candidate. These small synthetic results do not estimate accuracy across authoring tools.

## Measured performance

One production-build run of [the performance test](tests/performance.spec.ts) in headless Linux Chromium 156 with software rendering, 1440 × 900 and four virtual CPUs shared with other tasks. Each page first displayed the sample comparison. Load time includes Playwright file selection, parsing, rendering and waiting for two animation frames. Heap is the main page's used JS heap at that point, excluding worker and GPU memory. FPS measures 24 animation frames with one synthetic wheel zoom per frame.

| File             | Schema |   Bytes | Elements |    Load | Page heap | Zoom FPS |
| ---------------- | ------ | ------: | -------: | ------: | --------: | -------: |
| Atlas_A.ifc      | IFC4   | 150,563 |      222 | 9.941 s |  19.2 MiB |      2.0 |
| Atlas_B.ifc      | IFC4   | 151,216 |      223 | 6.892 s |  18.5 MiB |      1.5 |
| Atlas_Legacy.ifc | IFC2X3 | 149,002 |      222 | 4.439 s |  18.8 MiB |      2.7 |

Zoom was slow under software rendering. B is the largest tested file. Large models and hardware-accelerated frame rates are unverified.

## Architecture

```mermaid
flowchart LR
  A[Local IFC or bundled sample] --> B[web-ifc WASM parsing worker]
  B --> C[Typed geometry and IFC records]
  C --> D[Comparison worker]
  C --> E[React and Three.js viewer]
  D --> E
  D --> F[HTML and JSON downloads]
```

## Scope and alternatives

Supports IFC2X3 and IFC4 STEP files. No IFC4X3, compressed IFC or XML. The population is IfcElement excluding opening and void features. Spatial nodes provide context. Spaces, annotations, grids, ports and generic IfcProxy objects are outside the diff. This is not schema certification. Complex reference properties and derived units can be incomplete. Measurement requires a recognized project length scale. Missing meshes or unresolved placements limit the evidence for an unchanged classification.

GlobalId takes priority. Mutually unique class/name/type matches within 50 mm are tentative. A replacement at the same location can be paired incorrectly. Renames or ambiguous matches can cause extra additions and removals. Local triangles use a 1 mm vertex tolerance. Retessellation may produce false geometry changes. Equivalent values in different display units can differ. Use revisions with a shared origin. See [design decisions](docs/design-decisions.md) for the algorithm, edge cases and scaling limits.

Free tools include [xBIM Xplorer](https://github.com/xBimTeam/XbimWindowsUI) for Windows desktop viewing and [Bonsai](https://github.com/IfcOpenShell/IfcOpenShell) for IFC exploration and authoring in Blender. This project concentrates on a browser-only two-file review with explicit match confidence, inspectable reasons and a reproducible fixture. It has no authoring, BCF export or collaboration service. No comparative speed or accuracy benchmark was run.

## Verify

```sh
npm run format
npm run lint
npm test
npm run build
npx playwright install --with-deps chromium
npm run e2e
```

The build runs strict TypeScript checks before Vite. Playwright serves the build on port 4173. With Chromium already installed, omit the browser installation and run `CHROMIUM_PATH=/usr/bin/chromium npm run e2e`. Set `SCREENSHOT=1` for a new comparison screenshot. CI is defined in [.github/workflows/ci.yml](.github/workflows/ci.yml).
