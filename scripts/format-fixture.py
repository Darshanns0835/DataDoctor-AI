"""Generate local synthetic records without materializing the entire fixture."""

from pathlib import Path
import os, sys, struct, random, json


def create(path):
    fmt = path.suffix
    count = 1000000 if os.getenv("DD_CAPACITY") == "1" else 100000
    if fmt == ".xls":
        # BIFF2 worksheet with fixed-width LABEL cells.
        count = 15999
        with path.open("wb") as f:

            def record(code, payload):
                f.write(struct.pack("<HH", code, len(payload)) + payload)

            record(9, struct.pack("<HH", 2, 16))
            for r in range(count + 1):
                for c in range(5):
                    text = b"abcde"[c : c + 1] if not r else b"x" * 238
                    record(4, struct.pack("<HH3xB", r, c, len(text)) + text)
            record(10, b"")
    elif fmt == ".xlsx":
        from openpyxl import Workbook

        book = Workbook(write_only=True)
        sheet = book.create_sheet("Customers")
        sheet.append(["id", "label"])
        rng = random.Random(42)
        for i in range(count):
            sheet.append([i, rng.randbytes(190).hex()])
        book.save(path)
    elif fmt == ".parquet":
        import pyarrow as pa, pyarrow.parquet as pq

        table = pa.table({"id": range(5000), "label": ["a" * 220] * 5000})
        with pq.ParquetWriter(
            path, table.schema, use_dictionary=False, compression=None
        ) as writer:
            for _ in range(count // 5000):
                writer.write_table(table)
    elif fmt == ".tsv":
        with path.open("w") as f:
            f.write("id\tlabel\n")
            for i in range(count):
                f.write(str(i) + "\t" + "x" * 220 + "\n")
    else:
        row = json.dumps(dict(id=1, label="x" * 220))
        with path.open("w") as f:
            if fmt == ".json":
                f.write("[")
            for i in range(count):
                if i:
                    f.write("," if fmt == ".json" else "\n")
                f.write(row)
            if fmt == ".json":
                f.write("]")
    print(count)


if __name__ == "__main__":
    create(Path(sys.argv[1]))
