import base64
import gzip
import json
import os
from datetime import datetime, timezone, timedelta
from pathlib import Path
import sys
import io
from contextlib import redirect_stdout
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from feed_transfer import FEEDS, unpack, validate


class PublicationTests(unittest.TestCase):
    def setUp(self):
        self.now = datetime.now(timezone.utc)
        self.news = {"generatedAt": self.now.isoformat(), "count": 1,
                     "stories": [{"title": "Example", "url": "https://example.org/"}]}

    def test_news(self):
        validate(FEEDS["news"][0], json.dumps(self.news))
        self.news["stories"][0]["url"] = "file:///example"
        with self.assertRaises(ValueError):
            validate(FEEDS["news"][0], json.dumps(self.news))

    def test_stale(self):
        self.news["generatedAt"] = (self.now - timedelta(days=1)).isoformat()
        with self.assertRaisesRegex(ValueError, "Stale"):
            validate(FEEDS["news"][0], json.dumps(self.news))

    def test_duplicate_ids(self):
        kev = {"generatedAt": self.now.isoformat(), "count": 2,
               "vulnerabilities": [{"cveID": "CVE-2020-0001"}] * 2}
        with self.assertRaisesRegex(ValueError, "duplicate"):
            validate(FEEDS["pulse"][0], json.dumps(kev))

    def test_live_kev_delay_warns_but_does_not_relax_publication(self):
        kev = {"generatedAt": (self.now - timedelta(hours=8)).isoformat(),
               "dateReleased": self.now.isoformat(), "count": 1,
               "vulnerabilities": [{"cveID": "CVE-2020-0001"}]}
        data = json.dumps(kev)
        with self.assertRaisesRegex(ValueError, "Stale"):
            validate(FEEDS["pulse"][0], data)
        output = io.StringIO()
        with redirect_stdout(output):
            validate(FEEDS["pulse"][0], data, live_snapshot=True)
        self.assertIn("missed 6h refresh target", output.getvalue())

    def test_live_kev_hard_limit(self):
        kev = {"generatedAt": (self.now - timedelta(hours=12, minutes=1)).isoformat(),
               "dateReleased": self.now.isoformat(), "count": 1,
               "vulnerabilities": [{"cveID": "CVE-2020-0001"}]}
        with self.assertRaisesRegex(ValueError, "Stale"):
            validate(FEEDS["pulse"][0], json.dumps(kev), live_snapshot=True)

    def test_path_allowlist(self):
        snapshot = base64.b64encode(gzip.compress(b'{"index.html":"unexpected"}')).decode()
        with patch.dict(os.environ, SNAPSHOT=snapshot), self.assertRaisesRegex(ValueError, "Unexpected files"):
            unpack(FEEDS["news"])
