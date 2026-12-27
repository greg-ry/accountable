"""The made-up customers and sales that a new Accountable starts with."""

import calendar
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta
from typing import Any

import sqlalchemy as sa
from sqlalchemy.exc import IntegrityError

from backend.auth import User
from backend.records import INSERT, add_or_rename_person
from backend.tables import (
    STAGES,
    activities,
    app_state,
    contacts,
    deals,
    history,
    organizations,
)

SAMPLE_PERSON = User(id="sample-data", email="", name="Sample data")
FILLED = {"key": "sample-data"}
USUAL_PROBABILITY = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}

type Day = Callable[[date], date]


def in_days(days: int) -> Day:
    return lambda today: today + timedelta(days=days)


def in_month(months_ago: int, day: int) -> Day:
    """A day of an earlier month or this one, never past the month's end or today."""

    def find(today: date) -> date:
        year, month = divmod(today.year * 12 + today.month - 1 - months_ago, 12)
        last_day = calendar.monthrange(year, month + 1)[1]
        return min(date(year, month + 1, min(day, last_day)), today)

    return find


@dataclass(frozen=True)
class Activity:
    type: str
    days_ago: int  # for a won or lost deal, days before it closed
    description: str
    follow_up_after: int | None = None  # days after the activity
    done: bool = False


@dataclass(frozen=True)
class Deal:
    name: str
    value: int
    stage: str
    closes: Day
    # When it was added and then entered each later stage, counted as `days_ago` is.
    steps: tuple[int, ...]
    probability: int | None = None  # only if set by hand
    activities: list[Activity] = field(default_factory=list)


@dataclass(frozen=True)
class Contact:
    name: str
    job_title: str
    phone: str
    status: str
    added_days_ago: int
    activities: list[Activity] = field(default_factory=list)
    deals: list[Deal] = field(default_factory=list)


@dataclass(frozen=True)
class Organization:
    name: str
    domain: str
    industry: str
    notes: str
    added_days_ago: int
    contacts: list[Contact]


