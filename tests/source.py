"""One-off verification against pdftotext -layout output from Krebs (2021)."""
from pathlib import Path
import json
import re
import subprocess
import sys

if not __debug__:
    raise RuntimeError("Assertions must be enabled")
section = Path(sys.argv[1]).read_text().split("TABLE 2.2 Mark-recapture")[1]
rows = re.findall(r"^ *June +(\d+) +(\d+) +(\d+) +([\d-]+) +(\d+) *$",section,re.M)
assert len(rows) == 14
report = json.loads(subprocess.check_output(["node","cli.mjs"]))
for i, (date, c, r, marks, live) in enumerate(rows):
    assert int(date) == 2+i
    # Final day's new marks are not reported. Deaths from footnote c.
    d = {12:2,14:1}.get(int(date),0)
    assert [int(c),int(r),d] == report["rows"][i]
    assert int(live) == report["series"][i]["marked"]
    if marks != "-":
        assert int(marks) == int(c)-int(r)-d
assert '447.5 sunfish' in section and report['schnabel']==447.5
print("14 dates, catches, recaptures, surviving marks and pooled estimate agree")
