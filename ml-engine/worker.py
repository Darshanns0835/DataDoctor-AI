import sys, json, resource, base64
from pathlib import Path
from app.data import parse
from app.training import search

resource.setrlimit(resource.RLIMIT_CPU, (100, 110))
body = json.load(sys.stdin)
df = parse(
    body["name"],
    (
        Path(body["path"]).read_bytes()
        if "path" in body
        else base64.b64decode(body["raw"])
    ),
    body["sheet"],
)


def progress(done, total):
    print(json.dumps(dict(done=done, total=total)), flush=True)


def live(done, total, board):
    print(json.dumps(dict(done=done, total=total, boardSoFar=board)), flush=True)


print(
    json.dumps(
        search(df, body["config"], progress, live if body.get("live") else None),
        allow_nan=False,
    )
)
