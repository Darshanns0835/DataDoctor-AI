from app.service import run


def test_preview_and_replay():
    raw = b"x,y\n1,a\n,b\n3,c"
    options = dict(name="a.csv", change=dict(column="x", method="median"))
    assert run("preview", raw, options, [])["affected"] == 1
    assert run("inspect", raw, options, [])["sample"][1]["x"] is None
    assert run("inspect", raw, options, [options["change"]])["sample"][1]["x"] == 2


def test_full_preview_paging_and_removal():
    raw = ("income,region\n" + ",North\n" * 101 + "100,South\n200,West\n").encode()
    opts = dict(name="table.csv", change=dict(column="income", method="mean"))
    before = run("inspect", raw, opts, [])
    assert before["fields"][0]["replacement"] == 150
    for limit in (10, 25, 50):
        page = run("preview", raw, dict(**opts, offset=100, limit=limit), [])
        assert page["affected"] == 101 and page["examples"] == [101]
        assert page["changes"][0]["before"] == {"income": None}
        assert page["changes"][0]["after"] == {"income": 150}
    page = run(
        "preview",
        raw,
        dict(
            **opts,
            changes=[opts["change"], dict(column="region", method="deduplicate")]
        ),
        [],
    )
    assert page["affected"] == 101 and page["changes"][1]["removed"]
    assert page["changes"][1]["before"]["region"] == "North"
    assert before == run("inspect", raw, opts, [])


def test_all_repairs_leave_the_original_unchanged():
    from app.clean import apply
    import pandas as pd

    original = pd.DataFrame(
        dict(a=[1, 1, 2, 3, 4, 500, None], b=[" A ", " A ", "B", "b", "b", "b", None])
    )
    saved = original.copy()
    for method, column in [
        ("mode", "b"),
        ("normalize", "b"),
        ("mean", "a"),
        ("median", "a"),
        ("cap IQR", "a"),
        ("drop rows", "a"),
        ("deduplicate", "a"),
    ]:
        changed, _ = apply(original, dict(column=column, method=method))
        assert not changed.equals(saved)
        pd.testing.assert_frame_equal(saved, original)
