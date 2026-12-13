import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fastapi.testclient import TestClient
from app.main import app

def test_internal_auth(monkeypatch):
    monkeypatch.setenv("ML_SECRET","a"*64)
    client = TestClient(app)
    assert client.get("/health").status_code == 403
    assert client.get("/health",headers={"x-internal":"a"*64}).status_code == 200
