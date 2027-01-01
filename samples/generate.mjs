// SPDX-License-Identifier: CC0-1.0
// Original procedural sample. Dimensions in mm.
import { writeFileSync } from "node:fs";
// STEP requires a slot for every optional attribute, including unset values.
// These are the attributes following IfcElement.Tag, in schema order.
function elementTail(cls, legacy) {
  switch (cls) {
    case "WINDOW":
    case "DOOR":
      // OverallHeight, OverallWidth, then IFC4's PredefinedType and
      // partitioning/operation type and its user-defined label.
      return legacy ? ",$,$" : ",$,$,$,$,$";
    case "SLAB":
      return ",$"; // PredefinedType in both schemas
    case "WALL":
    case "BEAM":
    case "COLUMN":
    case "MEMBER":
      return legacy ? "" : ",$";
    default:
      throw new Error("Missing IFC signature for " + cls);
  }
}

for (const edition of ["A", "B", "Legacy"]) {
  const b = edition === "B",
    old = edition === "Legacy";
  const lines = [];
  function put(s) {
    lines.push("#" + (lines.length + 1) + "=" + s + ";");
    return "#" + lines.length;
  }
  const guid = (n) => "'" + String(n).padStart(22, "0") + "'";
  let rel = 90000;
  const root = () => guid(++rel) + "," + owner + ",$,$";
  const person = put("IFCPERSON($,'Sample',$,$,$,$,$,$)");
  const org = put("IFCORGANIZATION($,'BIM X-Ray',$,$,$)");
  const actor = put(`IFCPERSONANDORGANIZATION(${person},${org},$)`);
  const app = put(`IFCAPPLICATION(${org},'1','Sample generator','BXR')`);
  const owner = put(
    `IFCOWNERHISTORY(${actor},${app},$,.ADDED.,${b ? 1704153600 : 1704067200},${actor},${app},1704067200)`,
  );
  function axis(x, y, z) {
    return put(
      "IFCAXIS2PLACEMENT3D(" +
        put(`IFCCARTESIANPOINT((${x}.,${y}.,${z}.))`) +
        ",$,$)",
    );
  }
  const origin = axis(0, 0, 0);
  const context = put(
    `IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-5,${origin},$)`,
  );
  const units = put(
    "IFCUNITASSIGNMENT((" +
      put("IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.)") +
      "," +
      put("IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)") +
      "))",
  );
  const project = put(
    `IFCPROJECT(${guid(1)},${owner},'Atlas House',$,$,$,$,(${context}),${units})`,
  );
  const site = put(
    `IFCSITE(${guid(2)},${owner},'Riverside Site',$,$,$,$,$,.ELEMENT.,$,$,$,$,$)`,
  );
  const building = put(
    `IFCBUILDING(${guid(3)},${owner},'Building A',$,$,$,$,$,.ELEMENT.,$,$,$)`,
  );
  const join = (a, c) => put(`IFCRELAGGREGATES(${root()},${a},(${c}))`);
  join(project, site);
  join(site, building);
  const floors = [],
    groups = [[], [], []];
  for (let level = 0; level < 3; level++) {
    const z = level * 3400;
    const floor = put(
      `IFCBUILDINGSTOREY(${guid(10 + level)},${owner},'Level 0${level + 1}',$,$,$,$,$,.ELEMENT.,${z}.)`,
    );
    floors.push(floor);
    let seq = 1000 * (level + 1) + 100;
    function box(
      cls,
      name,
      x,
      y,
      d,
      w,
      l,
      h,
      mat = "Concrete",
      id = ++seq,
      group = level,
    ) {
      const prof = put(
        `IFCRECTANGLEPROFILEDEF(.AREA.,$,${put("IFCAXIS2PLACEMENT2D(" + put("IFCCARTESIANPOINT((0.,0.))") + ",$)")},${w}.,${l}.)`,
      );
      const solid = put(
        `IFCEXTRUDEDAREASOLID(${prof},${origin},${put("IFCDIRECTION((0.,0.,1.))")},${h}.)`,
      );
      const shape = put(
        "IFCPRODUCTDEFINITIONSHAPE($,$,(" +
          put(
            `IFCSHAPEREPRESENTATION(${context},'Body','SweptSolid',(${solid}))`,
          ) +
          "))",
      );
      const loc = put("IFCLOCALPLACEMENT($," + axis(x, y, z + d) + ")");
      const element = put(
        `IFC${cls}(${guid(id)},${owner},'${name}',$,${id === 3010 ? (b ? "'Fire door'" : "'Internal door'") : "$"},${loc},${shape},'${id}'${elementTail(cls, old)})`,
      );
      groups[group].push(element);
      const material = put(`IFCMATERIAL('${mat}'${old ? "" : ",$,$"})`);
      put(`IFCRELASSOCIATESMATERIAL(${root()},(${element}),${material})`);
      if (cls === "WALL") {
        const props = [
          put(
            `IFCPROPERTYSINGLEVALUE('FireRating',$,IFCLABEL('${b && id === 3001 ? 90 : 60} min'),$)`,
          ),
          put(`IFCPROPERTYSINGLEVALUE('Height',$,IFCLENGTHMEASURE(${h}.),$)`),
        ];
        const set = put(
          `IFCPROPERTYSET(${guid(40000 + id)},${owner},'Pset_WallCommon',$,(${props}))`,
        );
        put(`IFCRELDEFINESBYPROPERTIES(${root()},(${element}),${set})`);
        const area = put(
          `IFCQUANTITYAREA('GrossSideArea',$,$,${(Math.max(w, l) * h) / 1e6}${old ? "" : ",$"})`,
        );
        const q = put(
          `IFCELEMENTQUANTITY(${guid(50000 + id)},${owner},'BaseQuantities',$,$,(${area}))`,
        );
        put(`IFCRELDEFINESBYPROPERTIES(${root()},(${element}),${q})`);
      }
    }
    if (level === 2) {
      box(
        "WALL",
        "Exterior Wall - East",
        15750,
        6100,
        0,
        b ? 350 : 200,
        7400,
        3150,
        b ? "Precast concrete" : "Concrete",
        3001,
      );
      box(
        "WALL",
        "Core Wall",
        6200,
        b ? 5850 : 5400,
        0,
        200,
        3800,
        3150,
        "Concrete",
        3002,
      );
      if (b)
        box(
          "WALL",
          "Meeting Room Wall",
          11300,
          6850,
          0,
          200,
          5700,
          3150,
          "Concrete",
          3003,
        );
      else
        box(
          "WALL",
          "Office Partition",
          3500,
          3600,
          0,
          6600,
          150,
          3150,
          "Gypsum",
          3004,
        );
      if (b)
        box(
          "WALL",
          "Meeting Room Return",
          13100,
          4100,
          0,
          3400,
          200,
          3150,
          "Concrete",
          3005,
        );
      box("WALL", "North Wall", 8000, 9850, 0, 16000, 250, 3150);
      box("WALL", "West Wall", 150, 6300, 0, 250, 7000, 3150);
      box("WALL", "Service Wall", 3200, 7400, 0, 6100, 200, 3150);
      box("WALL", "Shaft Wall", 8750, 8200, 0, 200, 3300, 3150);
      box("WALL", "Lobby Partition", 8650, 3000, 0, 3000, 180, 3150);
    }
    box(
      "SLAB",
      "Floor Slab",
      8000,
      5000,
      -250,
      level ? 17200 : 18200,
      level ? 11200 : 12200,
      250,
      "Concrete",
      level * 1000 + 1006,
    );
    for (let x = 400; x < 16000; x += 3800)
      for (const y of [500, 9500])
        box("COLUMN", "Structural Column", x, y, 0, 420, 420, 3150);
    for (const x of [400, 15600])
      box("COLUMN", "Structural Column", x, 5000, 0, 420, 420, 3150);
    if (level < 2) {
      for (const y of [150, 9850])
        for (let i = 0; i < 10; i++) {
          const x = i * 1600;
          box(
            "MEMBER",
            "Curtain Mullion",
            x + 40,
            y,
            0,
            80,
            160,
            3150,
            "Aluminium",
          );
          box("WINDOW", "Glazed Panel", x + 840, y, 0, 1520, 60, 3150, "Glass");
          box(
            "MEMBER",
            "Transom",
            x + 840,
            y,
            2500,
            1520,
            160,
            75,
            "Aluminium",
          );
        }
      for (let i = 0; i < 6; i++) {
        box(
          "MEMBER",
          "Curtain Mullion",
          15900,
          200 + i * 1600,
          0,
          160,
          80,
          3150,
          "Aluminium",
        );
        box(
          "WINDOW",
          "Glazed Panel",
          15900,
          1040 + i * 1600,
          0,
          60,
          1520,
          3150,
          "Glass",
        );
      }
      box("WALL", "Service Core", 4000, 5000, 0, 7500, 200, 3150);
      box("WALL", "West Elevation", 100, 5000, 0, 200, 9400, 3150);
      box(
        "WALL",
        "Facade Panel",
        3000,
        0,
        0,
        2700,
        300,
        3150,
        b && level === 1 ? "Brick" : "Concrete",
        level ? 2001 : 1001,
      );
      if (!level) {
        for (let i = 0; i < 4; i++)
          box(
            "SLAB",
            "Entrance Step",
            8000,
            -1500 - i * 320,
            -250 - i * 150,
            5000,
            320,
            150,
          );
        box(
          "DOOR",
          "Entry Door",
          8000,
          0,
          0,
          2200,
          170,
          2500,
          "Timber",
          b ? 1012 : 1011,
        );
        box(
          "BEAM",
          "Entrance Canopy",
          8000,
          -950,
          2620,
          b ? 5400 : 4600,
          2300,
          180,
          "Concrete",
          1002,
        );
        if (b)
          box(
            "COLUMN",
            "Canopy Column",
            10500,
            -1850,
            -250,
            250,
            250,
            2870,
            "Concrete",
            1003,
          );
      } else if (!b)
        box(
          "WALL",
          "Balcony Screen",
          13200,
          -230,
          0,
          3500,
          150,
          3150,
          "Concrete",
          2002,
        );
    } else {
      for (let i = 0; i < 14; i++)
        box(
          "MEMBER",
          "Guard Post",
          i * 1200 - 100,
          -365,
          0,
          55,
          55,
          1040,
          "Aluminium",
        );
      box("MEMBER", "Handrail", 7700, -365, 1040, 15700, 65, 65, "Aluminium");
      box("WALL", "Parapet", 8000, -420, 0, 16800, 160, 340);
      box("WALL", "Parapet", 16250, 5100, 0, 160, 11000, 340);
      box(
        "DOOR",
        "Service Door",
        4000,
        7250,
        0,
        1200,
        120,
        2300,
        "Timber",
        3010,
        b ? 2 : 1,
      );
    }
  }
  join(building, floors);
  groups.forEach((group, i) =>
    put(`IFCRELCONTAINEDINSPATIALSTRUCTURE(${root()},(${group}),${floors[i]})`),
  );
  writeFileSync(
    "public/Atlas_" + edition + ".ifc",
    `ISO-10303-21;
HEADER;
FILE_DESCRIPTION(('ViewDefinition [CoordinationView]'),'2;1');
FILE_NAME('Atlas_${edition}.ifc','2024-01-0${b ? 2 : 1}T00:00:00',('Sample'),('BIM X-Ray'),'Original','Generator','CC0-1.0');
FILE_SCHEMA(('${old ? "IFC2X3" : "IFC4"}'));
ENDSEC;
DATA;
${lines.join("\n")}
ENDSEC;
END-ISO-10303-21;
`,
  );
}
