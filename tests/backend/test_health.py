from fastapi.testclient import TestClient

from backend.main import app


def test_health_reports_ok():
    response = TestClient(app).get("/api/health")
    assert response.json() == {"status": "ok"}
