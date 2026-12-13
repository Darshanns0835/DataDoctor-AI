import io, json, zipfile
import pandas as pd
import pyarrow.parquet as pq


def parse(name, raw, sheet):
    if not 0 < len(raw) <= 20_000_000:
        raise ValueError("Working table exceeds the parser budget.")
    ext = name.lower().split(".")[-1]
    f = io.BytesIO(raw)
    try:
        if raw.startswith(b"DDWORK1\n") and ext not in ("csv", "tsv"):
            df = pd.DataFrame(json.loads(raw[8:]))
        elif ext in ("csv", "tsv"):
            df = pd.read_csv(f, sep="," if ext == "csv" else "\t", nrows=20001)
        elif ext == "json":
            items = json.loads(raw)
            if not isinstance(items, list) or not all(
                isinstance(row, dict) for row in items
            ):
                raise ValueError()
            if len(items) > 20000 or len(set().union(*(r.keys() for r in items))) > 100:
                raise ValueError()
            df = pd.DataFrame(items)
        elif ext in ("xls", "xlsx"):
            if ext == "xlsx":
                with zipfile.ZipFile(f) as z:
                    if (
                        len(z.filelist) > 500
                        or sum(i.file_size for i in z.filelist) > 30_000_000
                    ):
                        raise ValueError()
            df = pd.read_excel(
                f,
                sheet_name=int(sheet),
                nrows=20001,
                engine="xlrd" if ext == "xls" else "openpyxl",
            )
        elif ext == "parquet":
            pf = pq.ParquetFile(f)
            m = pf.metadata
            if (
                m.num_rows > 20000
                or m.num_columns > 100
                or sum(m.row_group(i).total_byte_size for i in range(m.num_row_groups))
                > 30000000
            ):
                raise ValueError()
            df = pf.read().to_pandas(ignore_metadata=True)
        else:
            raise ValueError()
        df.columns = df.columns.astype(str)
        if (
            df.empty
            or len(df) > 20000
            or len(df.columns) > 100
            or not df.columns.is_unique
        ):
            raise ValueError()
        if any(
            len(c) > 120 or c in ("__proto__", "constructor", "prototype") for c in df
        ):
            raise ValueError()
        if any(
            not pd.api.types.is_scalar(x) or isinstance(x, bytes) or len(str(x)) > 4096
            for x in df.values.flat
        ):
            raise ValueError()
        return df
    except Exception as e:
        raise ValueError(
            "Check the format and sheet. Use 1–20,000 rows, up to 100 columns and simple cells."
        ) from e


def rows(df):
    return json.loads(df.to_json(orient="records", date_format="iso"))


def describe(df):
    return dict(count=len(df), columns=list(df), sample=rows(df.head(6)))


def ingest(path, options, sheets=False):
    from .ingestion import ingest as stream

    return stream(path, options, sheets)
