All three Atlas IFC files in public/ and generate.mjs are original works created for BIM X-Ray and dedicated to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). No third-party model inputs. Run node samples/generate.mjs to reproduce the files. Legacy repeats A with IFC2X3 syntax. These are parser fixtures, not certified building designs.

## Independent validation

Using Python 3.12 from the repository root, install the validation tools in a virtual environment outside the checkout.

```sh
python3.12 -m venv /tmp/atlas-validator
/tmp/atlas-validator/bin/python -m pip install -r samples/requirements.txt
node samples/generate.mjs
git diff --exit-code -- public
/tmp/atlas-validator/bin/python samples/validate.py
```

The validator uses IfcOpenShell (LGPL-3.0-or-later) with pytest (MIT) for EXPRESS rules. Neither is bundled in the browser app. It checks the original STEP text through the file-path API, evaluates schema and EXPRESS constraints and requires a nonempty mesh for each expected element. This catches omitted trailing attributes even when a tolerant reader can display the model. IFC4 adds PredefinedType to walls, columns, beams and members. Doors and windows need three more fields after height and width. Slabs require a PredefinedType slot in both schemas. An unset optional attribute still needs a dollar-sign placeholder.
