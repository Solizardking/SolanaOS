"""Preserve the legacy broad credential scan; emit only locations.

Exceptions are reviewed file-blob/line pairs. Any edit to an approved file
invalidates the exceptions until reviewed again. TruffleHog remains independent.
"""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
SUFFIXES = {".go", ".ts", ".js", ".json", ".yaml", ".yml"}
PATTERN = re.compile(rb"sk-or-v1-|hch-v3-|AKIA[0-9A-Z]{16}")

def git_blob(data):
    return hashlib.sha1(b"blob " + str(len(data)).encode("ascii") + b"\0" + data).hexdigest()

def findings(path, data, approvals):
    approval = approvals.get(path, {})
    reviewed = set(approval.get("lines", [])) if approval.get("blob") == git_blob(data) else set()
    return [number for number, line in enumerate(data.splitlines(), 1)
            if PATTERN.search(line) and number not in reviewed]

def main():
    approvals = json.loads((ROOT / "scripts/credential-scan-reviewed.json").read_text())
    tracked = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).split(b"\0")
    count = 0
    for raw in tracked:
        if not raw:
            continue
        path = raw.decode("utf-8")
        rel = Path(path)
        if rel.suffix not in SUFFIXES or "node_modules" in rel.parts:
            continue
        target = ROOT / rel
        if target.is_symlink() or not target.is_file():
            print("Cannot scan tracked source:", path, file=sys.stderr)
            return 1
        for number in findings(path, target.read_bytes(), approvals):
            print(f"Potential credential: {path}:{number}")
            count += 1
    print(f"Credential scan: {count} unreviewed match(es)")
    return int(count != 0)

if __name__ == "__main__":
    raise SystemExit(main())
