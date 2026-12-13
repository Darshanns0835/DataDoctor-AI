import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.neighbors import LocalOutlierFactor
from sklearn.cluster import DBSCAN, KMeans
from sklearn.svm import OneClassSVM
from sklearn.preprocessing import StandardScaler
from threadpoolctl import threadpool_limits


def advanced(df, method):
    frame = df.select_dtypes("number").dropna(axis=1, how="all").iloc[:2000, :25]
    if len(frame) < 8 or not frame.shape[1]:
        raise ValueError()
    if method == "Forecast":
        series = frame.iloc[:, 0].dropna().to_numpy()
        if len(series) < 8:
            raise ValueError()
        errors = np.abs(np.diff(series))
        return dict(
            nextValue=float(series[-1]),
            rollingMAE=float(errors.mean()),
            column=frame.columns[0],
        )
    models = {
        "Isolation Forest": IsolationForest(n_estimators=50, random_state=42, n_jobs=1),
        "LOF": LocalOutlierFactor(n_neighbors=min(15, len(frame) - 1)),
        "DBSCAN": DBSCAN(eps=0.6, min_samples=5, n_jobs=1),
        "One-Class SVM": OneClassSVM(nu=0.05),
        "KMeans": KMeans(n_clusters=3, n_init=3, random_state=42),
    }
    with threadpool_limits(limits=1):
        matrix = StandardScaler().fit_transform(frame.fillna(frame.median()))
        labels = models[method].fit_predict(matrix)
    ids = frame.index[labels == -1] + 1
    return dict(
        rows=len(frame),
        flagged=len(ids),
        firstRows=ids[:30].tolist(),
        counts={str(i): int((labels == i).sum()) for i in np.unique(labels)},
    )


def explore(df, options):
    from scipy.stats import pearsonr, spearmanr
    import pandas as pd

    x, y = options["x"], options["y"]
    if options.get("query"):
        df = df[
            df[x].astype(str).str.contains(options["query"], regex=False, case=False)
        ]
    if df.empty:
        return dict(count=0)
    result = dict(count=len(df))
    if x == y:
        return result
    if options.get("dates"):
        dates = pd.to_datetime(df[x], errors="coerce", utc=True).dt.strftime("%Y-%m-%d")
        series = pd.to_numeric(df[y], errors="coerce").groupby(dates).mean().dropna()
        result["dates"] = [[k, float(v)] for k, v in series.iloc[:365].items()]
        return result
    subset = (
        df[[x, y]]
        .apply(pd.to_numeric, errors="coerce")
        .replace([np.inf, -np.inf], np.nan)
        .dropna()
    )
    if len(subset) < 3 or subset.nunique().min() < 2:
        return result
    result["pairs"] = len(subset)
    result["points"] = subset.iloc[:500].values.tolist()
    result["tests"] = []
    for name, fn in [("Pearson", pearsonr), ("Spearman", spearmanr)]:
        r, p = fn(subset[x], subset[y])
        if np.isfinite(r) and np.isfinite(p):
            result["tests"].append(
                dict(method=name, coefficient=float(r), pValue=float(p))
            )
    return result
