import io
import json
import time
import urllib.request
from types import SimpleNamespace
from typing import Any

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from jwt.algorithms import ECAlgorithm

from backend.auth import jwks_client

SUPABASE_URL = "http://supabase.test"
KEY_ID = "test-key"


@pytest.fixture(scope="session")
def signing_key() -> ec.EllipticCurvePrivateKey:
    return ec.generate_private_key(ec.SECP256R1())


@pytest.fixture(scope="session")
def other_key() -> ec.EllipticCurvePrivateKey:
    return ec.generate_private_key(ec.SECP256R1())


@pytest.fixture(autouse=True)
def settings_env(monkeypatch, tmp_path):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'test.db'}")
    monkeypatch.setenv("SUPABASE_URL", SUPABASE_URL)
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "publishable-test-key")


@pytest.fixture(autouse=True)
def jwks(monkeypatch, signing_key):
    """Answers the key fetch without a network. Change `body` or `error` to fail it."""
    public = ECAlgorithm.to_jwk(signing_key.public_key(), as_dict=True)

    server = SimpleNamespace(
        body=json.dumps({"keys": [{**public, "kid": KEY_ID, "use": "sig"}]}),
        error=None,
        requested=[],
    )

    def open_url(_opener, request, *_args, **_kwargs):
        server.requested.append(request.full_url)
        if server.error:
            raise server.error
        return io.BytesIO(server.body.encode())

    monkeypatch.setattr(urllib.request.OpenerDirector, "open", open_url)
    jwks_client.cache_clear()
    return server


@pytest.fixture
def make_token(signing_key):
    def make(key: Any = signing_key, algorithm="ES256", kid=KEY_ID, **claims):
        payload = {
            "sub": "user-1",
            "email": "ada@example.com",
            "iss": f"{SUPABASE_URL}/auth/v1",
            "aud": "authenticated",
            "exp": int(time.time()) + 3600,
            **claims,
        }
        payload = {name: value for name, value in payload.items() if value is not None}
        return jwt.encode(payload, key, algorithm=algorithm, headers={"kid": kid})

    return make


@pytest.fixture
def signed_in(make_token) -> dict[str, str]:
    return {"Authorization": f"Bearer {make_token()}"}
