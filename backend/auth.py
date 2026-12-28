import logging
from dataclasses import dataclass
from functools import cache
from typing import Annotated, Any

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from backend.settings import load_settings

logger = logging.getLogger(__name__)
bearer = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class User:
    id: str
    email: str
    name: str


def current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> User:
    if credentials is None:
        raise unauthorized()
    issuer = f"{load_settings().supabase_url}/auth/v1"
    token = credentials.credentials
    try:
        claims = jwt.decode(
            token,
            signing_key(token, f"{issuer}/.well-known/jwks.json"),
            algorithms=["ES256", "RS256"],
            audience="authenticated",
            issuer=issuer,
            leeway=10,
            options={"require": ["exp", "sub", "iss", "aud"]},
        )
    except jwt.InvalidTokenError as error:
        logger.warning("Token refused: %s", type(error).__name__)
        raise unauthorized() from error
    # Supabase gives its anonymous users a valid token too, if they are turned on.
    if claims.get("is_anonymous"):
        raise unauthorized()
    email = claims.get("email") or ""
    name = display_name(claims) or email or "Unknown"
    return User(id=claims["sub"], email=email, name=name)


def display_name(claims: dict[str, Any]) -> str:
    # People can edit their own metadata, so it can hold anything.
    metadata = claims.get("user_metadata")
    name = metadata.get("display_name") if isinstance(metadata, dict) else None
    return name.strip() if isinstance(name, str) else ""


CurrentUser = Annotated[User, Depends(current_user)]


@cache
def jwks_client(url: str) -> jwt.PyJWKClient:
    return jwt.PyJWKClient(url, timeout=5)


def signing_key(token: str, jwks_url: str) -> jwt.PyJWK:
    key_id = jwt.get_unverified_header(token).get("kid")
    if not key_id:
        raise unauthorized()
    client = jwks_client(jwks_url)
    # A 401 signs people out, so trouble with the keys themselves must be a 503.
    # PyJWT lets KeyError and others out on a malformed key set, hence Exception.
    try:
        client.get_signing_keys()
    except Exception as error:
        raise keys_unavailable() from error
    try:
        return client.get_signing_key(key_id)
    except jwt.PyJWKClientConnectionError as error:
        raise keys_unavailable() from error
    except jwt.PyJWKClientError as error:  # no key with that id
        raise unauthorized() from error
    except Exception as error:
        raise keys_unavailable() from error


def unauthorized() -> HTTPException:
    return HTTPException(401, "Not signed in", {"WWW-Authenticate": "Bearer"})


def keys_unavailable() -> HTTPException:
    return HTTPException(503, "Sign-in can't be checked right now")
