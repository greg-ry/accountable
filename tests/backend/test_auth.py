import time
from typing import Annotated
from urllib.error import URLError

import pytest
from fastapi import Depends, FastAPI
from fastapi.routing import iter_route_contexts
from fastapi.testclient import TestClient

from backend.auth import User, current_user, jwks_client
from backend.main import app

whoami = FastAPI()


@whoami.api_route("/whoami", methods=["GET", "POST"])
def who(user: Annotated[User, Depends(current_user)]) -> User:
    return user


def ask(token: str):
    headers = {"Authorization": f"Bearer {token}"}
    return TestClient(whoami).get("/whoami", headers=headers)


def assert_refused(response):
    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"] == "Bearer"


def test_good_token_gives_that_user(make_token, jwks):
    token = make_token(user_metadata={"display_name": " Ada Example "})
    assert ask(token).json() == {
        "id": "user-1",
        "email": "ada@example.com",
        "name": "Ada Example",
    }
    assert jwks.requested == ["http://supabase.test/auth/v1/.well-known/jwks.json"]


def test_token_without_an_email_gives_an_empty_one(make_token):
    expected = {"id": "user-1", "email": "", "name": "Unknown"}
    assert ask(make_token(email=None)).json() == expected


@pytest.mark.parametrize(
    "metadata", [None, "Ada", {}, {"display_name": "  "}, {"display_name": 7}]
)
def test_without_a_display_name_the_email_is_the_name(make_token, metadata):
    user = ask(make_token(user_metadata=metadata)).json()
    assert user["name"] == "ada@example.com"


def test_keys_are_fetched_once(make_token, jwks):
    ask(make_token())
    ask(make_token())
    assert len(jwks.requested) == 1


@pytest.mark.parametrize("header", [None, "Basic abc", "Bearer", "Bearer garbage"])
def test_bad_header_is_refused(header):
    headers = {"Authorization": header} if header else {}
    assert_refused(TestClient(whoami).get("/whoami", headers=headers))


@pytest.mark.parametrize(
    "claims",
    [
        {"exp": int(time.time()) - 60},
        {"iss": "http://elsewhere.test/auth/v1"},
        {"aud": "anon"},
        {"exp": None},
        {"sub": None},
        {"iss": None},
        {"aud": None},
        {"kid": "unknown-key"},
        {"is_anonymous": True},
    ],
)
def test_bad_claims_are_refused(make_token, claims):
    assert_refused(ask(make_token(**claims)))


def test_a_refusal_logs_why_but_not_the_token(make_token, caplog):
    token = make_token(aud="anon")
    ask(token)
    assert "InvalidAudienceError" in caplog.text
    assert token not in caplog.text


def test_wrong_key_is_refused(make_token, other_key):
    assert_refused(ask(make_token(key=other_key)))


@pytest.mark.parametrize(
    ("key", "algorithm"), [("", "none"), ("a-shared-secret" * 3, "HS256")]
)
def test_other_algorithms_are_refused(make_token, key, algorithm):
    assert_refused(ask(make_token(key=key, algorithm=algorithm)))


@pytest.mark.parametrize(
    "body", ["not json", "[]", '{"keys": []}', '{"keys": [{"kty": "oct"}]}']
)
def test_unusable_keys_are_a_503(make_token, jwks, body):
    jwks.body = body
    assert ask(make_token()).status_code == 503


@pytest.mark.parametrize("error", [URLError("down"), ConnectionResetError()])
def test_unreachable_keys_are_a_503(make_token, jwks, error):
    jwks.error = error
    assert ask(make_token()).status_code == 503


def test_a_refresh_that_fails_is_a_503(make_token, jwks, monkeypatch):
    ask(make_token())
    monkeypatch.setattr(jwks_client(jwks.requested[0]), "cooldown_duration", 0)
    jwks.error = URLError("down")
    assert ask(make_token(kid="rotated-key")).status_code == 503


def test_a_user_named_in_the_request_is_ignored(signed_in):
    response = TestClient(whoami).post(
        "/whoami?id=intruder&email=intruder@example.com",
        json={"id": "intruder"},
        headers=signed_in,
    )
    assert response.json()["id"] == "user-1"


def test_every_api_route_refuses_signed_out():
    routes = [
        route
        for route in iter_route_contexts(app.routes)
        if (route.path or "").startswith("/api")
    ]
    assert "/api/health" in [route.path for route in routes]
    client = TestClient(app)
    for route in routes:
        for method in route.methods or []:
            assert client.request(method, route.path or "").status_code == 401
