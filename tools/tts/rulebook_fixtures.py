"""Publication responses and object tags for the rulebook tests."""

READER = "dz:reader:"
TITLE = "dz:booknav:"
WHITE_READER = "dz:reader:1"
TOGGLE_BOOKS = "Toggle rulebooks"
WELCOME = "dz:welcome:book:1"
INDEX = "rulebooks/kiss"
GUIDE = {"id": "p" * 32, "edition": 2, "name": "My guide", "slug": "my-guide"}
NOTES = {"id": "q" * 32, "edition": 7, "name": "Field notes", "slug": "field-notes"}
PAIR = [GUIDE, NOTES]
BOOKS = [
    *PAIR,
    {"id": "r" * 32, "edition": 1, "name": "Advanced rules", "slug": "advanced"},
    {"id": "s" * 32, "edition": 3, "name": "Appendix", "slug": "appendix"},
]
VOTE = "Place your pledge face down at the council."


def pdf(book):
    return f"https://dune.zone/published/rulebooks/{book['id']}/editions/{book['edition']}/rulebook.pdf"


def volumes(count):
    return [{**GUIDE, "id": f"{n:032d}", "edition": n, "slug": f"volume-{n}"} for n in range(1, count + 1)]
