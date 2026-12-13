"""Opt-in local HTTP validation with the supplied synthetic CSV. No raw rows logged."""

from pathlib import Path
import sys, uuid, time, io, zipfile
import httpx

raw = Path(sys.argv[1]).read_bytes()
origin = "http://127.0.0.1:5174"
with httpx.Client(
    base_url=origin + "/api/", headers={"origin": origin}, timeout=120
) as client:

    def call(path, body=None, **kwargs):
        response = (
            client.post(path, json=body, **kwargs)
            if body is not None or kwargs
            else client.get(path)
        )
        response.raise_for_status()
        return response.json()

    auth = dict(email=uuid.uuid4().hex + "@example.org", password=uuid.uuid4().hex)
    client.headers["x-csrf"] = call("register", auth)["csrf"]
    root = (
        "projects/"
        + call("projects", dict(name="Synthetic churn validation"))["_id"]
        + "/"
    )
    try:
        project = call(root + "upload", files={"file": ("churn.csv", raw, "text/csv")})
        d = project["state"]["summary"]
        print(
            "Rows, missing cells, duplicate rows, IQR flags",
            d["count"],
            d["missing"],
            d["duplicates"],
            sum(f.get("IQR", 0) for f in d["fields"]),
        )
        assert d["missing"] and d["duplicates"]
        gap = next(
            f
            for f in d["fields"]
            if f["missing"] and f["column"] not in ["customer_id", "churn"]
        )
        for change in [
            dict(method="deduplicate", column="customer_id"),
            dict(method=gap["suggestion"], column=gap["column"]),
        ]:
            params = dict(change=change, revision=project["__v"])
            preview = call(root + "clean", dict(mode="preview", **params))
            assert call(root)["__v"] == project["__v"]
            project = call(root + "clean", dict(mode="approve", **params))
            assert preview["after"] == project["state"]["summary"]
            assert (
                client.post(
                    root + "clean", json=dict(mode="approve", **params)
                ).status_code
                == 409
            )
        eda = call(
            root + "explore", dict(x="age", y="monthly_charges", dates=False, query="")
        )
        assert len(eda["tests"]) == 2
        config = dict(
            target="churn",
            task="classification",
            exclude=["customer_id"],
            group="",
            time="",
            text="",
            fill="median",
            scale=True,
            balance=False,
            select=False,
            interactions=False,
            models=["Linear"],
            search="grid",
        )
        rec = call(root + "recommend", config)
        assert "customer_id" not in rec["inputs"]
        config["models"] = [m["model"] for m in rec["top"]]
        job = call(root + "train", config)
        for _ in range(150):
            status = next(
                j["data"] for j in call(root + "jobs") if j["_id"] == job["_id"]
            )
            if status["status"] not in ("running", "queued"):
                break
            time.sleep(1)
        assert status["status"] == "done", status["status"]
        eid = status["experiment"]
        result = call(root + "finalize", dict(id=eid, index=0))["data"]
        report = result["report"]
        assert "customer_id" not in report["features"]
        print("EDA pairs, train, test", eda["pairs"], rec["training"], rec["reserved"])
        print(
            result["board"][0],
            {k: report.get(k) for k in ("test", "balanced", "auc", "ap")},
        )
        for count in (1, 2):
            assert (
                len(
                    call(
                        root + "predict",
                        dict(id=eid, items=[report["example"]] * count),
                    )["values"]
                )
                == count
            )
        assert client.get(root + "original").content == raw
        archive = client.get(root + "download/" + eid + "/project.zip")
        archive.raise_for_status()
        with zipfile.ZipFile(io.BytesIO(archive.content)) as z:
            assert z.testzip() is None and z.read("original") == raw
            assert {
                "model.joblib",
                "train_model.py",
                "config.json",
                "experiment.ipynb",
            } <= set(z.namelist())
        print("Predictions, original bytes and ZIP integrity passed")
    finally:
        call("logout", {})
