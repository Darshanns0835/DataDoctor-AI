import json, zipfile, io, base64, subprocess, sys
from app.demo import sample
from app.service import run
from app.data import parse
from app.training import search
from app.export import bundle


def test_replay(tmp_path):
    for i, (task, target) in enumerate(
        [("classification", "renewed"), ("regression", "sales")]
    ):
        raw = sample(i)["csv"].encode()
        result = search(
            parse("a.csv", raw, 0), dict(task=task, target=target, models=["Linear"])
        )
        result["lock"] = 0
        opts = dict(name="a.csv", sheet=0, result=result, index=0)
        final = run("finalize", raw, opts, [])
        result["report"] = final["report"]
        opts["model"] = final["model"]
        pred = run(
            "predict",
            base64.b64decode(final["model"]),
            dict(report=final["report"], items=[final["report"]["example"]]),
            [],
        )
        with zipfile.ZipFile(io.BytesIO(base64.b64decode(bundle(raw, opts, [])))) as z:
            assert z.testzip() is None
            notebook = json.loads(z.read("experiment.ipynb"))
            assert notebook["nbformat"] == 4
            assert [cell["source"] for cell in notebook["cells"]] == [
                ["%run train_model.py"],
                ["%run predict.py"],
            ]
            z.extractall(tmp_path)
            assert {
                "cleaned.csv",
                "original",
                "experiment.ipynb",
                "model.joblib",
                "report.html",
                "decisions.json",
            } <= set(z.namelist())
            assert z.read("model.joblib") == base64.b64decode(final["model"])

        def replay(file):
            return subprocess.check_output(
                [sys.executable, file], cwd=tmp_path, text=True
            )

        assert float(replay("train_model.py")) == final["report"]["test"]
        assert json.loads(replay("predict.py")) == pred["values"]
