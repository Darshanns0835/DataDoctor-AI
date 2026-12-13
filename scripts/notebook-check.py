"""Optional Jupyter check. Only execute new local synthetic exports in disposable folders."""

from pathlib import Path
import base64, tempfile, json, io, zipfile, subprocess, sys, math
import nbformat
from nbclient import NotebookClient

fixture = """
import json,base64,sys
from app.demo import sample
from app.data import parse
from app.training import search
from app.service import run
from app.export import bundle
i=int(sys.argv[1])
task,target=[('classification','renewed'),('regression','sales')][i]
raw=sample(i)['csv'].encode()
result=search(parse('demo.csv',raw,0),dict(task=task,target=target,models=['Linear']))
result['lock']=0
opts=dict(name='demo.csv',sheet=0,result=result,index=0)
final=run('finalize',raw,opts,[])
result['report']=final['report']
opts['model']=final['model']
print(bundle(raw,opts,[]))
"""
for i in range(2):
    generated = subprocess.check_output(
        ["conda", "run", "-n", "datadoctor", "python", "-c", fixture, str(i)],
        cwd="ml-engine",
    )
    with tempfile.TemporaryDirectory() as folder:
        root = Path(folder)
        with zipfile.ZipFile(io.BytesIO(base64.b64decode(generated))) as archive:
            assert archive.testzip() is None
            archive.extractall(root)
        notebook = nbformat.read(root / "experiment.ipynb", as_version=4)
        nbformat.validate(notebook)
        expected = json.loads((root / "config.json").read_text())["result"]["report"][
            "test"
        ]
        NotebookClient(notebook, kernel_name="python3", timeout=120).execute(cwd=folder)
        actual = json.loads((root / "metrics.json").read_text())["test"]
        print(i, expected, actual, [cell.execution_count for cell in notebook.cells])
        assert math.isclose(actual, expected, rel_tol=0, abs_tol=1e-8)
