"""Verify the two pinned public sources, build a private index and load it via psql."""
import argparse
from collections import Counter, defaultdict
import csv
import gzip
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
import sys
from urllib.request import urlopen
import xml.etree.ElementTree as ET
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data/kcd"
CACHE = ROOT / ".kcd"
# These unnumbered group headers in the KCD-9 sheet are distinct from
# the unnumbered coding instructions, inclusions and exclusions.
GROUPS = {"C00-C97", "C00-C75", "M00-M25", "M40-M54", "M60-M79", "M80-M94",
          "T20-T32", "V01-V99", "W00-X59", "Y40-Y84"}
SUBGROUPS = {"U52-U57", "U60-U63", "U64-U65", "U66-U67", "U69-U70", "U78-U79"}
LEVELS = {3: "category", 4: "subcategory", 5: "detail", 6: "subdetail"}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def digest(data):
    return hashlib.sha256(data).hexdigest()


def acquire(path, source, download):
    if not path.exists() and download:
        with urlopen(source["download"], timeout=90) as response:
            content = response.read()
        require(digest(content) == source["sha256"], f"Unexpected download: {path.name}")
        path.write_bytes(content)
    require(path.exists(), f"Missing {path}. Supply the source file or use --download.")
    require(digest(path.read_bytes()) == source["sha256"], f"Checksum mismatch: {path.name}")


def sheet(book, number, strings):
    # Read cached cell values only. Ignore formulas, formatting and external links.
    with book.open(f"xl/worksheets/sheet{number}.xml") as xml:
        for _, row in ET.iterparse(xml):
            if not row.tag.endswith("}row"):
                continue
            values = {}
            for cell in row.findall("{*}c"):
                value = cell.findtext("{*}v")
                if value:
                    col = re.sub("[0-9]", "", cell.get("r"))
                    values[col] = strings[int(value)] if cell.get("t") == "s" else value
            if int(row.get("r")) > 3:
                yield values
            row.clear()


def compact(code):
    return code.strip().replace(".", "")


def in_range(code, span):
    bounds = span.split("-")
    return bounds[0] <= code[:3] <= bounds[-1]


def hira(path):
    names, restricted = defaultdict(list), set()
    with path.open(encoding="cp949", errors="strict", newline="") as f:
        rows = csv.reader(f, strict=True)
        require(next(rows)[:5] == ["상병기호", "한글명", "영문명", "완전코드구분", "주상병사용구분"], "CSV schema changed")
        for row in rows:
            require(len(row) == 10 and re.fullmatch("[A-Z][0-9A-Z]{2,5}", row[0]) and row[1], "Invalid HIRA row")
            names[row[0]].append((row[1], row[2]))
            if row[4] == "N":
                restricted.add(row[0])
    return names, restricted


