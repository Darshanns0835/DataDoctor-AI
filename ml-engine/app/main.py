import os, secrets
from fastapi import Depends, FastAPI, Header, HTTPException


def authenticate(x_internal: str = Header("")):
    key = os.getenv("ML_SECRET", "")
    if len(key) < 32 or not secrets.compare_digest(key.encode(), x_internal.encode()):
        raise HTTPException(403)


app = FastAPI(
    dependencies=[Depends(authenticate)],
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)


@app.get("/health")
def health():
    return {"ready": True}


from .service import run
from base64 import b64decode


@app.post("/run")
def process(body: dict):
    try:
        if "projectId" in body:
            from pathlib import Path
            from uuid import UUID
            import re

            project = body["projectId"]
            if not re.fullmatch("[0-9a-f]{24}", project):
                raise ValueError()
            folder = Path(os.getenv("DATA_DIR", "private-data")).resolve() / project
            path = folder / str(UUID(body["fileId"]))
            if path.stat().st_size > 20_000_000:
                raise ValueError()
            if body.get("zipId"):
                from .export import bundle

                archive = folder / str(UUID(body["zipId"]))
                source = folder / str(UUID(body["sourceId"]))
                bundle(
                    path.read_bytes(), body["options"], body["history"], archive, source
                )
                return dict(ready=True)
            return run(
                body["action"], path.read_bytes(), body["options"], body["history"]
            )
        if "token" in body:
            from pathlib import Path
            from uuid import UUID
            import csv, zipfile
            from .data import ingest

            token = str(UUID(body["token"]))
            path = (
                Path(os.getenv("DATA_DIR", "private-data")).resolve()
                / "incoming"
                / token
            )
            if body.get("working"):
                if body.get("subset"):
                    path = path.with_suffix(".work")
                return run("inspect", path.read_bytes(), body["options"], [])
            try:
                return ingest(path, body["options"], body["action"] == "sheets")
            except Exception as err:
                raise ValueError() from err
        return run(
            body["action"],
            b64decode(body["raw"], validate=True),
            body["options"],
            body["history"],
        )
    except (ValueError, KeyError, TypeError, IndexError) as e:
        raise HTTPException(422, "Invalid dataset or options") from e
