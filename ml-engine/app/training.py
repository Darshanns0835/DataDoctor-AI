import numpy as np
import pandas as pd
from sklearn.model_selection import GroupShuffleSplit, GroupKFold, TimeSeriesSplit
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler, PolynomialFeatures
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.feature_selection import SelectPercentile, f_classif, f_regression
from sklearn.impute import SimpleImputer


def split(df, c):
    target = c["target"]
    task = c["task"]
    group = c.get("group")
    time = c.get("time")
    if (
        group
        and time
        or target in (time, group)
        or task not in ("classification", "regression")
    ):
        raise ValueError()
    df = df.dropna(subset=[target]).copy()
    if time:
        df = df.sort_values(time)
    y = df[target]
    x = df.drop(columns=[target, *c.get("exclude", []), *filter(bool, [group, time])])
    if (
        len(x) < 20
        or not x.shape[1]
        or y.nunique() < 2
        or (task == "classification" and y.nunique() > 30)
    ):
        raise ValueError()
    if task == "regression":
        y = pd.to_numeric(y)
    hashes = pd.util.hash_pandas_object(x, index=False)
    groups = df[group] if group else hashes
    if groups.isna().any() or group and groups.groupby(hashes).nunique().max() > 1:
        raise ValueError()
    if time:
        if df[time].isna().any():
            raise ValueError()
        times = df[time].unique()
        cut = int(len(times) * 0.8)

        def indices(values):
            return np.flatnonzero(df[time].isin(values))

        train, test = indices(times[:cut]), indices(times[cut:])
        folds = [
            (indices(times[a]), indices(times[b]))
            for a, b in TimeSeriesSplit(c.get("folds", 3)).split(times[:cut])
        ]
    else:
        train, test = next(
            GroupShuffleSplit(
                n_splits=1, test_size=0.2, random_state=c.get("seed", 42)
            ).split(x, y, groups)
        )
        folds = [
            (train[a], train[b])
            for a, b in GroupKFold(c.get("folds", 3)).split(
                train, groups=groups.iloc[train]
            )
        ]
    for a, b in [(train, test), *folds]:
        if (
            len(b) < 2
            or set(hashes.iloc[a]) & set(hashes.iloc[b])
            or y.iloc[a].nunique() < 2
        ):
            raise ValueError()
        if task == "classification" and not set(y.iloc[b]) <= set(y.iloc[a]):
            raise ValueError()
    return x, y, train, test, folds


def prepare(x, c):
    nums = list(x.select_dtypes("number"))
    text = c.get("text")
    cats = [col for col in x if col not in nums and col != text]
    steps = [SimpleImputer(strategy=c.get("fill", "median"), keep_empty_features=True)]
    if c.get("interactions") and len(nums) <= 12:
        steps.append(PolynomialFeatures(2, include_bias=False))
    if c.get("scale", True):
        steps.append(StandardScaler())
    transformers = [
        ("num", make_pipeline(*steps), nums),
        (
            "cat",
            make_pipeline(
                SimpleImputer(strategy="most_frequent"),
                OneHotEncoder(handle_unknown="ignore", max_categories=24),
            ),
            cats,
        ),
    ]
    if text:
        transformers.append(("text", TfidfVectorizer(max_features=300), text))
    pipeline = [ColumnTransformer(transformers)]
    if c.get("select"):
        pipeline.append(
            SelectPercentile(
                f_regression if c.get("task") == "regression" else f_classif,
                percentile=75,
            )
        )
    return make_pipeline(*pipeline)


def fit_rows(x, y, a, c):
    if c.get("balance") and c["task"] == "classification":
        groups = y.iloc[a].groupby(y.iloc[a]).indices
        rng = np.random.default_rng(c.get("seed", 42))
        a = np.concatenate(
            [a[rng.choice(v, max(map(len, groups.values())))] for v in groups.values()]
        )
    return x.iloc[a], y.iloc[a]


from sklearn.dummy import DummyClassifier, DummyRegressor
from sklearn.ensemble import (
    RandomForestClassifier,
    RandomForestRegressor,
    GradientBoostingClassifier,
    GradientBoostingRegressor,
)
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.tree import DecisionTreeClassifier, DecisionTreeRegressor
from sklearn.svm import LinearSVC, LinearSVR
from sklearn.neighbors import KNeighborsClassifier, KNeighborsRegressor
from sklearn.metrics import accuracy_score, mean_absolute_error