def classification(book_path, names, expected):
    nodes = {}
    counts = Counter()

    def add(key, code, level, parent, ko, en, marker="", source="kcd.xlsx"):
        require(key not in nodes and ko, f"Duplicate or unnamed node {key}")
        require(parent in nodes if parent else level in ("chapter", "morphology"), f"Orphan {key} -> {parent}")
        nodes[key] = dict(key=key, code=code, level=level, parent=parent, ko=ko, en=en or None,
                          marker=marker, source=source, aliases=[], position=len(nodes)+1)

    with ZipFile(book_path) as book:
        strings = ["".join(t.text or "" for t in el.iterfind(".//{*}t"))
                   for el in ET.fromstring(book.read("xl/sharedStrings.xml"))]
        chapter = block = None
        groups = []
        for row in sheet(book, 2, strings):
            code = row.get("C", "").strip()
            key = compact(code)
            tag = row.get("B", "").strip()
            head = row.get("A") in ("1", "2")
            # E05.5 has a level but no headword flag. HIRA independently confirms it.
            missing_flag = code == "E05.5" and tag == "세" and row.get("F") == names[key][0][0]
            if head:
                counts["headwords"] += 1
            elif not missing_flag and (code not in GROUPS or "group:" + code in nodes):
                continue
            if tag == "대":
                chapter = "chapter:" + code
                add(chapter, code, "chapter", None, row["F"], row.get("G"))
                counts["chapters"] += 1
                groups, block = [], None
                continue
            require(chapter and in_range(code, nodes[chapter]["code"]), f"Wrong chapter {code}")
            if tag == "중" or code in GROUPS | SUBGROUPS:
                level = "block" if tag == "중" else "group"
                while groups and not all(in_range(x, nodes[groups[-1]]["code"]) for x in code.split("-")):
                    groups.pop()
                parent = block if code in SUBGROUPS else groups[-1] if groups else chapter
                node = level + ":" + code
                add(node, code, level, parent, row["F"], row.get("G"))
                if level == "block":
                    counts["blocks"] += 1
                    block = node
                else:
                    groups.append(node)
                continue
            require(key in names and len(key) in LEVELS, f"Unverified code {code}")
            level = LEVELS[len(key)]
            require(tag == {3: "소", 4: "세", 5: "세세", 6: "세세세"}[len(key)]
                    or (not tag and code == "E11.51"), f"Invalid level {code}")
            require(block and in_range(code, nodes[block]["code"]), f"Wrong block {code}")
            parent = block
            if groups and nodes[groups[-1]]["parent"] == block and in_range(code, nodes[groups[-1]]["code"]):
                parent = groups[-1]
            if len(key) > 3 and key[:3] not in {"U78", "U79", "U86", "U87"}:
                parent = key[:-1]
            if level == "category":
                counts["categories"] += 1
            add(key, code, level, parent, row["F"], row.get("G"), row.get("D", ""))
        for row in sheet(book, 3, strings):
            code = row["A"].strip()
            require(re.fullmatch(r"M\d{4}/\d", code), f"Unknown morphology {code}")
            add(code, code, "morphology", None, row["B"], row.get("C"))
            counts["morphology"] += 1

    # HIRA's additional activity classifications have no separate KCD headword.
    for key in sorted(names.keys() - nodes.keys(), key=lambda code: (len(code), code)):
        require(key[0] in "VWXY" and len(key) >= 4, f"Unexpected HIRA-only code {key}")
        add(key, key, "activity", key[:-1], *names[key][0], source="hira.csv")
    for key, rows in names.items():
        node = nodes[key]
        primary = {node["ko"].strip(), (node["en"] or "").strip()}
        node["aliases"] = list(dict.fromkeys(s for pair in rows for s in pair if s and s.strip() not in primary))
    counts.update(hira_unique=len(names), hira_rows=sum(map(len, names.values())))
    require(dict(counts) == expected, f"Source totals changed: {counts}")
    return nodes


def exclusions(nodes, policy, restricted):
    """Apply exclusions before either manual or derived links, parent first."""
    denied = {}
    for reason, keys in policy["exclude"].items():
        for key in keys:
            require(key in nodes and key not in denied, f"Invalid exclusion {key}")
            denied[key] = reason
    for key, node in nodes.items():
        if node["level"] not in LEVELS.values():
            denied[key] = node["level"]
        elif key[0] in "VWXY":
            denied[key] = "external"
        elif key[0] == "Z":
            denied[key] = "encounter_or_status"
        elif key in restricted or node["marker"] == "*":
            denied[key] = "nonprimary"
        elif key[0] == "R" and key not in {"R05", "R51"}:
            denied[key] = "sign_finding_or_mortality"
        elif key == "U07":
            # Emergency-use heading. Its individually assigned codes are independent.
            denied[key] = "choose_subtype"
        elif key[0] == "U" and not re.fullmatch(r"U(049?|07[012]|109?|86[0-9]|87[0-8])", key):
            # Only assigned disease codes. Future emergency assignments need review.
            denied[key] = "special_purpose"
        elif node["parent"] in denied and nodes[node["parent"]]["level"] in LEVELS.values():
            reason = denied[node["parent"]]
            if reason != "choose_subtype":
                denied[key] = reason
    return denied


