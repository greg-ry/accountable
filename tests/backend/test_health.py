import pytest
from fastapi.testclient import TestClient

from backend.main import create_app


@pytest.fixture
def client(tmp_path):
    return TestClient(create_app(tmp_path / "not-built"))


@pytest.fixture
def built_client(tmp_path):
    (tmp_path / "index.html").write_text("<title>Accountable</title>")
    return TestClient(create_app(tmp_path))


def test_health_reports_ok(client, signed_in):
    assert client.get("/api/health", headers=signed_in).json() == {"status": "ok"}


def test_health_needs_a_token(client):
    assert client.get("/api/health").status_code == 401


@pytest.mark.parametrize("path", ["/docs", "/redoc", "/openapi.json"])
def test_api_docs_are_not_served(client, path):
    assert client.get(path).status_code == 404


def test_built_frontend_is_served_beside_the_api(built_client, signed_in):
    assert "Accountable" in built_client.get("/").text
    health = built_client.get("/api/health", headers=signed_in)
    assert health.json() == {"status": "ok"}


@pytest.mark.parametrize("path", ["/api", "/api/nothing", "/api/health/"])
def test_unknown_api_path_is_an_api_error(built_client, path):
    response = built_client.get(path)
    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}


def test_a_page_address_opens_the_app(built_client):
    response = built_client.get("/organizations/5", headers={"Accept": "text/html"})
    assert response.status_code == 200
    assert "Accountable" in response.text


@pytest.mark.parametrize("path", ["/assets/gone.js", "/api/nothing"])
def test_a_missing_file_or_route_is_not_the_app(built_client, path):
    response = built_client.get(path, headers={"Accept": "*/*"})
    assert response.status_code == 404
    assert "Accountable" not in response.text
