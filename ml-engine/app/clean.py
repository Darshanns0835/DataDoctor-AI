import numpy as np
import pandas as pd
from .data import describe


def numeric(s):
    return pd.api.types.is_numeric_dtype(s) and not pd.api.types.is_bool_dtype(s)


def flags(s):
    x = s.astype(float)
    a, b = x.quantile([0.25, 0.75])
    delta = (x - x.median()).abs()
    return {
        "IQR": (x < a - 1.5 * (b - a)) | (x > b + 1.5 * (b - a)),
        "Z": (x - x.mean()).abs() > 3 * x.std(),
        "MAD": (
            delta > 3.5 * delta.median() / 0.6745
            if delta.median() > 0
            else x.isna() & False
        ),
    }


def profile(df):
    fields = []
    for col, s in df.items():
        item = dict(
            column=col,
            type=str(s.dtype),
            missing=int(s.isna().sum()),
            distinct=int(s.nunique()),
        )
        if numeric(s) and s.count():
            item.update(
                q1=float(s.quantile(0.25)),
                q3=float(s.quantile(0.75)),
                mean=float(s.mean()),
                median=float(s.median()),
                low=float(s.min()),
                high=float(s.max()),
                **{k: int(mask.sum()) for k, mask in flags(s).items()}
            )
            item["suggestion"] = (
                "median" if item["IQR"] or abs(s.skew()) > 0.7 else "mean"
            )
        else:
            text = s.astype("string")
            item.update(
                spaces=int((text != text.str.strip()).sum()),
                variants=int(text.nunique() - text.str.strip().str.lower().nunique()),
                suggestion="mode" if s.count() else "drop rows",
            )
        if item["missing"] and s.count():
            from .data import rows

            method = item["suggestion"]
            v = s.mode().iloc[0] if method == "mode" else getattr(s, method)()
            item["replacement"] = rows(pd.DataFrame({"value": [v]}))[0]["value"]
        if "spaces" in item:
            item["normalized"] = int((text != text.str.strip().str.lower()).sum())
        fields.append(item)
    duplicates = int(df.duplicated().sum())
    missing = int(df.isna().sum().sum())
    charts = []
    for _, s in df.items():
        counts = (
            pd.cut(s, 10).value_counts(sort=False)
            if numeric(s) and s.count()
            else s.value_counts().head(10)
        )
        charts.append(
            [dict(label=str(k)[:48], count=int(v)) for k, v in counts.items()]
        )
    corr = df.select_dtypes("number").corr()
    pairs = [
        dict(first=a, second=b, correlation=round(float(corr.loc[a, b]), 3))
        for i, a in enumerate(corr)
        for b in corr.columns[:i]
        if pd.notna(corr.loc[a, b])
    ]
    return dict(
        **describe(df),
        charts=charts,
        heatmap=dict(
            columns=list(corr.columns[:15]),
            values=[
                [None if pd.isna(v) else round(float(v), 3) for v in row]
                for row in corr.iloc[:15, :15].values
            ],
        ),
        pairs=sorted(pairs, key=lambda p: -abs(p["correlation"]))[:10],
        fields=fields,
        duplicates=duplicates,
        missing=missing,
        quality=round(100 * (1 - missing / df.size) * (1 - duplicates / len(df)), 1)
    )


def apply(df, change):
    c, m = change["column"], change["method"]
    out = df.copy()
    s = df[c]
    if m == "deduplicate":
        out = df.drop_duplicates()
    elif m == "drop rows":
        out = df.dropna(subset=[c])
    elif m == "normalize":
        out[c] = s.astype("string").str.strip().str.lower()
    elif m in ("median", "mean", "mode"):
        v = s.mode().iloc[0] if m == "mode" else getattr(s, m)()
        if pd.isna(v):
            raise ValueError()
        out[c] = s.fillna(v)
    elif m == "cap IQR":
        a, b = s.quantile([0.25, 0.75])
        out[c] = s.clip(a - 1.5 * (b - a), b + 1.5 * (b - a))
    else:
        raise ValueError()
    if out.empty:
        raise ValueError()
    changed = ~(
        s.eq(out[c].reindex(df.index)).fillna(False)
        | (s.isna() & out[c].reindex(df.index).isna())
    ) | ~df.index.isin(out.index)
    return out, [int(i) + 1 for i in df.index[changed]]


def preview(df, actions, offset=0, limit=10):
    """Replay immutable proposals, page distinct original row IDs, and retain action provenance."""
    from .data import rows

    if limit not in (10, 25, 50) or offset < 0 or not 1 <= len(actions) <= 50:
        raise ValueError()
    result = df
    masks = {}
    for bit, action in enumerate(actions):
        result, ids = apply(result, action)
        for row in ids:
            masks[row] = masks.get(row, 0) | (1 << bit)
    ids = sorted(masks)
    page = ids[offset : offset + limit]
    changes = []
    for number in page:
        idx = number - 1
        removed = idx not in result.index
        relevant = [a for i, a in enumerate(actions) if masks[number] & (1 << i)]
        names = list(dict.fromkeys(a["column"] for a in relevant))
        if removed:
            names = list(df.columns)
        before = rows(df.loc[[idx], names])[0]
        after = {} if removed else rows(result.loc[[idx], names])[0]
        changes.append(
            dict(
                row=number,
                before=before,
                after=after,
                removed=removed,
                methods=[a["method"] for a in relevant],
            )
        )
    return dict(
        affected=len(ids),
        examples=page,
        changes=changes,
        after=profile(result),
        offset=offset,
        limit=limit,
    )
