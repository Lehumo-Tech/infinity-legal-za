#!/usr/bin/env python3
"""
QA systemic fix patcher: replace unguarded `const body = await request.json();`
with the parseJsonBody helper (400 on malformed JSON instead of 500).

Handles:
  - the standard pattern `const body = await request.json();`
  - adding parseJsonBody to an existing `from '@/lib/middleware'` import
  - inserting a fresh import when none exists
Prints a per-file report; does NOT touch files that already parse defensively.
"""
import re
import subprocess
import sys

FILES = subprocess.run(
    ["rg", "-l", r"const body = await request\.json\(\);", "src/app/api", "--glob", "*.ts"],
    capture_output=True, text=True,
).stdout.split()

PATTERN = re.compile(r"( *)const body = await request\.json\(\);")
IMPORT_RE = re.compile(r"import \{([^}]*)\} from '@/lib/middleware';")

patched = []
skipped = []
for path in FILES:
    src = open(path).read()
    m = PATTERN.search(src)
    if not m:
        skipped.append((path, "pattern not found"))
        continue
    indent = m.group(1)
    replacement = (
        f"{indent}const parsed = await parseJsonBody(request);\n"
        f"{indent}if (!parsed.ok) return parsed.error;\n"
        f"{indent}const body = parsed.data;"
    )
    new_src = PATTERN.sub(replacement, src, count=1)

    # Add import
    imp = IMPORT_RE.search(new_src)
    if imp:
        names = [n.strip() for n in imp.group(1).split(',')]
        if 'parseJsonBody' not in names:
            names.append('parseJsonBody')
            names = sorted(set(names))
            new_src = IMPORT_RE.sub(
                "import { " + ", ".join(names) + " } from '@/lib/middleware';", new_src, count=1)
    else:
        # insert after last import line
        lines = new_src.split('\n')
        last_import = max(i for i, l in enumerate(lines) if l.startswith('import '))
        lines.insert(last_import + 1, "import { parseJsonBody } from '@/lib/middleware';")
        new_src = '\n'.join(lines)

    open(path, 'w').write(new_src)
    patched.append(path)

print(f"patched {len(patched)} files:")
for p in patched:
    print("  ", p)
if skipped:
    print("skipped:", skipped)