def options(df, c):
    x, y, a, b, folds = split(df, c)
    reasons = {
        "Linear": "Simple weighted effects",
        "Tree": "Easy to follow decisions",
        "Forest": "Combines trees to reduce noise",
        "Boost": "Corrects previous errors",
        "Neighbors": "Uses similar examples",
        "Margin": "Works with many features",
    }
    order = (
        ["Linear", "Tree", "Forest"] if len(a) < 100 else ["Forest", "Linear", "Boost"]
    )
    if x.shape[1] > 30:
        order = ["Linear", "Margin", "Forest"]
    # Preview uses only the first fold's fit partition. Never fit on holdout values.
    features, labels = fit_rows(x, y, folds[0][0], c)
    if c.get("text") and c["text"] not in features.select_dtypes(exclude="number"):
        raise ValueError("Choose a text input")
    if c.get("interactions") and len(features.select_dtypes("number").columns) > 12:
        raise ValueError("Too many numeric features for polynomial expansion")
    pipeline = prepare(features, c).fit(features, labels)
    names = pipeline.get_feature_names_out()
    return dict(
        inputs=list(features),
        dimensions=len(names),
        transformed=names[:50].tolist(),
        task=c["task"],
        folds=len(folds),
        top=[dict(model=k, reason=reasons[k]) for k in order],
        all=list(reasons),
        training=len(a),
        reserved=len(b),
    )


def estimator(c, name, v):
    clf = c["task"] == "classification"
    if name == "Baseline":
        return DummyClassifier(strategy="prior") if clf else DummyRegressor()
    if name == "Linear":
        return (
            LogisticRegression(C=v, max_iter=500, random_state=c.get("seed", 42))
            if clf
            else Ridge(alpha=v, solver="lsqr")
        )
    if name == "Neighbors":
        return (KNeighborsClassifier if clf else KNeighborsRegressor)(n_neighbors=v)
    if name == "Margin":
        return (LinearSVC if clf else LinearSVR)(C=v, random_state=c.get("seed", 42))
    cls = {
        "Tree": (DecisionTreeClassifier, DecisionTreeRegressor),
        "Forest": (RandomForestClassifier, RandomForestRegressor),
        "Boost": (GradientBoostingClassifier, GradientBoostingRegressor),
    }[name][int(not clf)]
    return cls(
        max_depth=v,
        random_state=c.get("seed", 42),
        **({} if name == "Tree" else {"n_estimators": 40})
    )


def model(x, y, a, c, name, v):
    features, labels = fit_rows(x, y, a, c)
    return make_pipeline(prepare(features, c), estimator(c, name, v)).fit(
        features, labels
    )


def search(df, c, progress=lambda *args: None, live=None):
    x, y, a, b, folds = split(df, c)
    score = accuracy_score if c["task"] == "classification" else mean_absolute_error
    board = []
    plans = []
    for name in ["Baseline", *dict.fromkeys(c["models"])]:
        vals = (
            [1]
            if name == "Baseline"
            else [1, 2, 3] if name in ("Neighbors", "Linear", "Margin") else [3, 5, 8]
        )
        if c.get("search") == "random" and len(vals) > 1:
            vals = (
                np.random.default_rng(c.get("seed", 42))
                .choice(vals, 2, replace=False)
                .tolist()
            )
        plans.extend((name, v) for v in vals)
    done = 0
    for name, v in plans:
        scores = []
        for tr, valid in folds:
            pred = model(x, y, tr, c, name, v).predict(x.iloc[valid])
            scores.append(float(score(y.iloc[valid], pred)))
            done += 1
            if live:
                live(done, len(plans) * len(folds), board)
            else:
                progress(done, len(plans) * len(folds))
        board.append(
            dict(
                model=name,
                value=v,
                validation=float(np.mean(scores)),
                spread=float(np.std(scores)),
                folds=scores,
            )
        )
    board.sort(
        key=lambda r: (
            (-1 if c["task"] == "classification" else 1) * r["validation"],
            r["spread"],
        )
    )
    return dict(
        board=board,
        config=c,
        seed=c.get("seed", 42),
        train=x.index[a].tolist(),
        holdout=x.index[b].tolist(),
        folds=[x.index[i].tolist() for _, i in folds],
    )


