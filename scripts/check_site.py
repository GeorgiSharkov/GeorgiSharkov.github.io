"""Offline publication checks, plus optional GitHub Pages health checks."""
import json
import re
import sys
from datetime import datetime, timezone, timedelta
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://georgisharkov.github.io/"
FEEDS = {"news": ["cyber-news-data.json"],
         "pulse": ["threat-pulse-data.json", "radware-threat-map.json"]}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def age(timestamp):
    return datetime.now(timezone.utc) - datetime.fromisoformat(timestamp.replace("Z", "+00:00"))


def check_feed_age(name, elapsed, news, live_snapshot):
    # Scheduled Actions runs may be delayed for hours. Keep the publication
    # gate strict and report missed refresh targets separately on the live site.
    max_age_hours = 12 if news or live_snapshot else 6
    require(elapsed < timedelta(hours=max_age_hours), "Stale feed: " + name)
    if live_snapshot and not news and elapsed >= timedelta(hours=6):
        print(f"::warning::Threat Pulse snapshot is {elapsed.total_seconds() / 3600:.1f}h old; missed 6h refresh target")


def validate(name, data, *, live_snapshot=False):
    require(0 < len(data) <= 2_000_000, "Invalid snapshot size")
    obj = json.loads(data)
    elapsed = age(obj["generatedAt"])
    require(elapsed >= -timedelta(minutes=10), "Future snapshot")
    if name == "radware-threat-map.json":
        for window in ("hour", "day"):
            rows = obj["intervals"][window]
            require(isinstance(rows, list) and rows and all(
                re.fullmatch("[A-Za-z]{2,3}", row["name"]) and
                isinstance(row["value"], (int, float)) and 0 <= row["value"] < 1e12
                for row in rows), "Invalid region data")
        if elapsed > timedelta(hours=6):
            print("::warning::Radware historical snapshot retained; check upstream availability")
        return obj
    news = name == "cyber-news-data.json"
    rows = obj["stories" if news else "vulnerabilities"]
    require(isinstance(rows, list) and 0 < len(rows) <= obj["count"], "Invalid feed count")
    check_feed_age(name, elapsed, news, live_snapshot)
    if news:
        require(len(rows) == obj["count"], "Incomplete news snapshot")
        for row in rows:
            url = urlsplit(row["url"])
            require(row["title"].strip() and url.scheme == "https" and url.hostname
                    and not url.username, "Invalid news record")
    else:
        ids = {row["cveID"] for row in rows}
        require(len(ids) == len(rows) and all(re.fullmatch(r"CVE-\d{4}-\d{4,}", x)
                                               for x in ids), "Invalid or duplicate KEV IDs")
        age(obj["dateReleased"])
    return obj


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.links = []
        self.ids = set()
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        if "id" in fields:
            self.ids.add(fields["id"])
        for key in ("href", "src"):
            if fields.get(key):
                self.links.append(urlsplit(fields[key]))


def check_pages():
    pages = {p.name: Page(p.read_text(encoding="utf8")) for p in ROOT.glob("*.html")}
    for name, page in pages.items():
        for url in page.links:
            if url.scheme or url.netloc:
                continue
            dest = unquote(url.path).lstrip("/") or ("index.html" if url.path else name)
            require((ROOT / dest).is_file(), f"{name}: missing {dest}")
            if dest in pages and url.fragment:
                require(unquote(url.fragment) in pages[dest].ids,
                        f"{name}: missing {dest}#{url.fragment}")
    print("Internal links checked:", len(pages))


def live():
    for name in ["index.html", "security.html", ".well-known/security.txt", *sum(FEEDS.values(), [])]:
        with urlopen(BASE + name, timeout=25) as response:
            require(response.status == 200 and response.url.startswith(BASE), "Unexpected response")
            data = response.read(2_000_001)
        if name.endswith(".json"):
            validate(name, data, live_snapshot=True)
        elif name.endswith(".txt"):
            require(b"Contact: mailto:" in data and age(re.search(
                rb"Expires: (\S+)", data).group(1).decode()) < -timedelta(days=30),
                "Renew security.txt")
        else:
            require(b"site-security.js" in data and b"analytics.js" in data, "Missing page controls")


if __name__ == "__main__":
    if "--live" in sys.argv:
        live()
    else:
        check_pages()
