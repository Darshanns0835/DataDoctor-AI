import io, json, zipfile, base64
from pathlib import Path
import pandas as pd
import joblib
import html


def outputs(raw, options, history):
    from .data import parse
    from .clean import apply

    df = parse(options["name"], raw, options["sheet"])
    for change in history:
        df, _ = apply(df, change)

    def safe(v):
        if isinstance(v, str) and v.lstrip().startswith(("=", "+", "-", "@")):
            return "'" + v
        return v

    df = df.map(safe)
    df.columns = [safe(c) for c in df.columns]
    report = options["result"]["report"]
    page = (
        '<!doctype html><meta charset="utf-8"><title>DataDoctor report</title><h1>DataDoctor AI</h1><pre>'
        + html.escape(json.dumps(report, indent=2))
        + "</pre>"
    )
    return {"cleaned.csv": df.to_csv(index=False), "report.html": page}


def predict(model, report, items, details=False):
    fields = report["features"]
    if not isinstance(items, list) or not 1 <= len(items) <= 1000:
        raise ValueError()
    for item in items:
        if (
            not isinstance(item, dict)
            or set(item) != set(fields)
            or any(isinstance(v, (dict, list)) for v in item.values())
        ):
            raise ValueError()
    df = pd.DataFrame(items, columns=fields).fillna(float("nan"))
    for col in report["numbers"]:
        df[col] = pd.to_numeric(df[col])
    values = model.predict(df).tolist()
    if not details:
        return values
    result = dict(values=values)
    if hasattr(model, "predict_proba"):
        result["probabilities"] = model.predict_proba(df).max(axis=1).tolist()
    return result


TRAIN = """from pathlib import Path
import json,joblib
from data import parse
from training import finalize
root=Path(__file__).resolve().parent
config=json.loads((root/'config.json').read_text())
working=root/'working'
df=parse(config['name'],(working if working.exists() else root/'original').read_bytes(),config['sheet'])
result=config['result']
model,metrics=finalize(df,result,result['lock'])
joblib.dump(model,root/'retrained.joblib')
(root/'metrics.json').write_text(json.dumps(metrics))
print(metrics['test'])
"""
PREDICT = """from pathlib import Path
import json,joblib
from prediction import predict
root=Path(__file__).resolve().parent
model=joblib.load(root/'retrained.joblib')
report=json.loads((root/'metrics.json').read_text())
items=json.loads((root/'inputs.json').read_text())
print(json.dumps(predict(model,report,items)))
"""


def bundle(raw, options, history, destination=None, source=None):
    import inspect

    root = Path(__file__).parent
    config = {k: options[k] for k in ("name", "sheet", "result")}
    report = config["result"]["report"]
    buf = destination or io.BytesIO()
    with zipfile.ZipFile(buf, "x" if destination else "w", zipfile.ZIP_DEFLATED) as z:
        for name, content in outputs(raw, options, history).items():
            z.writestr(name, content)
        if options.get("model"):
            z.writestr("model.joblib", base64.b64decode(options["model"]))
        z.writestr("experiments.json", json.dumps(options.get("experiments", [])))
        z.writestr("decisions.json", json.dumps(options.get("decisions", [])))
        for filename in ["training.py", "data.py"]:
            z.write(root / filename, filename)
        z.write(root.parent / "requirements.txt", "requirements.txt")
        if source:
            z.write(source, "original")
            z.writestr("working", raw)
        else:
            z.writestr("original", raw)
        z.writestr("history.json", json.dumps(history))
        z.writestr("config.json", json.dumps(config))
        z.writestr("inputs.json", json.dumps([report["example"]]))
        z.writestr("train_model.py", TRAIN)
        z.writestr(
            "prediction.py", "import pandas as pd\n" + inspect.getsource(predict)
        )
        z.writestr("predict.py", PREDICT)
        cells = [
            dict(
                cell_type="code",
                execution_count=None,
                metadata={},
                outputs=[],
                source=[f"%run {file}"],
            )
            for file in ["train_model.py", "predict.py"]
        ]
        z.writestr(
            "experiment.ipynb",
            json.dumps(dict(nbformat=4, nbformat_minor=4, metadata={}, cells=cells)),
        )
        z.writestr(
            "README.md",
            "# Experiment replay\nUse Python 3.12 in an isolated environment. Run pip install -r requirements.txt, then python train_model.py and python predict.py from this folder. Edit inputs.json for new predictions. Keep the original data private. Never load untrusted joblib files.",
        )
    if not destination:
        return base64.b64encode(buf.getvalue()).decode()