SAMPLE = [
    Organization(
        "Harborline Freight",
        "harborline.example.com",
        "Logistics",
        "Regional carrier with 60 trucks and two depots. Buys in stages, one depot "
        "at a time. Invoices go to the main office.",
        520,
        [
            Contact(
                "Priya Nair",
                "Operations Director",
                "(312) 555-0112",
                "customer",
                515,
                [
                    Activity(
                        "email",
                        9,
                        "Asked whether drivers can use the app without a signal. "
                        "Confirm with the technical team and reply.",
                        follow_up_after=5,
                    ),
                ],
                [
                    Deal(
                        "Fleet tracking, north depot",
                        128_000,
                        "won",
                        in_month(3, 19),
                        (78, 64, 41, 15, 0),
                        activities=[
                            Activity(
                                "call",
                                60,
                                "Walked through the current paper process. They lose "
                                "about six hours a week chasing drivers for updates.",
                            ),
                            Activity(
                                "note",
                                12,
                                "Finance signed off on the budget. Only the start "
                                "date is still open.",
                            ),
                        ],
                    ),
                    Deal(
                        "Fleet tracking, south depot",
                        96_000,
                        "negotiation",
                        in_days(18),
                        (52, 40, 23, 6),
                        activities=[
                            Activity(
                                "call",
                                2,
                                "Agreed the scope and the start date. Send the final "
                                "contract for signature.",
                                follow_up_after=5,
                            ),
                        ],
                    ),
                ],
            ),
            Contact(
                "Marcus Webb",
                "Depot Manager",
                "(312) 555-0118",
                "customer",
                430,
                deals=[
                    Deal(
                        "Loading dock tablets",
                        31_000,
                        "won",
                        in_month(11, 14),
                        (46, 39, 25, 9, 0),
                        activities=[
                            Activity(
                                "note",
                                20,
                                "Marcus tried a tablet with gloves on "
                                "and it worked. Rugged cases are a must.",
                            ),
                        ],
                    ),
                ],
            ),
        ],
    ),
    Organization(
        "Cedar & Pine Kitchens",
        "cedarandpine.example.com",
        "Manufacturing",
        "Family-owned cabinet maker, 45 staff. The workshop runs two shifts, so call "
        "in the early afternoon.",
        480,
        [
            Contact(
                "Tom Calder",
                "Owner",
                "(503) 555-0124",
                "customer",
                478,
                [
                    Activity(
                        "note",
                        16,
                        "Prefers a phone call to email. Usually free after lunch.",
                    ),
                ],
                [
                    Deal(
                        "Workshop scheduling system",
                        53_700,
                        "won",
                        in_month(9, 22),
                        (66, 52, 33, 14, 0),
                        activities=[
                            Activity(
                                "email",
                                30,
                                "Sent the proposal with a phased rollout, starting "
                                "with the cutting room.",
                            ),
                        ],
                    ),
                    Deal(
                        "Staff training package",
                        9_800,
                        "won",
                        in_month(1, 11),
                        (27, 22, 15, 7, 0),
                        activities=[
                            Activity(
                                "email",
                                12,
                                "Sent the training outline. Two half days "
                                "suit the workshop better than one full day.",
                            ),
                        ],
                    ),
                ],
            ),
            Contact(
                "Lena Ortiz",
                "Production Manager",
                "(503) 555-0129",
                "qualified",
                95,
                deals=[
                    Deal(
                        "Stock control upgrade",
                        38_500,
                        "proposal",
                        in_days(-4),
                        (48, 37, 19),
                        activities=[
                            Activity(
                                "call",
                                11,
                                "Wants the quote split into two payments. Send the "
                                "revised version.",
                                follow_up_after=7,
                            ),
                        ],
                    ),
                ],
            ),
        ],
    ),
    Organization(
        "Bluestem Dental Partners",
        "bluestemdental.example.com",
        "Healthcare",
        "Five clinics sharing one front office. Any system that holds patient details "
        "needs a security review first.",
        465,
        [
            Contact(
                "Dr. Hannah Kim",
                "Managing Partner",
                "(612) 555-0135",
                "customer",
                460,
                deals=[
                    Deal(
                        "Appointment reminders",
                        22_000,
                        "won",
                        in_month(8, 6),
                        (50, 41, 27, 10, 0),
                        activities=[
                            Activity(
                                "call",
                                33,
                                "About one patient in eight misses an "
                                "appointment. Reminders by text would help most.",
                            ),
                        ],
                    ),
                    Deal(
                        "Front office phone system",
                        72_000,
                        "won",
                        in_month(1, 24),
                        (70, 58, 36, 13, 0),
                        activities=[
                            Activity(
                                "call",
                                34,
                                "Compared our quote with the one from their current "
                                "supplier. Ours is higher but includes support.",
                            ),
                            Activity(
                                "email",
                                10,
                                "Sent two references from other clinics.",
                                follow_up_after=4,
                                done=True,
                            ),
                        ],
                    ),
                ],
            ),
            Contact(
                "Oscar Lindqvist",
                "Practice Administrator",
                "(612) 555-0138",
                "customer",
                300,
                [
                    Activity(
                        "call",
                        4,
                        "Happy with the new phones. Asked for a short refresher for "
                        "two new receptionists.",
                        follow_up_after=10,
                    ),
                ],
                [
                    Deal(
                        "Annual support, five clinics",
                        24_600,
                        "negotiation",
                        in_days(9),
                        (34, 27, 16, 5),
                        probability=90,
                        activities=[
                            Activity(
                                "note",
                                3,
                                "Verbal yes from Dr. Kim. Waiting for the signed copy.",
                            ),
                        ],
                    ),
                ],
            ),
        ],
    ),
    Organization(
        "Prairie Lantern Electric",
        "prairielantern.example.com",
        "Energy",
        "Member-owned electric cooperative. Anything over $100,000 goes to the board, "
        "which meets once a month.",
        450,
        [
            Contact(
                "Denise Okafor",
                "Chief Engineer",
                "(785) 555-0141",
                "customer",
                445,
                deals=[
                    Deal(
                        "Meter reading pilot",
                        41_300,
                        "won",
                        in_month(6, 17),
                        (74, 60, 38, 16, 0),
                        activities=[
                            Activity(
                                "note",
                                22,
                                "Pilot covers 200 meters on two rural lines. "
                                "Success means no manual readings for a month.",
                            ),
                        ],
                    ),
                    Deal(
                        "Grid storage study",
                        185_000,
                        "proposal",
                        in_days(46),
                        (61, 44, 13),
                        activities=[
                            Activity(
                                "email",
                                12,
                                "Sent the full proposal with three options for the "
                                "board to compare.",
                            ),
                            Activity(
                                "call",
                                5,
                                "The board has questions about the second option. "
                                "Prepare a one-page summary before they meet.",
                                follow_up_after=9,
                            ),
                        ],
                    ),
                ],
            ),
            Contact(
                "Ray Whitfield",
                "Purchasing Manager",
                "(785) 555-0146",
                "qualified",
                210,
                [
                    Activity(
                        "email",
                        58,
                        "Shared our insurance certificate and tax form so we can be "
                        "set up as a supplier.",
                    ),
                ],
            ),
        ],
    ),
    Organization(
        "Marlowe Street Books",
        "marlowestreet.example.com",
        "Retail",
        "Three bookshops and a small online store. Tight budgets, but quick to decide.",
        455,
        [
            Contact(
                "Elena Marsh",
                "Owner",
                "(617) 555-0150",
                "customer",
                440,
                deals=[
                    Deal(
                        "Till replacement",
                        7_600,
                        "won",
                        in_month(10, 9),
                        (31, 26, 18, 6, 0),
                        activities=[
                            Activity(
                                "call",
                                10,
                                "Quoted for five tills. She will "
                                "keep the old card readers for now.",
                            ),
                        ],
                    ),
                    Deal(
                        "Online store refresh",
                        18_200,
                        "won",
                        in_month(0, 8),
                        (39, 30, 21, 8, 0),
                        activities=[
                            Activity(
                                "call",
                                20,
                                "Went over the designs together. She wants the event "
                                "calendar on the front page.",
                            ),
                        ],
                    ),
                ],
            ),
        ],
    ),
    Organization(
        "Quarry Road Builders",
        "quarryroad.example.com",
        "Construction",
        "Commercial builder with eight to ten sites running at any time. Site managers "
        "choose their own tools.",
        400,
        [
            Contact(
                "Jamal Rivers",
                "Project Director",
                "(720) 555-0153",
                "customer",
                390,
                deals=[
                    Deal(
                        "Site safety reporting",
                        88_500,
                        "won",
                        in_month(7, 27),
                        (82, 67, 45, 20, 0),
                        activities=[
                            Activity(
                                "note",
                                48,
                                "The two pilot sites filed every report on time. That "
                                "settled it for the directors.",
                            ),
                        ],
                    ),
                    Deal(
                        "Equipment tracking",
                        67_000,
                        "qualified",
                        in_days(38),
                        (29, 14),
                        activities=[
                            Activity(
                                "call",
                                13,
                                "Tools go missing between sites about twice a month. "
                                "Budget is approved for this quarter.",
                            ),
                        ],
                    ),
                ],
            ),
            Contact(
                "Sofia Brandt",
                "Site Manager",
                "(720) 555-0157",
                "qualified",
                160,
                [
                    Activity(
                        "call",
                        8,
                        "Offered to show us round the new site. Check the visit date "
                        "with her.",
                        follow_up_after=4,
                    ),
                ],
            ),
        ],
    ),
    Organization(
        "Saltmarsh Inn",
        "saltmarshinn.example.com",
        "Hospitality",
        "Independent hotel, 72 rooms, with a restaurant and a wedding business. Avoid "
        "calling at check-in time.",
        385,
        [
            Contact(
                "Grace Pemberton",
                "General Manager",
                "(843) 555-0161",
                "customer",
                380,
                deals=[
                    Deal(
                        "Guest wifi upgrade",
                        27_900,
                        "won",
                        in_month(4, 21),
                        (43, 35, 24, 9, 0),
                        activities=[
                            Activity(
                                "email",
                                18,
                                "Sent the site survey. The east "
                                "wing needs four more access points.",
                            ),
                        ],
                    ),
                    Deal(
                        "Event booking system",
                        46_000,
                        "lost",
                        in_month(1, 16),
                        (57, 45, 28, 11, 0),
                        activities=[
                            Activity(
                                "call",
                                1,
                                "They chose a cheaper product. Worth asking again when "
                                "that contract ends in a year.",
                            ),
                        ],
                    ),
                ],
            ),
            Contact(
                "Nikhil Rao",
                "Events Coordinator",
                "(843) 555-0164",
                "lead",
                75,
                [
                    Activity(
                        "email",
                        22,
                        "Asked for a price list for smaller events. Sent the standard "
                        "one.",
                    ),
                ],
            ),
        ],
    ),
    Organization(
        "Fennel & Rye Catering",
        "fennelandrye.example.com",
        "Food service",
        "Caters for offices and weddings. Growing fast and still runs on spreadsheets.",
        250,
        [
            Contact(
                "Amara Diallo",
                "Founder",
                "(404) 555-0168",
                "customer",
                245,
                deals=[
                    Deal(
                        "Order management setup",
                        14_500,
                        "won",
                        in_month(4, 5),
                        (36, 29, 17, 8, 0),
                        activities=[
                            Activity(
                                "call",
                                28,
                                "Showed the order screen. She could see the whole week "
                                "at once for the first time.",
                            ),
                        ],
                    ),
                    Deal(
                        "Kitchen display screens",
                        12_000,
                        "new",
                        in_days(33),
                        (7,),
                        activities=[
                            Activity(
                                "email",
                                6,
                                "Asked for prices for four screens. Find out the size "
                                "of the kitchen first.",
                                follow_up_after=8,
                            ),
                        ],
                    ),
                ],
            ),
        ],
    ),
    Organization(
        "Millrace Credit Union",
        "millrace.example.com",
        "Financial services",
        "Eleven branches. Careful buyers with a long approval process, but loyal once "
        "they have chosen a supplier.",
        370,
        [
            Contact(
                "Victor Hale",
                "Chief Information Officer",
                "(414) 555-0172",
                "customer",
                365,
                deals=[
                    Deal(
                        "Branch network review",
                        64_000,
                        "won",
                        in_month(5, 25),
                        (90, 71, 49, 21, 0),
                        activities=[
                            Activity(
                                "email",
                                40,
                                "Answered the security questionnaire. All 48 questions "
                                "are done.",
                                follow_up_after=6,
                                done=True,
                            ),
                        ],
                    ),
                    Deal(
                        "Branch network renewal",
                        240_000,
                        "negotiation",
                        in_days(27),
                        (68, 50, 31, 10),
                        activities=[
                            Activity(
                                "call",
                                7,
                                "Legal wants a shorter notice period. We can accept 60 "
                                "days.",
                            ),
                            Activity(
                                "email",
                                1,
                                "Sent the contract with the new notice period. Ask "
                                "whether legal is happy with it.",
                                follow_up_after=4,
                            ),
                        ],
                    ),
                ],
            ),
            Contact(
                "Joanne Petrov",
                "Branch Operations Lead",
                "(414) 555-0175",
                "qualified",
                140,
                deals=[
                    Deal(
                        "Queue management screens",
                        33_000,
                        "lost",
                        in_month(2, 12),
                        (41, 28, 0),
                        activities=[
                            Activity(
                                "note",
                                2,
                                "Project is on hold while two branches merge. No budget "
                                "until that is finished.",
                            ),
                        ],
                    ),
                ],
            ),
        ],
    ),
    Organization(
        "Larkmoor School District",
        "larkmoor.example.com",
        "Education",
        "Nine schools. Purchases over $25,000 need three quotes. Installation has to "
        "happen outside term time.",
        340,
        [
            Contact(
                "Beatriz Fonseca",
                "Technology Coordinator",
                "(208) 555-0179",
                "customer",
                330,
                deals=[
                    Deal(
                        "Classroom display rollout",
                        36_400,
                        "won",
                        in_month(2, 18),
                        (76, 59, 37, 12, 0),
                        activities=[
                            Activity(
                                "note",
                                35,
                                "We are one of three quotes. Ours is the only one that "
                                "includes installation.",
                            ),
                        ],
                    ),
                    Deal(
                        "Library catalog system",
                        29_500,
                        "qualified",
                        in_days(-6),
                        (44, 26),
                        activities=[
                            Activity(
                                "call",
                                24,
                                "Four of the nine libraries want to go first. She is "
                                "collecting their book counts.",
                            ),
                        ],
                    ),
                ],
            ),
        ],
    ),
    Organization(
        "Windrow Farm Supply",
        "windrow.example.com",
        "Agriculture",
        "Four stores selling feed, seed and equipment. Planting and harvest are too "
        "busy for new projects.",
        310,
        [
            Contact(
                "Carl Jensen",
                "Store Operations Manager",
                "(515) 555-0186",
                "qualified",
                300,
                deals=[
                    Deal(
                        "Delivery route planning",
                        19_500,
                        "lost",
                        in_month(6, 13),
                        (38, 24, 13, 0),
                        activities=[
                            Activity(
                                "call",
                                14,
                                "The drivers know their routes well and don't "
                                "see the need. A hard one to win.",
                            ),
                        ],
                    ),
                    Deal(
                        "Store inventory system",
                        78_000,
                        "proposal",
                        in_days(21),
                        (42, 30, 9),
                        probability=60,
                        activities=[
                            Activity(
                                "call",
                                8,
                                "Liked the proposal and wants to see it working. Demo "
                                "is set up for all four store managers.",
                                follow_up_after=11,
                            ),
                        ],
                    ),
                ],
            ),
            Contact(
                "Molly Tran",
                "Bookkeeper",
                "(515) 555-0189",
                "lead",
                40,
                [
                    Activity(
                        "note",
                        19,
                        "Handles all supplier invoices. Copy her on anything about "
                        "payment.",
                    ),
                ],
            ),
        ],
    ),
    Organization(
        "Juniper Hollow Veterinary",
        "juniperhollow.example.com",
        "Healthcare",
        "Two animal hospitals, one open around the clock. Found us through Bluestem "
        "Dental Partners.",
        130,
        [
            Contact(
                "Dr. Isaac Moreau",
                "Medical Director",
                "(919) 555-0191",
                "customer",
                125,
                deals=[
                    Deal(
                        "Patient records move",
                        48_500,
                        "won",
                        in_month(0, 4),
                        (54, 42, 26, 9, 0),
                        activities=[
                            Activity(
                                "email",
                                8,
                                "Confirmed that ten years of records can be moved over "
                                "one weekend.",
                            ),
                            Activity(
                                "call",
                                2,
                                "He is ready to sign. Asked for the invoice to be sent "
                                "to the second hospital.",
                            ),
                        ],
                    ),
                ],
            ),
            Contact(
                "Paige Sutherland",
                "Office Manager",
                "(919) 555-0194",
                "lead",
                25,
                deals=[
                    Deal(
                        "Pet owner reminders",
                        8_400,
                        "new",
                        in_days(52),
                        (4,),
                        activities=[
                            Activity(
                                "email",
                                3,
                                "Asked how many reminders they send in a "
                                "month, so we can suggest the right plan.",
                            ),
                        ],
                    ),
                ],
            ),
        ],
    ),
    Organization(
        "Pellwood Property Management",
        "pellwood.example.com",
        "Real estate",
        "Looks after 1,400 apartments in 22 buildings. Met them at a local business "
        "breakfast.",
        350,
        [
            Contact(
                "Renee Castillo",
                "Vice President of Operations",
                "(702) 555-0196",
                "qualified",
                345,
                deals=[
                    Deal(
                        "Tenant portal",
                        115_000,
                        "lost",
                        in_month(8, 20),
                        (47, 33, 17, 0),
                        activities=[
                            Activity(
                                "email",
                                1,
                                "They decided to build it themselves. Offered to help "
                                "if that changes.",
                            ),
                        ],
                    ),
                    Deal(
                        "Maintenance requests app",
                        58_000,
                        "qualified",
                        in_days(64),
                        (20, 8),
                        activities=[
                            Activity(
                                "call",
                                8,
                                "Building their own portal has stalled, so they are "
                                "open to ideas. Repairs come first.",
                            ),
                        ],
                    ),
                ],
            ),
            Contact(
                "Derek Novak",
                "Building Supervisor",
                "(702) 555-0198",
                "lead",
                18,
                [
                    Activity(
                        "email",
                        15,
                        "Sent a short list of questions about how repairs are logged "
                        "today.",
                    ),
                ],
            ),
        ],
    ),
    Organization(
        "Kestrel Point Marine",
        "kestrelpoint.example.com",
        "Manufacturing",
        "Builds and repairs small workboats. New to us, came in through the website.",
        175,
        [
            Contact(
                "Ingrid Solberg",
                "Managing Director",
                "(207) 555-0199",
                "lead",
                170,
                deals=[
                    Deal(
                        "Parts catalog",
                        16_000,
                        "lost",
                        in_month(3, 10),
                        (15, 0),
                        activities=[
                            Activity(
                                "call",
                                3,
                                "Only wanted a rough idea of the cost this time. No "
                                "project behind it yet.",
                            ),
                        ],
                    ),
                    Deal(
                        "Boatyard planning system",
                        142_000,
                        "new",
                        in_days(80),
                        (11,),
                        activities=[
                            Activity(
                                "call",
                                10,
                                "Now has a real project with three yards to plan. Wants "
                                "to start with the repair yard.",
                            ),
                        ],
                    ),
                ],
            ),
        ],
    ),
]


