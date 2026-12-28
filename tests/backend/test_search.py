import pytest
from conftest import statements_run

from backend.database import engine

CONTACTS = "/api/contacts"
DEALS = "/api/deals"
ORGANIZATIONS = "/api/organizations"
DEAL = {"stage": "new", "value": 100, "close_date": "2026-04-01"}


@pytest.fixture
def search(client, ada):
    def results(q: str) -> list[dict]:
        answer = client.get("/api/search", params={"q": q}, headers=ada)
        assert answer.status_code == 200
        return answer.json()

    return results


@pytest.fixture
def names_found(search):
    return lambda q: [result["name"] for result in search(q)]


def test_finds_part_of_a_name_in_any_case(add, search):
    acme = add(ORGANIZATIONS, name="The ACME Company", industry="Tools")["id"]
    kim = add(CONTACTS, name="Kim Acme", status="lead", organization_id=acme)["id"]
    deal = add(DEALS, name="Big acme deal", organization_id=acme, **DEAL)["id"]
    add(ORGANIZATIONS, name="Bolt")
    organization = "The ACME Company"
    found = [
        {"kind": "organization", "id": acme, "name": organization, "detail": "Tools"},
        {"kind": "contact", "id": kim, "name": "Kim Acme", "detail": organization},
        {"kind": "deal", "id": deal, "name": "Big acme deal", "detail": organization},
    ]
    assert search("aCm") == found
    assert search("  aCm ") == found


def test_a_result_without_an_industry_or_organization_has_no_detail(add, search):
    add(ORGANIZATIONS, name="Acme")
    add(CONTACTS, name="Acme Kim", status="lead")
    add(DEALS, name="Acme deal", **DEAL)
    results = search("acme")
    assert [result["kind"] for result in results] == ["organization", "contact", "deal"]
    assert [result["detail"] for result in results] == [None, None, None]


def test_accents_and_case(add, names_found):
    add(ORGANIZATIONS, name="Grande ÉCOLE")
    add(ORGANIZATIONS, name="école")
    add(ORGANIZATIONS, name="Ecole")
    # The one that starts with it is first, which is also told in any case.
    add(ORGANIZATIONS, name="ÉCOLE du Nord")
    assert names_found("éco") == ["école", "ÉCOLE du Nord", "Grande ÉCOLE"]
    assert names_found("ÉCO") == names_found("éco")


@pytest.mark.parametrize(
    ("typed", "found"),
    [
        ("50%", ["50% off"]),
        ("%", ["50% off"]),
        ("a_b", ["a_b"]),
        ("_", ["a_b"]),
        ("/", ["c/d"]),
        ("\\", ["e\\f"]),
        ("c/d", ["c/d"]),
        ("e\\f", ["e\\f"]),
    ],
)
def test_wildcards_are_plain_text(add, names_found, typed, found):
    for name in ("50% off", "50 off", "a_b", "axb", "c/d", "cd", "e\\f", "ef"):
        add(ORGANIZATIONS, name=name)
    assert names_found(typed) == found


def test_wildcards_are_plain_text_for_the_order_too(add, names_found):
    add(ORGANIZATIONS, name="axb a_b")
    add(ORGANIZATIONS, name="a_b and more words")
    assert names_found("a_b") == ["a_b and more words", "axb a_b"]


@pytest.mark.parametrize("nothing", ["", "   "])
def test_nothing_to_search_for(add, search, nothing):
    add(ORGANIZATIONS, name="Acme and Sons")
    assert search(nothing) == []


@pytest.mark.parametrize("refused", [{"q": "a" * 201}, {"q": "a\0b"}, {}])
def test_text_no_name_can_have_is_refused(client, ada, refused):
    answer = client.get("/api/search", params=refused, headers=ada)
    assert answer.status_code == 422


def test_the_longest_name_is_found(add, names_found):
    longest = "%" * 200
    add(ORGANIZATIONS, name=longest)
    assert names_found(longest) == [longest]


def test_only_names_are_searched(add, search):
    acme = add(ORGANIZATIONS, name="Acme", notes="zebra", industry="zebra")["id"]
    zebra = {"job_title": "zebra", "email": "zebra@acme.com"}
    kim = add(CONTACTS, name="Kim", status="lead", organization_id=acme, **zebra)
    add(DEALS, name="Renewal", contact_id=kim["id"], organization_id=acme, **DEAL)
    assert search("zebra") == []
    # Nor does an organization's name find its contacts and deals.
    assert [result["kind"] for result in search("acme")] == ["organization"]


def test_at_most_six_of_each_kind(add, search):
    for number in range(4):
        for url, more in ((ORGANIZATIONS, {}), (CONTACTS, {"status": "lead"})):
            add(url, name=f"My Acme {number}", **more)
        add(DEALS, name=f"My Acme {number}", **DEAL)
    # Added last, and still first. Then the shortest, so a whole name is never left out.
    for name in ("Acme Industries", "ACME Tools", "Acme"):
        add(ORGANIZATIONS, name=name)
        add(CONTACTS, name=name, status="lead")
        add(DEALS, name=name, **DEAL)
    names = ["Acme", "ACME Tools", "Acme Industries"]
    names += ["My Acme 0", "My Acme 1", "My Acme 2"]
    assert [(result["kind"], result["name"]) for result in search("acme")] == [
        (kind, name) for kind in ("organization", "contact", "deal") for name in names
    ]


def test_search_runs_three_queries(add, search):
    for number in range(3):
        add(CONTACTS, name=f"Acme {number}", status="lead")
    with statements_run(engine()) as statements:
        assert len(search("acme")) == 3
    assert len([s for s in statements if s.startswith("SELECT")]) == 3


def test_signed_out_is_refused(client):
    assert client.get("/api/search", params={"q": "acme"}).status_code == 401
