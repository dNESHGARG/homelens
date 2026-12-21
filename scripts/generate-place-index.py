"""Generate offline Census place points and conservative Bay Area membership."""
import csv
import gzip
import io
import json
import re
import sys
import zipfile
from pathlib import Path

gazetteer, counties, destination = sys.argv[1:]
bay = {"Alameda", "Contra Costa", "Marin", "Napa", "San Francisco", "San Mateo", "Santa Clara", "Solano", "Sonoma"}
with open(counties, encoding="utf-8-sig") as f:
    county_rows = {r["STATEFP"] + r["PLACEFP"]: r for r in csv.DictReader(f, delimiter="|")}
with zipfile.ZipFile(gazetteer) as z:
    rows = list(csv.DictReader(io.TextIOWrapper(z.open(z.namelist()[0]), encoding="utf-8-sig"), delimiter="|"))
# The Census San Francisco boundary includes substantial ocean and islands.
# Use a documented inhabited-place reference instead of its offshore point.
overrides = {"0667000": (37.77493, -122.41942)}
records = []
for r in rows:
    r = {k.strip(): v.strip() for k, v in r.items()}
    # Only known legal/statistical descriptions; no fuzzy matching.
    m = re.fullmatch(r"(.+) (?:city|town|village|borough|CDP|municipality)", r["NAME"])
    if not m:
        continue
    county = county_rows.get(r["GEOID"])
    member = False
    if r["USPS"] == "CA" and county and county["PLACENAME"] == r["NAME"]:
        names = {s.strip().removesuffix(" County") for s in re.split(r"[,;]", county["COUNTIES"])}
        member = bool(names) and names <= bay
    point = overrides.get(r["GEOID"])
    # A water-dominated place point cannot reliably approximate the city center.
    usable = point is not None or int(r["AWATER"]) <= int(r["ALAND"])
    lat, lon = point or (float(r["INTPTLAT"]), float(r["INTPTLONG"]))
    records.append([r["USPS"], m[1], r["GEOID"], lat, lon, int(member), int(usable), int(point is not None)])
with Path(destination).open("wb") as f:
    with gzip.GzipFile(filename="", fileobj=f, mode="wb", mtime=0) as g:
        g.write(json.dumps(records, ensure_ascii=False, separators=(",", ":")).encode())
print(f"{len(records)} places; {sum(r[5] for r in records)} Bay Area matches")
