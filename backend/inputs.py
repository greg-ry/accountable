"""The kinds of value a request may hold."""

from typing import Annotated

from pydantic import AfterValidator, Field, StringConstraints


def without_nul(text: str) -> str:
    # Postgres can't store this character in text.
    if "\0" in text:
        raise ValueError("Text can't contain a null character")
    return text


def none_if_empty(text: str | None) -> str | None:
    return text or None


Text = Annotated[
    str, StringConstraints(strip_whitespace=True), AfterValidator(without_nul)
]

RecordId = Annotated[int, Field(ge=1, le=2_147_483_647)]
Name = Annotated[Text, Field(min_length=1, max_length=200)]
ShortText = Annotated[
    Annotated[Text, Field(max_length=200)] | None, AfterValidator(none_if_empty)
]
LongText = Annotated[
    Annotated[Text, Field(max_length=10_000)] | None, AfterValidator(none_if_empty)
]
