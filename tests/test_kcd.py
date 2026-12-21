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

    def test_duplicate_and_unverified_links_fail_closed(self):
        seed = kcd.read_json(kcd.ROOT / "data/catalog.json")
        for code in ("J00", "Z00", "V0100"):
            policy = deepcopy(self.policy)
            policy["categories"]["kcd"].append(code)
            with self.assertRaises(ValueError):
                kcd.community(self.nodes, policy, self.restricted, seed)

    def test_distinct_review_units(self):
        units, links = kcd.community(self.nodes, self.policy, self.restricted, kcd.read_json(kcd.ROOT / "data/catalog.json"))
        self.assertEqual(len(units), 202)
        self.assertEqual(links["J00"]["slug"], "common-cold")
        self.assertNotEqual(links["E11"]["slug"], links["E10"]["slug"])
        self.assertNotEqual(links["J300"]["slug"], links["J301"]["slug"])
        self.assertNotIn("J30", links)
        self.assertNotIn("U070", links)
        self.assertNotIn("M8000/0", links)
        self.assertIn("맹장염", self.nodes["K35"]["aliases"])
        self.assertEqual(units["kcd-k35"]["name"], self.nodes["K35"]["ko"])
        self.assertEqual(units["kcd-k02"]["name"], "충치")


if __name__ == "__main__":
    unittest.main()
