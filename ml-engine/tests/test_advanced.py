from test_train import data
from app.advanced import advanced
from app.training import search


def test_detectors():
    for method in ["Isolation Forest", "LOF", "DBSCAN", "One-Class SVM", "KMeans"]:
        result = advanced(data(), method)
        assert sum(result["counts"].values()) == 160
    assert advanced(data(), "Forecast")["rollingMAE"] > 0


def test_text():
    df = data()
    df["region"] = "place " + df.region
    board = search(
        df,
        dict(task="classification", target="renewed", text="region", models=["Linear"]),
    )
    assert len(board["board"]) == 4


def test_explore():
    from app.advanced import explore

    result = explore(data(), dict(x="visits", y="renewed"))
    assert result["pairs"] == 159 and len(result["tests"]) == 2


def test_all_models():
    for i, (task, target) in enumerate(
        [("classification", "renewed"), ("regression", "sales")]
    ):
        result = search(
            data(i),
            dict(
                task=task,
                target=target,
                folds=2,
                seed=42,
                search="random",
                models=["Linear", "Tree", "Forest", "Boost", "Margin", "Neighbors"],
            ),
        )
        assert len(result["board"]) == 13
        assert len(result["folds"]) == 2
