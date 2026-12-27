import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import IntegrityError

from backend.main import create_app

ORGANIZATIONS = "/api/organizations"
NOT_A_WEBSITE = "Enter a web address, such as acme.com."


@pytest.fixture
def ada(sign_in):
    return sign_in()


def test_added_organization_is_listed(client, ada):
    added = client.post(ORGANIZATIONS, json={"name": "Acme"}, headers=ada)
    assert added.status_code == 201
    [listed] = client.get(ORGANIZATIONS, headers=ada).json()
    assert listed == added.json()
    assert listed["name"] == "Acme"
    assert listed["added_by"] == listed["changed_by"] == "Ada Example"
    assert listed["added_at"].endswith(("Z", "+00:00"))
    assert listed["changed_at"] == listed["added_at"]
    one = client.get(f"{ORGANIZATIONS}/{listed['id']}", headers=ada)
    assert one.json() == listed


def test_organizations_are_listed_in_the_order_added(client, ada):
    for name in ("Bolt", "Acme"):
        client.post(ORGANIZATIONS, json={"name": name}, headers=ada)
    listed = client.get(ORGANIZATIONS, headers=ada).json()
    assert [organization["name"] for organization in listed] == ["Bolt", "Acme"]


def test_text_is_tidied(client, ada):
    body = {"name": "  Acme  ", "industry": "  ", "notes": " Two\nlines "}
    added = client.post(ORGANIZATIONS, json=body, headers=ada).json()
    assert added["name"] == "Acme"
    assert added["industry"] is None
    assert added["notes"] == "Two\nlines"


@pytest.mark.parametrize(
    "name",
    ["", "   ", pytest.param("a" * 201, id="201 characters"), "a\u0000b", None],
)
def test_bad_names_are_refused(client, ada, name):
    response = client.post(ORGANIZATIONS, json={"name": name}, headers=ada)
    assert response.status_code == 422


@pytest.mark.parametrize(
    ("field", "longest"), [("name", 200), ("industry", 200), ("notes", 10_000)]
)
def test_text_can_be_as_long_as_its_limit(client, ada, field, longest):
    def status(length: int) -> int:
        body = {"name": "Acme", field: f" {'a' * length} "}
        return client.post(ORGANIZATIONS, json=body, headers=ada).status_code

    assert status(longest) == 201
    assert status(longest + 1) == 422


@pytest.mark.parametrize(
    ("typed", "saved"),
    [
        ("acme.com", "https://acme.com"),
        ("http://acme.com/x", "http://acme.com/x"),
        (
            "acme.com:8080/a?next=http://b.com",
            "https://acme.com:8080/a?next=http://b.com",
        ),
        ("müller.de", "https://müller.de"),
        ("  ", None),
    ],
)
def test_websites(client, ada, typed, saved):
    body = {"name": "Acme", "website": typed}
    response = client.post(ORGANIZATIONS, json=body, headers=ada)
    assert response.json()["website"] == saved


@pytest.mark.parametrize(
    "website",
    [
        "javascript:alert(1)",
        "javascript://acme.com/%0aalert(1)",
        "ftp://acme.com",
        "mailto:ada@acme.com",
        "not a site",
        "acme",
        # Fits as typed but not with https:// added, so it could never be saved again.
        "acme.com/" + "a" * 190,
    ],
)
def test_anything_but_a_website_is_refused_in_words(client, ada, website):
    body = {"name": "Acme", "website": website}
    response = client.post(ORGANIZATIONS, json=body, headers=ada)
    assert response.status_code == 422
    assert response.json() == {"detail": NOT_A_WEBSITE}


def test_a_website_is_checked_on_an_edit_too(client, ada):
    added = client.post(ORGANIZATIONS, json={"name": "Acme"}, headers=ada).json()
    url = f"{ORGANIZATIONS}/{added['id']}"
    bad = client.put(url, json={"name": "Acme", "website": "acme"}, headers=ada)
    assert bad.json() == {"detail": NOT_A_WEBSITE}
    good = client.put(url, json={"name": "Acme", "website": "acme.com"}, headers=ada)
    assert good.json()["website"] == "https://acme.com"


def test_a_person_named_in_the_request_is_ignored(client, ada):
    body = {"name": "Acme", "added_by": "Mallory", "changed_by": "Mallory"}
    added = client.post(ORGANIZATIONS, json=body, headers=ada).json()
    assert added["added_by"] == added["changed_by"] == "Ada Example"


REQUESTS = [
    ("GET", ""),
    ("PUT", ""),
    ("DELETE", ""),
    ("GET", "/links"),
    ("GET", "/history"),
]


@pytest.mark.parametrize(("method", "path"), REQUESTS)
def test_missing_organization_is_a_404(client, ada, method, path):
    url = f"{ORGANIZATIONS}/1{path}"
    response = client.request(method, url, json={"name": "Acme"}, headers=ada)
    assert response.status_code == 404
    assert response.json() == {"detail": "This organization no longer exists."}


@pytest.mark.parametrize("id", [2147483648, 99999999999])
@pytest.mark.parametrize(("method", "path"), REQUESTS)
def test_an_id_too_big_for_the_database_is_a_422(client, ada, method, path, id):
    url = f"{ORGANIZATIONS}/{id}{path}"
    response = client.request(method, url, json={"name": "Acme"}, headers=ada)
    assert response.status_code == 422


def test_a_link_deleted_during_the_save_is_a_409(tmp_path):
    app = create_app(tmp_path / "not-built")

    @app.post("/save")
    def save():
        raise IntegrityError("insert", {}, Exception("foreign key"))

    response = TestClient(app).post("/save")
    assert response.status_code == 409
    assert response.json() == {
        "detail": "Something this record links to has just been deleted. "
        "Reload and try again."
    }
