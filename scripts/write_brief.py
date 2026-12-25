"""Write the morning brief. Run with: python -m scripts.write_brief

The rule-based brief always works and needs nothing extra. If ANTHROPIC_API_KEY is set and the
SDK is installed (pip install -r requirements-ai.txt), Claude is asked for a better version.
It is saved only when every number in it matches a fact. Otherwise the rule-based one is saved,
along with the reason.
"""

import json
import os

from analytics.brief import NAMES, PARAGRAPHS, TRADE_PARTS, build_facts, check_brief, write_by_rules
from scripts.build_defaults import DATA, read_bonds

MODEL = "claude-opus-5-6"
RULES = "rules"

INSTRUCTIONS = """You write a one-page credit morning brief for a student who is preparing for a fixed income internship.

You get a list of facts and a plain draft. Write a better brief: say what matters most first, connect the \
Treasury curve, money markets and credit, and explain why each move matters. Use only the facts you are given.

Every number must be written as [what the reader sees|fact name], such as [4.85%|y2]. Rules for numbers:
- Use the fact's own unit. You may round to fewer decimals. Write no number that is not in the facts.
- Do not calculate new numbers, and do not write numbers as words. Do not write "doubled" or "half".
- Dates are numbers too. Write them as [December 24, 2026|date_rates], always with the year.
- Facts marked "change" are written without a minus sign after a word such as "rose" or "fell".
- Other negative facts keep their minus sign.
- Text facts, such as a company name, are copied word for word in the same marker.
- These labels need no marker: {names}.

Style: short, plain sentences in sentence case. Explain a term the first time you use it. No sales language, \
no long dashes, no arrows. Keep the whole brief under 450 words.

Give two trade ideas for learning, each with the reasoning, the risk, and what would prove it wrong. The bonds \
and companies are invented, so say "made-up" wherever you use one. Do not address the reader as a client, \
do not promise a result, and do not give advice."""

TEXT = {"type": "string"}


def an_object(properties):
    return {"type": "object", "properties": properties, "required": list(properties), "additionalProperties": False}


SCHEMA = an_object({
    "headline": TEXT,
    **{name: TEXT for name in PARAGRAPHS},
    "watch": {"type": "array", "items": TEXT},
    "trades": {"type": "array", "items": an_object({part: TEXT for part in TRADE_PARTS})},
})


class NoBrief(Exception):
    """Claude's version cannot be used. The message says why."""


def ask_claude(client, facts, draft):
    """One request to Claude. Returns the brief and the name of the model that wrote it."""
    response = client.beta.messages.create(
        model=MODEL,
        max_tokens=16000,
        system=INSTRUCTIONS.format(names=", ".join(NAMES)),
        messages=[{"role": "user", "content": json.dumps({"facts": facts, "draft": draft}, ensure_ascii=False)}],
        output_config={"effort": "medium", "format": {"type": "json_schema", "schema": SCHEMA}},
        # If a safety check declines the request, the API tries another model by itself
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
    )
    # Look at why it stopped before trusting any text
    if response.stop_reason == "refusal":
        raise NoBrief("Claude declined to write it")
    if response.stop_reason == "schema_enforcement_failed":
        raise NoBrief("Claude's answer did not fit the required layout")
    if response.stop_reason == "max_tokens":
        raise NoBrief("Claude's answer was cut off")
    if response.stop_reason != "end_turn":
        raise NoBrief(f"Claude stopped early ({response.stop_reason})")
    text = next((block.text for block in reversed(response.content) if block.type == "text"), None)
    if text is None:
        raise NoBrief("Claude sent no text")
    try:
        return json.loads(text), response.model
    except json.JSONDecodeError:
        raise NoBrief("Claude's answer was not valid JSON") from None


def try_claude(sdk, facts, draft):
    """Ask, turn each kind of failure into a plain reason, then check the numbers."""
    try:
        brief, model = ask_claude(sdk.Anthropic(), facts, draft)
    except sdk.AuthenticationError:
        raise NoBrief("the API key was not accepted") from None
    except sdk.PermissionDeniedError:
        raise NoBrief("the API key may not use this model") from None
    except sdk.NotFoundError:
        raise NoBrief(f"the model {MODEL} was not found") from None
    except sdk.BadRequestError:
        raise NoBrief("the API did not accept the request") from None
    except sdk.RateLimitError:
        raise NoBrief("the API was too busy") from None
    except sdk.APIStatusError as problem:
        raise NoBrief(f"the API returned an error ({problem.status_code})") from None
    except sdk.APIConnectionError:      # includes timeouts
        raise NoBrief("the API could not be reached") from None
    problems = check_brief(brief, facts)
    if problems:
        print("The checker refused Claude's version:", *problems, sep="\n  ")
        raise NoBrief(f"its version failed the checker, first at {problems[0]}")
    return brief, model


def write(facts, sdk=None):
    """Pick the version to publish. `sdk` is the anthropic package, or None to use rules only."""
    draft = write_by_rules(facts)
    problems = check_brief(draft, facts)
    if problems:
        raise SystemExit("The rule-based brief failed its own checker:\n  " + "\n  ".join(problems))
    author, note, brief = RULES, None, draft
    if sdk:
        try:
            brief, author = try_claude(sdk, facts, draft)
        except NoBrief as reason:
            note = f"Claude was asked for a version, but {reason}."
    return {"date": facts["date_rates"]["value"], "written_by": author, "note": note, "brief": brief, "facts": facts}


def load_sdk():
    if not os.environ.get("ANTHROPIC_API_KEY"):
        print("No ANTHROPIC_API_KEY, so the brief is written by rules.")
        return None
    try:
        import anthropic
    except ImportError:
        print("The anthropic package is missing, so the brief is written by rules.")
        return None
    return anthropic


def main():
    read = lambda name: json.loads((DATA / name).read_text())
    facts = build_facts(read("treasury.json"), read("history.json"), read("markets.json"), read_bonds())
    path = DATA / "brief.json"
    old = read("brief.json") if path.exists() else {}
    if old.get("facts") == facts and old["written_by"] != RULES and not check_brief(old["brief"], facts):
        return print("Nothing has changed since Claude wrote the last brief, so it was kept.")   # no second charge
    result = write(facts, load_sdk())
    path.write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n")
    print(f"Brief for {result['date']}, written by {result['written_by']}.", result["note"] or "")


if __name__ == "__main__":
    main()
