import unittest

from update_sitemap_lastmod import update_lastmod, url_to_path

SITEMAP = """<urlset>
  <url>
    <loc>https://oliver-kiessler.de/</loc>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>https://oliver-kiessler.de/de/index.html</loc>
    <lastmod>2020-01-01</lastmod>
    <priority>1.0</priority>
  </url>
</urlset>
"""


class UrlToPathTest(unittest.TestCase):
    def test_root_maps_to_index(self):
        self.assertEqual(url_to_path("https://oliver-kiessler.de/"), "index.html")

    def test_directory_maps_to_index(self):
        self.assertEqual(url_to_path("https://oliver-kiessler.de/links/"), "links/index.html")

    def test_file_path_is_kept(self):
        self.assertEqual(url_to_path("https://oliver-kiessler.de/cv/cv.pdf"), "cv/cv.pdf")

    def test_foreign_url_is_rejected(self):
        with self.assertRaises(ValueError):
            url_to_path("https://example.com/")


class UpdateLastmodTest(unittest.TestCase):
    def setUp(self):
        self.dates = {"index.html": "2026-12-18", "de/index.html": "2026-12-17"}
        self.result = update_lastmod(SITEMAP, self.dates.__getitem__)

    def test_inserts_missing_lastmod_after_loc(self):
        self.assertIn("<loc>https://oliver-kiessler.de/</loc>\n    <lastmod>2026-12-18</lastmod>", self.result)

    def test_replaces_existing_lastmod(self):
        self.assertIn("<lastmod>2026-12-17</lastmod>", self.result)
        self.assertNotIn("2020-01-01", self.result)

    def test_is_idempotent(self):
        self.assertEqual(update_lastmod(self.result, self.dates.__getitem__), self.result)

    def test_keeps_other_elements(self):
        self.assertEqual(self.result.count("<priority>1.0</priority>"), 2)


if __name__ == "__main__":
    unittest.main()
