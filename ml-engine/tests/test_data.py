import pytest
from app.data import parse

@pytest.mark.parametrize("name,content",[("x.csv",b"a,b\n1,2"),("x.tsv",b"a\tb\n1\t2"),("x.json",b'[{"a":1,"b":2}]')])
def test_records(name,content):
    assert parse(name,content,0).shape==(1,2)

@pytest.mark.parametrize("name,content",[("x.json",b'[{"a":[]}]'),("x.xlsx",b"oops"),("x.csv",b""),("x.py",b"1")])
def test_invalid(name,content):
    with pytest.raises(ValueError):
        parse(name,content,0)
