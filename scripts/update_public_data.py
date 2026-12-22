#!/usr/bin/env python3
"""Fail-closed updater for dated CIL daily figures published in CMPDI HTML tables."""

from __future__ import annotations

import json
import os
import re
import sys
from datetime import date, datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import URLError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "data" / "operations.json"
SOURCE_URL = "https://coaldashboard.cmpdi.co.in/dashboard.php"
MAX_BYTES = 5_000_000


class TableParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.tables: list[list[list[str]]] = []
        self._table: list[list[str]] | None = None
        self._row: list[str] | None = None
        self._cell: list[str] | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "table":
            self._table = []
            self.tables.append(self._table)
        elif tag == "tr" and self._table is not None:
            self._row = []
            self._table.append(self._row)
        elif tag in {"td", "th"} and self._row is not None:
            self._cell = []

    def handle_data(self, data: str) -> None:
        if self._cell is not None:
            self._cell.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag in {"td", "th"} and self._row is not None and self._cell is not None:
            self._row.append(" ".join("".join(self._cell).split()))
            self._cell = None
        elif tag == "tr":
            self._row = None
        elif tag == "table":
            self._table = None


def parse_date(value: str) -> date | None:
    value = value.strip()
    patterns = ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%d.%m.%Y")
    for pattern in patterns:
        try:
            return datetime.strptime(value, pattern).date()
        except ValueError:
            pass
    return None


def normalize(value: str) -> str:
    return re.sub(r"\s+", " ", value.casefold()).strip()


def find_column(headers: list[str], pattern: str) -> int | None:
    return next((i for i, header in enumerate(headers) if re.search(pattern, normalize(header))), None)


def find_unit(header: str) -> str | None:
    text = normalize(header)
    if re.search(r"\blakh\s+ton(?:ne|nes)?\b", text):
        return "lakh tonnes"
    if re.search(r"\b(?:mt|million\s+ton(?:ne|nes)?)\b", text):
        return "million tonnes"
    if re.search(r"\b(?:ton(?:ne|nes)?|t)\b", text):
        return "tonnes"
    return None


def parse_number(value: str) -> str | None:
    match = re.search(r"(?<![\w.])\d[\d,]*(?:\.\d+)?", value)
    if not match:
        return None
    number = match.group(0).replace(",", "")
    try:
        return str(float(number)).rstrip("0").rstrip(".") if "." in number else str(int(number))
    except ValueError:
        return None


def extract_latest(html: str) -> dict[str, tuple[str, str, str]]:
    parser = TableParser()
    parser.feed(html)
    found: dict[str, tuple[date, str, str]] = {}
    for table in parser.tables:
        for header_index, headers in enumerate(table):
            date_column = find_column(headers, r"\bdate\b")
            production_column = find_column(headers, r"\bproduction\b")
            offtake_column = find_column(headers, r"\boff.?take\b")
            if None in (date_column, production_column, offtake_column):
                continue
            production_unit = find_unit(headers[production_column])
            offtake_unit = find_unit(headers[offtake_column])
            if not production_unit or not offtake_unit:
                continue
            for row in table[header_index + 1:]:
                required = max(date_column, production_column, offtake_column)
                if len(row) <= required:
                    continue
                report_date = parse_date(row[date_column])
                if not report_date or report_date > datetime.now(timezone.utc).date():
                    continue
                for key, column, unit in (
                    ("production", production_column, production_unit),
                    ("offtake", offtake_column, offtake_unit),
                ):
                    value = parse_number(row[column])
                    if value and (key not in found or report_date > found[key][0]):
                        found[key] = (report_date, value, unit)
    return {
        key: (value, unit, report_date.isoformat())
        for key, (report_date, value, unit) in found.items()
    }


def fetch_source() -> str:
    request = Request(SOURCE_URL, headers={"User-Agent": "coal-india-public-dashboard/1.0"})
    with urlopen(request, timeout=25) as response:
        body = response.read(MAX_BYTES + 1)
    if len(body) > MAX_BYTES:
        raise ValueError("Source response exceeded the size limit")
    return body.decode("utf-8", errors="replace")


def main() -> int:
    try:
        html = fetch_source()
        figures = extract_latest(html)
    except (OSError, URLError, TimeoutError, ValueError) as error:
        print(f"Source unavailable or unreadable; keeping existing values and dates: {error}")
        return 0
    if not figures:
        print("No explicitly dated production/offtake table with units found; keeping existing values and dates.")
        return 0

    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    retrieved_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    changed = False
    for name, (value, unit, published_date) in figures.items():
        old = data["cilDailyMetrics"][name]
        old_date = parse_date(old.get("publishedDate") or "")
        new_date = parse_date(published_date)
        if old_date and new_date and new_date < old_date:
            print(f"Skipped older {name} figure dated {published_date}; retaining {old['publishedDate']}.")
            continue
        if (
            old.get("value") == value
            and old.get("unit") == unit
            and old.get("publishedDate") == published_date
        ):
            continue
        replacement = {
            "value": value,
            "unit": unit,
            "publishedDate": published_date,
            "sourceUrl": SOURCE_URL,
            "retrievedAt": retrieved_at,
        }
        if old != replacement:
            data["cilDailyMetrics"][name] = replacement
            changed = True
    if changed:
        data["metadata"]["lastUpdated"] = retrieved_at
        temporary_path = DATA_PATH.with_suffix(".json.tmp")
        temporary_path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        os.replace(temporary_path, DATA_PATH)
        print(f"Updated source-dated CIL metrics: {', '.join(sorted(figures))}")
    else:
        print("No newer source-dated figures; existing values and dates are unchanged.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