def fill_if_new(engine: sa.Engine, now: datetime) -> bool:
    """Fills a database once in its life, so one that people emptied stays empty."""
    with engine.begin() as connection:
        try:
            # On Postgres, a second start waits here until the first is done.
            connection.execute(app_state.insert().values(FILLED))
        except IntegrityError:
            return False
        insert_sample(connection, now)
    return True


def replace_with_sample_data(engine: sa.Engine, now: datetime) -> None:
    """Deletes every record, whoever added it. All or nothing."""
    with engine.begin() as connection:
        # An update, not "do nothing", as it makes a second replacement wait.
        marker = INSERT[connection.dialect.name](app_state).values(FILLED)
        connection.execute(
            marker.on_conflict_do_update(index_elements=["key"], set_=FILLED)
        )
        for table in (history, activities, deals, contacts, organizations):
            connection.execute(table.delete())
        insert_sample(connection, now)


def insert_sample(connection: sa.Connection, now: datetime) -> None:
    add_or_rename_person(connection, SAMPLE_PERSON)
    entries: list[dict[str, Any]] = []
    # Rounded down, as an activity's time has no seconds.
    now = now.astimezone(UTC).replace(second=0, microsecond=0)
    linked_contacts = insert_organizations(connection, now, entries)
    linked_deals, logged = insert_contacts(connection, now, linked_contacts, entries)
    logged += insert_deals(connection, now, linked_deals, entries)
    insert_activities(connection, now, logged, entries)
    # The history is read in id order. Equal times keep the order they were made in.
    entries.sort(key=lambda entry: entry["at"])
    connection.execute(history.insert(), entries)


