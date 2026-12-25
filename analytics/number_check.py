"""Check that every number in a piece of writing comes from the data.

A writer marks each number with the fact it came from:

    The 10-year yields [5.04%|y10].

The part before the bar is what the reader sees. The part after it is a fact's name.
The checker opens that fact, rounds it the same way, and compares. A number with no
marker is refused, because nobody could trace it.

What this cannot catch: a true number in a wrong sentence, such as "the 2-year yields
[5.04%|y10]". The page shows the fact behind each number, so a reader can spot that.
"""

import re
from datetime import date

MARKER = re.compile(r"\[([^\[\]|]+)\|(\w+)\]")

MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August",
          "September", "October", "November", "December"]
_MONTH = "|".join(f"{name}|{name[:3]}" for name in MONTHS)
NUMBER = re.compile(
    rf"(?P<month>\b(?:{_MONTH})) (?:(?P<day>\d{{1,2}}), )?(?P<year>\d{{4}})\b"
    r"|(?P<sign>(?<![\w.])[+−-])?(?P<dollar>\$)?(?P<digits>\d[\d,]*(?:\.\d+)?)"
    r"(?: ?(?P<unit>%|(?:percent|basis points?|bps?|times|x|million|billion|m|years?)\b|(?:st|nd|rd|th) percentile\b))?"
)

# How each way of writing a unit is stored. Money is always kept in $ millions.
UNITS = {"percent": "%", "%": "%", "bp": "bp", "bps": "bp", "basis point": "bp", "basis points": "bp",
         "x": "x", "times": "x", "year": "years", "years": "years", None: "number"}
MONEY = {"m": 1, "million": 1, "billion": 1000, None: 1e-6}

# "Twenty basis points" and "doubled" are numbers too, and would slip past a search for digits.
_WORDS = ("two three four five six seven eight nine ten eleven twelve fifteen twenty thirty forty fifty "
          "sixty seventy eighty ninety hundred half").split()
SPELLED = re.compile(
    rf"\b(?:{'|'.join(_WORDS)})\b[ -](?:\w+ )?(?:percent|basis|bp|times|years?|months?|weeks?|points?|million|billion)\b"
    r"|\b(?:twice|doubled?|tripled?|halved?)\b", re.I)

DOWN = "fell fall falling down lower dropped declined eased narrowed narrower flatter below".split()
UP = "rose rise risen rising up higher climbed gained increased widened wider steeper above".split()
DIRECTION = re.compile(rf"(?<!-)\b(?:{'|'.join(DOWN + UP)})\b", re.I)


def find_numbers(text):
    """Every number in the text as {text, start, value, unit, step, signed}. A date's value is ISO text."""
    found = []
    for match in NUMBER.finditer(text):
        part = match.groupdict()
        item = {"text": match[0], "start": match.start(), "signed": part["sign"] is not None}
        if part["month"]:
            month = 1 + next(i for i, name in enumerate(MONTHS) if name.startswith(part["month"]))
            day = f"-{int(part['day']):02}" if part["day"] else ""
            found.append({**item, "value": f"{part['year']}-{month:02}{day}", "unit": "date", "step": 0})
            continue
        digits = part["digits"].rstrip(",")
        item["text"] = item["text"].rstrip(",")
        value = float(digits.replace(",", ""))
        step = 10 ** -len(digits.partition(".")[2])      # 4.85 is written to the nearest 0.01
        unit = part["unit"]
        if part["dollar"] or unit in ("m", "million", "billion"):
            scale, unit = MONEY.get(unit, 1), "$m"
            value, step = value * scale, step * scale
        elif unit and unit.endswith("percentile"):
            unit = "percentile"
        else:
            unit = UNITS[unit]
        if part["sign"] in ("−", "-"):
            value = -value
        found.append({**item, "value": value, "unit": unit, "step": step})
    return found


def rounds_to(exact, written, step):
    """True when `written` is `exact` rounded to that many decimals."""
    return abs(exact - written) <= step / 2 + 1e-9


def matches(shown, fact, before="", after=""):
    """Compare what the reader sees with one fact. Returns None if fine, or what is wrong."""
    if fact["unit"] == "text":
        return None if shown.lower() == fact["value"].lower() else "does not repeat the fact word for word"
    numbers = find_numbers(shown)
    if len(numbers) != 1 or numbers[0]["text"] != shown.strip():
        return "is not a single number"
    number, value = numbers[0], fact["value"]
    if number["unit"] != fact["unit"]:
        return f"is written as {number['unit']}, but the fact is in {fact['unit']}"
    if fact["unit"] == "date":
        # "November 2026" may stand for a day in that month
        same = value == number["value"] or (len(number["value"]) == 7 and value.startswith(number["value"]))
        return None if same else f"does not match {value}"
    if fact.get("change") and not number["signed"]:
        # "Fell 7 bp" has no minus sign, so the nearest word has to carry the direction.
        said = DIRECTION.findall(before)[-1:] or DIRECTION.findall(after)[:1]
        if said and value and (said[0].lower() in DOWN) != (value < 0):
            return f"goes the wrong way: the text says {said[0]}, the fact is {value:+g}"
        value = abs(value)
    return None if rounds_to(value, number["value"], number["step"]) else f"does not match {value:g}"


def check(text, facts, names=()):
    """List every problem in the text. An empty list means every number was found in the facts.

    `names` are labels that contain digits but measure nothing, such as "2-year" or "2s10s".
    """
    problems = []
    for match in MARKER.finditer(text):
        shown, key = match.groups()
        if key not in facts:
            problems.append(f"'{shown}' points to '{key}', which is not a fact")
            continue
        # Only words in the same sentence can describe this number
        before = MARKER.sub("", re.split(r"\. ", text[:match.start()])[-1])
        after = MARKER.sub("", re.split(r"\. |\.$", text[match.end():])[0])
        wrong = matches(shown, facts[key], before, after)
        if wrong:
            problems.append(f"'{shown}' {wrong} ({key})")

    rest = MARKER.sub(" ", text)
    for name in sorted(names, key=len, reverse=True):
        rest = re.sub(rf"(?<![\w.]){re.escape(name)}(?!\w)", " ", rest)
    problems += [f"'{item['text']}' has no fact behind it" for item in find_numbers(rest)]
    problems += [f"'{match[0]}' is a number in words, so it cannot be checked" for match in SPELLED.finditer(rest)]
    return problems


def plain(text):
    """The text as a reader sees it, without markers."""
    return MARKER.sub(r"\1", text)


def long_date(iso):
    day = date.fromisoformat(iso)
    return f"{MONTHS[day.month - 1]} {day.day}, {day.year}"
