"""Importer checks. Run after the checksum-pinned download, without a database."""
from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from scripts import kcd


class ImportTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.release = kcd.read_json(kcd.DATA / "release.json")
        cls.policy = kcd.read_json(kcd.DATA / "community.json")
        for name, source in cls.release["sources"].items():
            kcd.acquire(kcd.CACHE / name, source, False)
        cls.names, cls.restricted = kcd.hira(kcd.CACHE / "hira.csv")
        cls.nodes = kcd.classification(kcd.CACHE / "kcd.xlsx", cls.names, cls.release["expected"])
        cls.seed = kcd.read_json(kcd.ROOT / "data/catalog.json")
        cls.units, cls.links = kcd.community(cls.nodes, cls.policy, cls.restricted, cls.seed)

    def test_checksum_failure_precedes_parsing(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "kcd.xlsx"
            path.write_bytes(b"")
            with self.assertRaisesRegex(ValueError, "Checksum mismatch"):
                kcd.acquire(path, self.release["sources"][path.name], False)

    def test_all_codes_and_hierarchy(self):
        self.assertEqual(len(self.nodes), 46108)
        self.assertFalse(self.names.keys() - self.nodes.keys())
        self.assertEqual(self.nodes["C50"]["parent"], "block:C50")
        self.assertEqual(self.nodes["E055"]["parent"], "E05")
        self.assertEqual(self.nodes["U780"]["parent"], "group:U78-U79")
        for key, node in self.nodes.items():
            if node["parent"]:
                self.assertLess(self.nodes[node["parent"]]["position"], node["position"], key)

    def test_public_edition_only_uses_hira_and_preserves_every_review_destination(self):
        nodes = kcd.public_classification(self.names, self.release["expected"])
        self.assertEqual({key for key, n in nodes.items() if n["source"] == "hira.csv"}, self.names.keys())
        self.assertTrue(all(n["source"] in {"FLUE", "hira.csv"} for n in nodes.values()))
        for key, values in self.names.items():
            self.assertEqual((nodes[key]["ko"], nodes[key]["en"] or ""), values[0], key)
        units, links = kcd.community(nodes, self.policy, self.restricted, self.seed)
        self.assertEqual(self.links, links)
        self.assertEqual(self.units.keys(), units.keys())
        for slug, unit in units.items():
            self.assertEqual(unit["code"], self.units[slug]["code"])

    def test_duplicate_and_unverified_links_fail_closed(self):
        for code in ("J00", "Z00", "V0100", "B95", "O80", "T31", "U11", "R50", "I69"):
            policy = deepcopy(self.policy)
            policy["categories"]["kcd"].append(code)
            with self.assertRaises(ValueError):
                kcd.community(self.nodes, policy, self.restricted, self.seed)
        policy = deepcopy(self.policy)
        policy["families"].append("G47")
        with self.assertRaisesRegex(ValueError, "Overlapping units|Split under grouped"):
            kcd.community(self.nodes, policy, self.restricted, self.seed)

    def test_all_review_destinations_and_exclusions(self):
        self.assertEqual(len(self.units), 5722)
        self.assertEqual(len(self.links), 13385)
        direct = {link["slug"] for link in self.links.values() if link["direct"]}
        self.assertEqual(direct, self.units.keys() | self.policy["existing"].keys())
        reachable = set(self.links)
        for key, node in reversed(self.nodes.items()):
            if key in reachable:
                reachable.add(node["parent"])
        for key, node in self.nodes.items():
            self.assertEqual(key in self.links, node["reason"] is None, key)
            if node["reason"] == "choose_subtype":
                self.assertTrue(key in reachable, key)
            if (key in self.restricted or node["marker"] == "*" or node["level"] not in kcd.LEVELS.values()
                    or key[0] in "VWXYZ" or (key[0] == "R" and key not in {"R05", "R51"})):
                self.assertNotIn(key, self.links, key)
            if key in self.links and not self.links[key]["direct"]:
                self.assertEqual(self.links[key]["slug"], self.links[node["parent"]]["slug"], key)
        for key in ("B96", "O800", "O82", "P00", "T310", "U08", "U099", "U11", "U12", "U82",
                    "U99", "U780", "Y40", "Z00", "Z23", "Z99", "F54", "I69", "K929"):
            self.assertTrue(key in self.nodes, key)
            self.assertNotIn(key, self.links)

    def test_existing_identities_and_variants(self):
        for slug, codes in self.policy["existing"].items():
            for code in codes:
                self.assertEqual(self.links[kcd.compact(code)]["slug"], slug)
        for section in ("categories", "specific"):
            for category, codes in self.policy[section].items():
                for code in codes:
                    key = kcd.compact(code)
                    slug = "kcd-" + key.lower()
                    self.assertEqual(self.links[key]["slug"], slug)
                    self.assertEqual(self.units[slug]["category"], category)
        for code, slug in (("E1151", "kcd-e11"), ("S0600", "kcd-s060"), ("H0411", "dry-eye"),
                           ("U071", "covid-19"), ("U049", "kcd-u04"), ("M3520", "kcd-m352")):
            self.assertEqual(self.links[code]["slug"], slug)
        self.assertEqual(self.units["kcd-s060"]["kind"], "injury")
        self.assertEqual(self.units["kcd-q210"]["kind"], "condition")

    def test_distinct_review_units(self):
        units, links = self.units, self.links
        self.assertEqual(links["J00"]["slug"], "common-cold")
        self.assertNotEqual(links["E11"]["slug"], links["E10"]["slug"])
        self.assertNotEqual(links["J300"]["slug"], links["J301"]["slug"])
        self.assertNotIn("J30", links)
        self.assertEqual(links["U070"]["slug"], "kcd-u070")
        for left, right in (("G4730", "G4731"), ("K831", "Q442"), ("C846", "C847"),
                            ("K0731", "K0734"), ("F500", "F502"), ("Q210", "Q211"),
                            ("G1220", "G1222"), ("J8411", "J8418"), ("S525", "S526")):
            first, second = links[left]["slug"], links[right]["slug"]
            self.assertNotEqual(first, second)
            self.assertNotEqual(units[first]["name"], units[second]["name"])
        self.assertNotIn("M8000/0", links)
        self.assertIn("맹장염", self.nodes["K35"]["aliases"])
        self.assertEqual(units["kcd-k35"]["name"], self.nodes["K35"]["ko"])
        self.assertEqual(units["kcd-k02"]["name"], "충치")


if __name__ == "__main__":
    unittest.main()