# FLUE navigation labels for the public HIRA edition. Ranges below each
# chapter are generated from the available codes, not official block titles.
PUBLIC_CHAPTERS = {
    "A00-B99": "감염과 기생충", "C00-D48": "종양", "D50-D89": "혈액과 면역",
    "E00-E90": "내분비·영양·대사", "F00-F99": "정신건강과 행동", "G00-G99": "신경계",
    "H00-H59": "눈", "H60-H95": "귀", "I00-I99": "심장과 혈관", "J00-J99": "호흡기",
    "K00-K93": "소화기", "L00-L99": "피부", "M00-M99": "근골격·결합조직",
    "N00-N99": "비뇨생식기", "O00-O99": "임신·출산·산후", "P00-P96": "태아·신생아",
    "Q00-Q99": "선천성 질환과 염색체", "R00-R99": "증상과 검사소견",
    "S00-T98": "손상과 중독", "V01-Y98": "사고와 외부 원인", "Z00-Z99": "보건서비스와 건강상태",
    "U00-U99": "특수목적 코드",
}

# Manifestation categories excluded from FLUE reviews. HIRA's claims flag
# alone does not identify these. Keep this decision separate from its labels.
MANIFESTATIONS = frozenset("""
D63 D77 E35 E90 F00 F02 G01 G02 G05 G07 G13 G22 G26 G32 G46 G53 G55 G59 G63 G73 G94 G99
H03 H06 H13 H19 H22 H28 H32 H36 H42 H45 H48 H58 H62 H67 H75 H82 H94 I32 I39 I41 I43 I52
I68 I79 I98 J17 J91 J99 K23 K67 K77 K87 K93 L14 L45 L54 L62 L86 L99 M01 M03 M07 M09 M14
M36 M49 M63 M68 M73 M82 M90 N08 N16 N22 N29 N33 N37 N51 N74 N77 P75
""".split())


def public_classification(names, expected):
    """Build a distributable index solely from the pinned KOGL-1 CSV."""
    require(len(names) == expected["hira_unique"] and sum(map(len, names.values())) == expected["hira_rows"],
            "Unexpected HIRA totals")
    require(MANIFESTATIONS <= names.keys(), "Review non-primary category policy")
    nodes = {}

    def add(key, level, code, parent, ko, en=None, aliases=None):
        require(key not in nodes and ko and (level == "chapter" or parent in nodes), f"Invalid {key} -> {parent}")
        nodes[key] = dict(key=key, code=code, level=level, parent=parent, ko=ko, en=en or None,
                          marker="*" if key[:3] in MANIFESTATIONS else "",
                          source="hira.csv" if key in names else "FLUE", aliases=aliases or [], position=len(nodes)+1)

    by_prefix = defaultdict(list)
    for key in sorted(names):
        by_prefix[key[:2]].append(key)
    for span, title in PUBLIC_CHAPTERS.items():
        chapter = "chapter:" + span
        add(chapter, "chapter", span, None, title)
        for codes in by_prefix.values():
            if not in_range(codes[0], span):
                continue
            first, last = codes[0][:3], codes[-1][:3]
            block = f"block:{first}-{last}"
            roots = [k for k in codes if k[:-1] not in names]
            labels = dict.fromkeys(names[k][0][0] for k in (roots[0], roots[-1]))
            add(block, "block", f"{first}-{last}", chapter, " ~ ".join(labels))
            for key in codes:
                require(in_range(key, span), f"Chapter boundary {key}")
                code = key if len(key) == 3 else key[:3] + "." + key[3:]
                parent = block if len(key) == 3 or key[:3] in {"U78", "U79", "U86", "U87"} else key[:-1]
                ko, en = names[key][0]
                aliases = list(dict.fromkeys(s for pair in names[key][1:] for s in pair if s and s not in (ko, en)))
                add(key, LEVELS[len(key)], code, parent, ko, en, aliases)
    require(not names.keys() - nodes.keys(), "HIRA codes missing from public navigation")
    return nodes