@dataclass(frozen=True)
class Logged:
    """An activity with the record it is about, and the day its days count from."""

    activity: Activity
    kind: str
    record_id: int
    counted_from: date


def insert_organizations(
    connection: sa.Connection, now: datetime, entries: list[dict[str, Any]]
) -> list[tuple[Contact, Organization, int]]:
    rows = [
        {
            "name": organization.name,
            "website": f"https://{organization.domain}",
            "industry": organization.industry,
            "notes": organization.notes,
            **audit(moment(now.date(), organization.added_days_ago, now)),
        }
        for organization in SAMPLE
    ]
    ids = insert_all(connection, organizations, rows)
    entries += added_entries("organization", ids, rows)
    return [
        (contact, organization, id)
        for organization, id in zip(SAMPLE, ids, strict=True)
        for contact in organization.contacts
    ]


def insert_contacts(
    connection: sa.Connection,
    now: datetime,
    linked: list[tuple[Contact, Organization, int]],
    entries: list[dict[str, Any]],
) -> tuple[list[tuple[Deal, int, int]], list[Logged]]:
    rows = [
        {
            "name": contact.name,
            "email": email_address(contact.name, organization.domain),
            "phone": contact.phone,
            "job_title": contact.job_title,
            "organization_id": organization_id,
            "status": contact.status,
            **audit(moment(now.date(), contact.added_days_ago, now)),
        }
        for contact, organization, organization_id in linked
    ]
    ids = insert_all(connection, contacts, rows)
    entries += added_entries("contact", ids, rows)
    people = [
        (contact, organization_id, id)
        for (contact, _, organization_id), id in zip(linked, ids, strict=True)
    ]
    return (
        [
            (deal, organization_id, id)
            for contact, organization_id, id in people
            for deal in contact.deals
        ],
        [
            Logged(activity, "contact", id, now.date())
            for contact, _, id in people
            for activity in contact.activities
        ],
    )


