"""Disk readers. Only bounded working files reach the original modeling pipeline."""

import csv
import datetime
import json
import math
import os
import zipfile
from contextlib import closing
from decimal import Decimal
import pyarrow as pa
import pyarrow.parquet as pq

MAX_RECORD = 2_000_000
WORK_BYTES = 19_000_000


def columns(names):
    if not 1 <= len(names) <= 100 or len(set(names)) != len(names):
        raise ValueError("Expected 1 to 100 unique columns")
    if any(
        not isinstance(c, str)
        or not c.strip()
        or len(c) > 120
        or c in ("__proto__", "constructor", "prototype")
        for c in names
    ):
        raise ValueError("Invalid column name")


def scalar(v):
    if isinstance(v, (datetime.date, datetime.time)):
        return v.isoformat()
    if isinstance(v, Decimal):
        v = float(v)
    if v is None or isinstance(v, (str, int, float, bool)):
        if isinstance(v, float) and not math.isfinite(v):
            if math.isnan(v):
                return None
            raise ValueError()
        if len(str(v)) <= 4096:
            return v
    raise ValueError("Expected simple values up to 4096 characters")


def unique_object(pairs):
    if len(pairs) > 100 or len(dict(pairs)) != len(pairs):
        raise ValueError("Invalid JSON keys")
    return dict(pairs)


def invalid_constant(value):
    raise ValueError("Non-finite JSON value")


def json_records(src, lines):
    decoder = json.JSONDecoder(
        object_pairs_hook=unique_object, parse_constant=invalid_constant
    )
    if lines:
        while line := src.readline(MAX_RECORD + 1):
            if len(line) > MAX_RECORD:
                raise ValueError()
            if line.strip():
                yield decoder.decode(line)
        return
    buf = ""
    ended = False

    def refill():
        nonlocal buf, ended
        chunk = src.read(65536)
        ended = not chunk
        buf += chunk

    def skip():
        nonlocal buf
        buf = buf.lstrip(" \r\n\t")
        while not buf and not ended:
            refill()
            buf = buf.lstrip(" \r\n\t")

    skip()
    if not buf.startswith("["):
        raise ValueError()
    buf = buf[1:]
    while True:
        skip()
        if not buf.startswith("{"):
            raise ValueError()
        while True:
            try:
                row, n = decoder.raw_decode(buf)
                break
            except json.JSONDecodeError:
                if ended or len(buf) > MAX_RECORD:
                    raise ValueError()
                refill()
        if n > MAX_RECORD:
            raise ValueError()
        yield row
        buf = buf[n:]
        skip()
        if buf.startswith("]"):
            buf = buf[1:]
            skip()
            if buf:
                raise ValueError()
            return
        if not buf.startswith(","):
            raise ValueError()
        buf = buf[1:]


def parquet_records(path):
    with pq.ParquetFile(
        path, thrift_string_size_limit=16_000_000, thrift_container_size_limit=100000
    ) as pf:
        columns(pf.schema_arrow.names)
        if any(
            pa.types.is_nested(t)
            or pa.types.is_binary(t)
            or pa.types.is_large_binary(t)
            for t in pf.schema_arrow.types
        ):
            raise ValueError()
        m = pf.metadata
        if m.num_row_groups > 10000 or any(
            m.row_group(i).total_byte_size > 128_000_000
            for i in range(m.num_row_groups)
        ):
            raise ValueError("Parquet group exceeds decoding budget")
        for batch in pf.iter_batches(batch_size=512, use_threads=False):
            if batch.nbytes > 16_000_000:
                raise ValueError()
            yield from batch.to_pylist()


def workbook_rows(path, ext, sheet, preview):
    if ext == "xlsx":
        from openpyxl import load_workbook

        with zipfile.ZipFile(path) as z:
            members = z.infolist()
            if len(members) > 1000 or sum(i.file_size for i in members) > 1_000_000_000:
                raise ValueError()
            if len(set(z.namelist())) != len(members):
                raise ValueError()
            metadata = 0
            for i in members:
                if i.flag_bits & 1 or i.file_size > max(
                    1_000_000, i.compress_size * 200
                ):
                    raise ValueError()
                if not i.filename.startswith("xl/worksheets/sheet"):
                    metadata += i.file_size
            if metadata > 24_000_000:
                raise ValueError()
        with path.open("rb") as handle, closing(
            load_workbook(handle, read_only=True, data_only=True, keep_links=False)
        ) as book:
            names = book.sheetnames
            ws = book[names[sheet]]
            ws.reset_dimensions()
            yield names
            yield from ws.iter_rows(values_only=True)
    else:
        import xlrd

        with xlrd.open_workbook(str(path), on_demand=True, ragged_rows=True) as book:
            yield book.sheet_names()
            ws = book.sheet_by_index(sheet)
            if ws.ncols > 100:
                raise ValueError()
            for i in range(ws.nrows):
                yield [
                    (
                        xlrd.xldate_as_datetime(c.value, book.datemode)
                        if c.ctype == xlrd.XL_CELL_DATE
                        else None if c.ctype in (0, 5, 6) else c.value
                    )
                    for c in ws.row(i)
                ]


