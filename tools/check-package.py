"""Checks that a module zip contains every file module.json needs to install and load.

Usage: python3 tools/check-package.py module.zip
Fails when an esmodule, style, language file or compendium folder named in the manifest is missing from the zip,
or when the zip's module.json does not match the one in the repository.
"""
import json
import sys
import zipfile


def main(path):
    manifest = json.load(open("module.json", encoding="utf-8"))
    with zipfile.ZipFile(path) as z:
        names = set(z.namelist())
        packed = json.loads(z.read("module.json"))
    missing = []
    for key in ("esmodules", "scripts", "styles"):
        missing += [f for f in manifest.get(key, []) if f not in names]
    missing += [l["path"] for l in manifest.get("languages", []) if l.get("path") not in names]
    for p in manifest.get("packs", []):
        folder = p["path"].rstrip("/") + "/"
        if not any(n.startswith(folder) for n in names):
            missing.append(folder)
    errors = [f"missing in zip: {m}" for m in missing]
    if packed.get("version") != manifest.get("version"):
        errors.append(f"zip module.json version {packed.get('version')} != {manifest.get('version')}")
    if packed.get("download") != manifest.get("download"):
        errors.append("zip module.json download URL differs from the repository")
    for e in errors:
        print("ERROR", e)
    print(json.dumps({"files": len(names), "checked": len(manifest.get("esmodules", [])) + len(manifest.get("styles", []))
                      + len(manifest.get("languages", [])) + len(manifest.get("packs", [])), "errors": len(errors)}))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "module.zip"))