def insert_deals(
    connection: sa.Connection,
    now: datetime,
    linked: list[tuple[Deal, int, int]],
    entries: list[dict[str, Any]],
) -> list[Logged]:
    rows = []
    counted_from = []
    for position, (deal, organization_id, contact_id) in enumerate(linked):
        close_date = deal.closes(now.date())
        closed = deal.stage in ("won", "lost")
        counted_from.append(close_date if closed else now.date())
        added_at = moment(counted_from[-1], deal.steps[0], now)
        rows.append(
            {
                "name": deal.name,
                "organization_id": organization_id,
                "contact_id": contact_id,
                "stage": deal.stage,
                "value": deal.value,
                "probability": probabilities(deal)[-1],
                "close_date": close_date,
                "position": position,
                **audit(added_at),
                "changed_at": moment(counted_from[-1], deal.steps[-1], now),
            }
        )
    ids = insert_all(connection, deals, rows)
    entries += added_entries("deal", ids, rows)
    logged = []
    for (deal, _, _), id, day in zip(linked, ids, counted_from, strict=True):
        entries += stage_entries(deal, id, day, now)
        logged += [Logged(activity, "deal", id, day) for activity in deal.activities]
    return logged


def insert_activities(
    connection: sa.Connection,
    now: datetime,
    logged: list[Logged],
    entries: list[dict[str, Any]],
) -> None:
    rows = []
    for item in logged:
        activity = item.activity
        happened_at = moment(item.counted_from, activity.days_ago, now)
        follow_up_on = None
        if activity.follow_up_after is not None:
            days = activity.follow_up_after - activity.days_ago
            follow_up_on = item.counted_from + timedelta(days=days)
        rows.append(
            {
                "type": activity.type,
                "contact_id": None,
                "deal_id": None,
                f"{item.kind}_id": item.record_id,
                "description": activity.description,
                "happened_at": happened_at,
                "follow_up_on": follow_up_on,
                "done": activity.done,
                **audit(happened_at),
            }
        )
        note = f"{activity.type.capitalize()}: {activity.description}"[:100]
        entries.append(
            entry(item.kind, item.record_id, happened_at, "activity_added", note=note)
        )
    connection.execute(activities.insert(), rows)


