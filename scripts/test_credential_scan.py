import unittest
from credential_scan import findings, git_blob

class ScannerTests(unittest.TestCase):
    def test_unreviewed_prefix_is_flagged(self):
        self.assertEqual(findings("x.go", b"sk-or-v1-" + b"x"*48, {}), [1])
    def test_exact_reviewed_blob_and_line(self):
        source = b"example hch-v3-...\n"
        review = {"x.go": {"blob": git_blob(source), "lines": [1]}}
        self.assertEqual(findings("x.go", source, review), [])
        self.assertEqual(findings("other.go", source, review), [1])
        self.assertEqual(findings("x.go", source + b"new\n", review), [1])
        self.assertEqual(findings("x.go", source + b"sk-or-v1-" + b"x"*48, review), [1, 2])
    def test_other_provider_pattern(self):
        self.assertEqual(findings("x.ts", b"AKIA" + b"A"*16, {}), [1])

if __name__ == "__main__":
    unittest.main()
