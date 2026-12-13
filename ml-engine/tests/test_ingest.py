import pytest
from app.data import ingest, parse


@pytest.mark.parametrize("mb", [50, 100])
def test_large(tmp_path, mb, monkeypatch):
    path = tmp_path / "upload"
    block = (b"1," + b"x" * 97 + b"\n") * 10000
    with path.open("wb") as out:
        out.write(b"id,label\n")
        for _ in range(mb):
            out.write(block)
    options = {"name": "table.csv"}
    monkeypatch.setenv("MAX_UPLOAD_MB", "250")
    assert ingest(path, options) == {"total": mb * 10000, "kept": 20000}
    assert parse(options["name"], path.with_suffix(".work").read_bytes(), 0).shape == (
        20000,
        2,
    )
    monkeypatch.setenv("MAX_UPLOAD_MB", "49")
    with pytest.raises(ValueError):
        ingest(path, options)


def test_excel(tmp_path):
    import pandas as pd

    path = tmp_path / "book.xlsx"
    with pd.ExcelWriter(path) as writer:
        for i in range(2):
            pd.DataFrame({"col": [i]}).to_excel(writer, sheet_name=str(i), index=False)
    assert ingest(path, {"name": path.name, "sheet": 1}, True) == {
        "names": ["0", "1"],
        "preview": [{"col": 1}],
    }


@pytest.mark.parametrize(
    "extension,raw",
    [
        ("json", b'[{"a":1},{"a":2},{"a":3}]'),
        ("jsonl", b'{"a":1}\n{"a":2}\n{"a":3}'),
        ("ndjson", b'{"a":1}\n{"a":2}\n{"a":3}'),
        ("tsv", b"a\n1\n2\n3\n"),
    ],
)
def test_working_budget(tmp_path, extension, raw, monkeypatch):
    path = tmp_path / "file"
    path.write_bytes(raw)
    monkeypatch.setenv("MAX_WORKING_ROWS", "2")
    name = "records." + extension
    assert ingest(path, dict(name=name)) == dict(total=3, kept=2)
    assert parse(name, path.with_suffix(".work").read_bytes(), 0)["a"].tolist() == [
        1,
        2,
    ]
    assert path.read_bytes() == raw


@pytest.mark.parametrize(
    "raw", [b"[]", b'[{"a":1},]', b'[{"a":1,"a":2}]', b'[{"a":[]}]', b"[{}]junk"]
)
def test_invalid_json(tmp_path, raw):
    path = tmp_path / "input"
    path.write_bytes(raw)
    with pytest.raises(ValueError):
        ingest(path, dict(name="bad.json"))


def test_format_limit(tmp_path, monkeypatch):
    path = tmp_path / "fixture"
    path.write_bytes(b"x\n" + b"a\n" * 500000)
    monkeypatch.setenv("MAX_XLS_MB", "1")
    with pytest.raises(ValueError):
        ingest(path, dict(name="legacy.xls"))
    assert ingest(path, dict(name="valid.csv"))["total"] == 500000


def test_excessive_expansion(tmp_path):
    import zipfile

    path = tmp_path / "input"
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("xl/worksheets/sheet1.xml", b"a" * 2000000)
    with pytest.raises(ValueError):
        ingest(path, dict(name="bad.xlsx"))