def insert_all(
    connection: sa.Connection, table: sa.Table, rows: list[dict[str, Any]]
) -> list[int]:
    """The new ids, in the order of the rows."""
    insert = table.insert().returning(table.c.id, sort_by_parameter_order=True)
    return list(connection.scalars(insert, rows))


def moment(counted_from: date, days_ago: int, now: datetime) -> datetime:
    """A time in US working hours that varies by day, and is never after now."""
    day = counted_from - timedelta(days=days_ago)
    number = day.toordinal()
    at = time(15 + number % 7, number * 17 % 60, tzinfo=UTC)
    return min(datetime.combine(day, at), now)


def email_address(name: str, domain: str) -> str:
    first, last = name.removeprefix("Dr. ").lower().split()
    return f"{first}.{last}@{domain}"


def stages_of(deal: Deal) -> list[str]:
    return [*STAGES[: len(deal.steps) - 1], deal.stage]


def probabilities(deal: Deal) -> list[int]:
    """At each stage: the usual one, except that the last may be set by hand."""
    usual = [USUAL_PROBABILITY[stage] for stage in stages_of(deal)]
    if deal.probability is not None:
        usual[-1] = deal.probability
    return usual


def audit(added_at: datetime) -> dict[str, Any]:
    return {
        "added_by": SAMPLE_PERSON.id,
        "added_at": added_at,
        "changed_by": SAMPLE_PERSON.id,
        "changed_at": added_at,
    }