def community(nodes, policy, restricted, seed):
    existing = {entry["slug"] for entry in seed["conditions"]}
    require(existing == set(policy["existing"]) | set(policy["unlinked"]), "Review catalog mapping coverage")
    units, links = {}, {}
    denied = exclusions(nodes, policy, restricted)
    parents = {n["parent"] for n in nodes.values()}
    families = set(policy["families"])
    split = set(policy["splitDetails"])
    for group, keys, size in (("families", families, 3), ("splitDetails", split, 4)):
        require(len(keys) == len(policy[group]), f"Duplicate {group}")
        for key in keys:
            require(len(key) == size and key in parents and key not in denied, f"Invalid {group} {key}")

    def link(code, slug, direct=True):
        key = compact(code)
        node = nodes[key]
        require(key not in links and node["code"] == code, f"Duplicate or invalid mapping {code}")
        require(key not in denied and (key[0] != "R" or slug in existing), f"Ineligible {code}")
        links[key] = dict(key=key, slug=slug, direct=direct)
        return node

    for slug, codes in policy["existing"].items():
        for code in codes:
            link(code, slug)
    for section in ("categories", "specific"):
        for category, codes in policy[section].items():
            for code in codes:
                key = compact(code)
                slug = "kcd-" + key.lower()
                node = link(code, slug)
                require((section == "categories") == (len(key) == 3), f"Wrong policy level {code}")
                require(not any(key.startswith(other) or other.startswith(key) for other in links if other != key),
                        f"Overlapping units {code}")
                common = policy["common"].get(code)
                if common:
                    require(common["source"].startswith("https://") or common["name"] in node["aliases"], code)
                    if common["name"] not in node["aliases"]:
                        node["aliases"].append(common["name"])
                units[slug] = dict(slug=slug, name=common["name"] if common else node["ko"],
                                   category=category, code=code, kind="disease")
    for code, term in policy["searchOnly"].items():
        key = compact(code)
        require(key in links and term["source"].startswith("https://"), f"Unverified alias {code}")
        if term["alias"] not in nodes[key]["aliases"]:
            nodes[key]["aliases"].append(term["alias"])
    for code, extra in policy["additionalLinks"].items():
        for child in extra:
            require(compact(child).startswith(compact(code)), f"Invalid crosswalk {child}")
            link(child, links[compact(code)]["slug"], False)
    # Preserve the original crosswalk. Only approved families group a whole
    # category. Mixed branches split again where a detail names a diagnosis.
    categories = {"G": "pain", "J": "respiratory", "K": "digestive", "L": "skin", "M": "injury"}
    for key, node in nodes.items():
        node["reason"] = denied.get(key)
        if key in denied:
            continue
        parent = node["parent"]
        if key in links:
            require(not links[key]["direct"] or parent not in links, f"Overlapping units {key}")
        elif key in split or (len(key) == 3 and key in parents and key not in families):
            require(parent not in links, f"Split under grouped unit {key}")
            node["reason"] = "choose_subtype"
        elif parent in links:
            link(node["code"], links[parent]["slug"], False)
        else:
            slug = "kcd-" + key.lower()
            link(node["code"], slug)
            category = "eyes" if "H00" <= key[:3] <= "H59" else categories.get(key[0], "kcd")
            kind = "injury" if key[0] in "ST" else "condition" if key[0] in "OPQ" else "disease"
            units[slug] = dict(slug=slug, name=node["ko"].strip(), category=category,
                               code=node["code"], kind=kind)
    # These distinct diagnoses have identical Korean titles or lose +/- in
    # search normalization. Disambiguate the display only, never edit the source.
    for key in policy["qualifyName"]:
        unit = units["kcd-" + key.lower()]
        unit["name"] = f'{unit["name"]} ({unit["code"]})'
    reachable = set(links)
    for key, node in reversed(nodes.items()):
        if node["reason"] == "choose_subtype":
            require(key in reachable, f"No eligible subtype under {key}")
        if key in reachable:
            reachable.add(node["parent"])
    return units, links