from sklearn.metrics import (
    classification_report,
    confusion_matrix,
    roc_curve,
    r2_score,
    root_mean_squared_error,
)


def finalize(df, result, index):
    c = result["config"]
    x, y, a, b, folds = split(df, c)
    if x.index[b].tolist() != result["holdout"]:
        raise ValueError()
    row = result["board"][index]
    fitted = model(x, y, a, c, row["model"], row["value"])
    truth = y.iloc[b]
    pred = fitted.predict(x.iloc[b])
    score = accuracy_score if c["task"] == "classification" else mean_absolute_error
    report = dict(
        training=float(score(y.iloc[a], fitted.predict(x.iloc[a]))),
        test=float(score(truth, pred)),
        selected=index,
        features=list(x),
        numbers=list(x.select_dtypes("number")),
        example=x.iloc[a].head(1).fillna(0).to_dict("records")[0],
    )
    if c["task"] == "classification":
        report.update(
            balanced=float(np.mean([
                np.mean(pred[truth.to_numpy()==label] == label)
                for label in truth.unique()
            ])),
            classes=fitted.classes_.tolist(),
            matrix=confusion_matrix(truth, pred, labels=fitted.classes_).tolist(),
            scores=classification_report(
                truth, pred, output_dict=True, zero_division=0
            ),
        )
        if len(fitted.classes_) == 2 and truth.nunique() == 2:
            prob = (
                fitted.predict_proba(x.iloc[b])[:, 1]
                if hasattr(fitted, "predict_proba")
                else fitted.decision_function(x.iloc[b])
            )
            fpr, tpr, _ = roc_curve(truth, prob, pos_label=fitted.classes_[1])
            from sklearn.metrics import roc_auc_score, average_precision_score

            binary = truth == fitted.classes_[1]
            report.update(
                auc=float(roc_auc_score(binary, prob)),
                ap=float(average_precision_score(binary, prob)),
            )
            report["roc"] = list(zip(fpr.tolist(), tpr.tolist()))
    else:
        report.update(
            actual=truth.iloc[:400].tolist(),
            predicted=pred[:400].tolist(),
            r2=float(r2_score(truth, pred)),
            rmse=float(root_mean_squared_error(truth, pred)),
            residuals=(truth - pred).tolist(),
        )
    report.update(explain(x, y, folds, c, row, score, fitted))
    return fitted, report


def explain(x, y, folds, c, row, score, fitted):
    from sklearn.inspection import permutation_importance

    alternate = {**c, "scale": not c.get("scale", True)}
    scores = []
    for tr, val in folds:
        alt = model(x, y, tr, alternate, row["model"], row["value"])
        scores.append(score(y.iloc[val], alt.predict(x.iloc[val])))
    tr, val = folds[-1]
    local = model(x, y, tr, c, row["model"], row["value"])
    val = val[:300]
    importance = permutation_importance(
        local,
        x.iloc[val],
        y.iloc[val],
        n_repeats=3,
        random_state=c.get("seed", 42),
        scoring=(
            "accuracy" if c["task"] == "classification" else "neg_mean_absolute_error"
        ),
    )
    ranked = sorted(
        zip(x.columns, importance.importances_mean.tolist()), key=lambda pair: -pair[1]
    )
    estimator = fitted[-1]
    weights = {}
    if hasattr(estimator, "coef_") or hasattr(estimator, "feature_importances_"):
        names = fitted[0].get_feature_names_out()
        values = (
            np.abs(np.atleast_2d(estimator.coef_)).mean(axis=0)
            if hasattr(estimator, "coef_")
            else estimator.feature_importances_
        )
        weights = dict(zip(names, values.tolist()))
    delta = float(np.mean(scores)) - row["validation"]
    better = delta > 0 if c["task"] == "classification" else delta < 0
    tip = (
        "Try reversing the scaling setting in a new experiment."
        if better
        else "Keep the current scaling setting. Check more examples before changing it."
    )
    return dict(
        importance=[dict(feature=k, impact=v) for k, v in ranked],
        weights=weights,
        alternate=float(np.mean(scores)),
        recommendation=tip,
        importanceRows=len(val),
    )
