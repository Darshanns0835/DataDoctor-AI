import base64
from .clean import apply, profile
from .data import parse, describe


def run(action, raw, options, history):
    if action == "demo":
        from .demo import sample

        return sample(options["seed"])
    if action == "predict":
        from .export import predict
        import io, joblib

        return predict(
            joblib.load(io.BytesIO(raw)),
            options["report"],
            options["items"],
            details=True,
        )
    if action == "export":
        from .export import bundle, outputs

        if options.get("part") in ("experiment.ipynb", "train_model.py", "config.json"):
            import io, zipfile

            with zipfile.ZipFile(
                io.BytesIO(base64.b64decode(bundle(raw, options, history)))
            ) as archive:
                return dict(content=archive.read(options["part"]).decode())
        if options.get("part"):
            return dict(content=outputs(raw, options, history)[options["part"]])
        return dict(zip=bundle(raw, options, history))
    df = parse(options["name"], raw, options.get("sheet", 0))
    if action == "finalize":
        from .training import finalize
        import io, joblib

        fitted, report = finalize(df, options["result"], options["index"])
        buf = io.BytesIO()
        joblib.dump(fitted, buf, compress=3)
        return dict(report=report, model=base64.b64encode(buf.getvalue()).decode())
    if action == "recommend":
        from .training import options as recommend

        return recommend(df, options["config"])
    for change in history:
        df, _ = apply(df, change)
    if action == "page":
        from .data import rows

        col = options.get("sort")
        if options.get("query"):
            query = options["query"]
            df = df[
                df.astype(str)
                .apply(lambda s: s.str.contains(query, case=False, regex=False))
                .any(axis=1)
            ]
        if col in df:
            df = df.sort_values(col, ascending=not options.get("desc"))
        offset = options["offset"]
        return dict(count=len(df), rows=rows(df.iloc[offset : offset + 20]))
    if action == "explore":
        from .advanced import explore

        return explore(df, options)
    if action == "advanced":
        from .advanced import advanced

        return advanced(df, options["method"])
    if action == "preview":
        from .clean import preview

        return preview(
            df,
            options.get("changes") or [options["change"]],
            options.get("offset", 0),
            options.get("limit", 10),
        )
    if action == "inspect":
        return profile(df)
    raise ValueError("Unknown action")
