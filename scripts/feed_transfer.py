"""Transfer a small, fixed set of JSON files between isolated Actions jobs."""
import base64
import gzip
import io
import json
import os
import sys

from check_site import FEEDS, ROOT, age, require, validate


def pack(names):
    payload = {}
    for name in names:
        data = (ROOT / name).read_bytes()
        validate(name, data)
        payload[name] = data.decode()
    encoded = base64.b64encode(gzip.compress(json.dumps(payload).encode())).decode()
    require(len(encoded) < 100000, "Snapshot exceeds job environment limit")
    with open(os.environ["GITHUB_OUTPUT"], "a") as output:
        print("snapshot=" + encoded, file=output)


def unpack(names):
    compressed = base64.b64decode(os.environ["SNAPSHOT"], validate=True)
    with gzip.GzipFile(fileobj=io.BytesIO(compressed)) as stream:
        raw = stream.read(4000001)
    require(len(raw) <= 4000000, "Snapshot too large")
    payload = json.loads(raw)
    require(set(payload) == set(names), "Unexpected files")
    for name in names:
        data = payload[name].encode()
        new = validate(name, data)
        dest = ROOT / name
        old = json.loads(dest.read_bytes())
        if age(new["generatedAt"]) >= age(old["generatedAt"]):
            continue
        if name == "threat-pulse-data.json":
            require(age(new["dateReleased"]) <= age(old["dateReleased"]), "KEV rollback")
        dest.write_bytes(data)


if __name__ == "__main__":
    {"pack": pack, "unpack": unpack}[sys.argv[1]](FEEDS[sys.argv[2]])
