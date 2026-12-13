"""Audit the installed distribution versions using an ephemeral uv script."""

from importlib.metadata import distributions
from tempfile import TemporaryDirectory
from pathlib import Path
import json
import subprocess

pins = sorted({d.name + "==" + d.version for d in distributions()})
with TemporaryDirectory() as folder:
    target = Path(folder) / "inventory.py"
    target.write_text(
        '# /// script\n# requires-python = "==3.12.*"\n# dependencies = '
        + json.dumps(pins)
        + "\n# ///\n"
    )
    raise SystemExit(
        subprocess.call(
            ["uv", "audit", "--script", str(target), "--no-python-downloads"]
        )
    )
