"""Validate the serialized STEP files independently of the browser reader."""

from pathlib import Path

import ifcopenshell
import ifcopenshell.geom
import ifcopenshell.validate


def validate(path: Path, schema: str, expected: int) -> None:
    # Pass the original path so the validator captures parse-time diagnostics.
    # An already-open model may silently contain repaired attribute lists.
    log = ifcopenshell.validate.json_logger()
    ifcopenshell.validate.validate(path, log, express_rules=True)
    if log.statements:
        for issue in log.statements[:5]:
            print(issue)
        raise ValueError(f"{path.name}: {len(log.statements)} validation issues")

    model = ifcopenshell.open(path)
    elements = model.by_type("IfcElement")
    if model.schema != schema or len(elements) != expected:
        raise ValueError(f"{path.name}: got {model.schema}, {len(elements)} elements")
    settings = ifcopenshell.geom.settings()
    for element in elements:
        shape = ifcopenshell.geom.create_shape(settings, element)
        if not shape.geometry.verts or not shape.geometry.faces:
            raise ValueError(f"{path.name}: no mesh for {element.GlobalId}")
    print(f"{path.name}: {schema}, 0 issues, {expected} meshes")


if __name__ == "__main__":
    public = Path(__file__).resolve().parents[1] / "public"
    validate(public / "Atlas_A.ifc", "IFC4", 222)
    validate(public / "Atlas_B.ifc", "IFC4", 223)
    validate(public / "Atlas_Legacy.ifc", "IFC2X3", 222)