def records(path, ext, sheet, preview, info):
    if ext in ("json", "jsonl", "ndjson"):
        with path.open(encoding="utf-8-sig") as src:
            yield from json_records(src, ext != "json")
    elif ext == "parquet":
        yield from parquet_records(path)
    elif ext in ("xlsx", "xls"):
        with closing(workbook_rows(path, ext, sheet, preview)) as source:
            info["names"] = next(source)
            header = [str(v) if v is not None else "" for v in next(source, ())]
            columns(header)
            for row in source:
                if len(row) > len(header):
                    raise ValueError()
                yield dict(zip(header, list(row) + [None] * (len(header) - len(row))))
    else:
        raise ValueError()


def delimited(path, dest, sep, budget):
    def lines(src):
        nonlocal used
        while line := src.readline(450001):
            used += len(line)
            if len(line) > 450000 or used > MAX_RECORD or "\x00" in line:
                raise ValueError()
            yield line

    used = count = kept = 0
    with path.open(encoding="utf-8-sig", newline="") as src, dest.open(
        "x", encoding="utf8", newline=""
    ) as out:
        reader = csv.reader(lines(src), delimiter=sep, strict=True)
        writer = csv.writer(out, delimiter=sep)
        header = next(reader, [])
        columns(header)
        writer.writerow(header)
        used = 0
        for row in reader:
            used = 0
            if not row:
                continue
            if len(row) != len(header) or any(len(v) > 4096 for v in row):
                raise ValueError()
            count += 1
            if count % 1024 == 0 and not path.exists():
                raise ValueError("Upload cancelled")
            if (
                kept == count - 1
                and kept < budget
                and out.tell() + sum(len(v) * 4 + 3 for v in row) < 20_000_000
            ):
                writer.writerow(row)
                kept += 1
    if not kept:
        raise ValueError()
    return dict(total=count, kept=kept)


def ingest(path, options, sheets=False):
    limit = min(500, int(os.getenv("MAX_UPLOAD_MB", "250")))
    budget = min(20000, max(1, int(os.getenv("MAX_WORKING_ROWS", "20000"))))
    ext = options["name"].lower().split(".")[-1]
    if ext == "xls":
        limit = min(limit, int(os.getenv("MAX_XLS_MB", "20")), 20)
    if (
        not 0 < path.stat().st_size <= limit * 1_000_000
        or sheets
        and ext not in ("xls", "xlsx")
    ):
        raise ValueError()
    dest = path.with_suffix(".work")
    if ext in ("csv", "tsv"):
        return delimited(path, dest, "," if ext == "csv" else "\t", budget)
    info = {}
    keys = set()
    total = kept = 0
    preview = []
    from contextlib import nullcontext

    with closing(records(path, ext, options.get("sheet", 0), sheets, info)) as source, (
        nullcontext() if sheets else dest.open("xb")
    ) as out:
        if out:
            out.write(b"DDWORK1\n[")
        for row in source:
            if not isinstance(row, dict) or len(row) > 100:
                raise ValueError()
            if not keys.issuperset(row):
                keys.update(row)
                columns(keys)
            item = {k: scalar(v) for k, v in row.items()}
            if sheets:
                preview.append(item)
                if len(preview) == 5:
                    break
                continue
            total += 1
            if total % 512 == 0 and not path.exists():
                raise ValueError("Upload cancelled")
            if kept == total - 1 and kept < budget:
                raw = json.dumps(
                    item, ensure_ascii=False, allow_nan=False, separators=(",", ":")
                ).encode()
                if out.tell() + len(raw) < WORK_BYTES:
                    out.write((b"," if kept else b"") + raw)
                    kept += 1
        if sheets:
            return dict(names=info["names"], preview=preview)
        if not kept or not keys:
            raise ValueError()
        out.write(b"]")
    return dict(total=total, kept=kept)
