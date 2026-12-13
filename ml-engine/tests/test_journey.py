"""In-process HTTP contract plus the real worker. Requires no local listener."""

import base64, json, subprocess, sys
from pathlib import Path
from fastapi.testclient import TestClient
from app.main import app
import pytest


@pytest.mark.parametrize(
    "seed,target,task", [(0, "renewed", "classification"), (1, "sales", "regression")]
)
def test_journey(monkeypatch, seed, target, task):
    monkeypatch.setenv("ML_SECRET", "x" * 64)
    client = TestClient(app, headers={"x-internal": "x" * 64})

    def call(action, options, payload=b"", history=None):
        response = client.post(
            "/run",
            json=dict(
                action=action,
                options=options,
                raw=base64.b64encode(payload).decode(),
                history=history or [],
            ),
        )
        assert response.status_code == 200, response.text
        return response.json()

    raw = call("demo", dict(seed=seed))["csv"].encode()
    meta = dict(name="sample.csv", sheet=0)
    summary = call("inspect", meta, raw)
    assert summary["missing"] == 1
    change = dict(column="visits", method="median")
    preview = call("preview", dict(**meta, change=change), raw)
    assert preview["after"] == call("inspect", meta, raw, [change])
    config = dict(
        target=target,
        task=task,
        group="",
        time="",
        text="",
        exclude=[],
        fill="median",
        scale=True,
        select=False,
        balance=False,
        interactions=False,
        models=["Linear"],
        search="grid",
    )
    rec = call("recommend", dict(**meta, config=config), raw)
    config["models"] = [m["model"] for m in rec["top"]]
    payload = dict(**meta, config=config, raw=base64.b64encode(raw).decode())
    worker = Path(__file__).resolve().parents[1] / "worker.py"
    lines = subprocess.check_output(
        [sys.executable, str(worker)], input=json.dumps(payload), text=True, timeout=120
    ).splitlines()
    result = json.loads(lines[-1])
    assert json.loads(lines[-2]) == dict(done=30, total=30)
    final = call("finalize", dict(**meta, result=result, index=0), raw)
    report = final["report"]
    values = call(
        "predict",
        dict(report=report, items=[report["example"]] * 2),
        base64.b64decode(final["model"]),
    )
    assert len(values["values"]) == 2
    assert ("probabilities" in values) == (seed == 0)
    if seed == 0:
        matrix = report['matrix']
        recalls = [row[i]/sum(row) for i,row in enumerate(matrix) if sum(row)]
        assert report['balanced'] == pytest.approx(sum(recalls)/len(recalls))
    print(task, result["board"][0], report["test"])