def payload(release, policy, cache):
    names, restricted = hira(cache / "hira.csv")
    if release.get("edition") == "hira-public":
        nodes = public_classification(names, release["expected"])
    else:
        nodes = classification(cache / "kcd.xlsx", names, release["expected"])
    units, links = community(nodes, policy, restricted, read_json(ROOT / "data/catalog.json"))
    report = dict(version=release["version"], revision=release["revision"], records=len(nodes),
                  levels=Counter(n["level"] for n in nodes.values()), kcd_units=len(units),
                  units_by_level=Counter(nodes[compact(u["code"])]["level"] for u in units.values()),
                  mapped=len(links), unmapped=Counter(n["reason"] for n in nodes.values() if n["reason"]),
                  repeated_hira_codes=sum(len(v)-1 for v in names.values()),
                  identical_hira_names=sum(len(v)-len(set(v)) for v in names.values()),
                  unlinked=policy["unlinked"])
    return report, [list(nodes.values()), list(units.values()), list(links.values())]


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--download", action="store_true", help="Fetch missing pinned files into .kcd")
    parser.add_argument("--hira-public", action="store_true", help="Use only HIRA data and FLUE navigation for public hosting")
    parser.add_argument("--export-public", action="store_true", help="Build FLUE's read-only HIRA search snapshot")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--apply", action="store_true", help="Commit after validation")
    mode.add_argument("--dry-run", action="store_true", help="Roll back the transaction after database validation")
    parser.add_argument("--cache", type=Path, default=CACHE, help="Local input and report directory")
    parser.add_argument("--container", help="Supabase DB Docker container, otherwise use local psql and PG* env")
    parser.add_argument("--release", type=Path, default=DATA / "release.json")
    parser.add_argument("--policy", type=Path, default=DATA / "community.json")
    args = parser.parse_args()
    require(not args.export_public or args.hira_public, "Only the HIRA public edition can be exported")
    release, policy = read_json(args.release), read_json(args.policy)
    require(policy["version"] == release["version"], "Policy version mismatch")
    args.cache.mkdir(parents=True, exist_ok=True)
    if args.hira_public:
        release = dict(release, edition="hira-public", revision=release["revision"] + "+hira-public.1",
                       sources={"hira.csv": release["sources"]["hira.csv"]})
    for file in release["sources"]:
        acquire(args.cache / file, release["sources"][file], args.download)
    report, tables = payload(release, policy, args.cache)
    if args.export_public:
        nodes, units, links = tables
        require(all(n["source"] in {"hira.csv", "FLUE"} for n in nodes), "Unexpected export source")
        fields = ("key", "code", "level", "parent", "ko", "en", "marker", "aliases")
        snapshot = dict(version=release["version"], revision=release["revision"], source=release["sources"]["hira.csv"],
                        nodes=[{k: n[k] for k in fields} for n in nodes], units=units, links=links)
        (DATA / "hira-public.json.gz").write_bytes(gzip.compress(
            json.dumps(snapshot, ensure_ascii=False, separators=(",", ":")).encode(), mtime=0))
    encoded = [json.dumps(rows, ensure_ascii=False, separators=(",", ":")) for rows in tables]
    metadata = dict(release=release, policy=policy, report=report,
                    fingerprint=digest("\n".join(encoded).encode()))
    if args.apply or args.dry_run or args.container:
        # psql COPY CSV, not SQL interpolation. Each field is one JSON value.
        out = io.StringIO()
        sql = (ROOT / "scripts/import-kcd.sql").read_text(encoding="utf-8")
        start, end = sql.split("-- SOURCE ROWS")
        out.write(start)
        writer = csv.writer(out, lineterminator="\n", quoting=csv.QUOTE_ALL)
        for value in [json.dumps(metadata, ensure_ascii=False), *encoded]:
            writer.writerow([value])
        out.write("\\.\n" + end + ("\ncommit;\n" if args.apply else "\nrollback;\n"))
        command = ["psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1"]
        if args.container:
            command = ["docker", "exec", "-i", args.container, *command, "-U", "postgres", "-d", "postgres"]
        result = subprocess.run(command, input=out.getvalue().encode(), stdout=subprocess.PIPE, check=True)
        report["database"] = json.loads(result.stdout)
    report["mode"] = "committed" if args.apply else "rolled back" if args.container or args.dry_run else "validation only"
    output = json.dumps(report, ensure_ascii=False, indent=2)
    (args.cache / ("import.json" if args.apply else "dry-run.json")).write_text(output + "\n", encoding="utf-8")
    print(output)


if __name__ == "__main__":
    try:
        run()
    except (ValueError, KeyError, OSError, subprocess.CalledProcessError) as error:
        sys.exit(str(error))