def entry(
    kind: str, record_id: int, at: datetime, action: str, **values: Any
) -> dict[str, Any]:
    # Every row in one batch needs the same columns.
    return {
        "organization_id": None,
        "contact_id": None,
        "deal_id": None,
        f"{kind}_id": record_id,
        "at": at,
        "person_id": SAMPLE_PERSON.id,
        "action": action,
        "changes": [],
        "note": None,
        "from_stage": None,
        "to_stage": None,
        **values,
    }


def added_entries(
    kind: str, ids: list[int], rows: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    return [
        entry(kind, id, row["added_at"], "added")
        for id, row in zip(ids, rows, strict=True)
    ]


def stage_entries(
    deal: Deal, id: int, counted_from: date, now: datetime
) -> list[dict[str, Any]]:
    stages = stages_of(deal)
    chances = probabilities(deal)
    return [
        entry(
            "deal",
            id,
            moment(counted_from, deal.steps[step], now),
            "changed",
            changes=[
                {"field": "stage", "old": stages[step - 1], "new": stages[step]},
                {
                    "field": "probability",
                    "old": chances[step - 1],
                    "new": chances[step],
                },
            ],
            from_stage=stages[step - 1],
            to_stage=stages[step],
        )
        for step in range(1, len(stages))
    ]
