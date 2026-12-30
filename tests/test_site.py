import re
import struct
import unittest
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
MODERN_PAGES = sorted(ROOT.glob("*.html"))
ARCHIVE_PAGES = sorted((ROOT / "archive").glob("*.htm")) + sorted((ROOT / "archive").glob("*.html"))


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tags = []
        self.ids = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        self.tags.append((tag, attributes, self.getpos()[0]))
        if "id" in attributes:
            self.ids.append(attributes["id"])

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)


def parse_page(path):
    raw = path.read_bytes()
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        text = raw.decode("iso-8859-1")
    parser = PageParser()
    parser.feed(text)
    return parser


def jpeg_size(path):
    data = path.read_bytes()
    if data[:2] != b"\xff\xd8":
        raise ValueError(f"Not a JPEG: {path}")
    i = 2
    while i + 4 <= len(data):
        if data[i] != 0xFF:
            i += 1
            continue
        while i < len(data) and data[i] == 0xFF:
            i += 1
        marker = data[i]
        i += 1
        if marker in (0xD8, 0xD9) or 0xD0 <= marker <= 0xD7:
            continue
        length = struct.unpack(">H", data[i:i + 2])[0]
        segment = data[i + 2:i + length]
        if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            height, width = struct.unpack(">HH", segment[1:5])
            return width, height
        i += length
        if marker == 0xDA:
            break
    raise ValueError(f"No dimensions found in {path}")


def srcset_urls(value):
    return [candidate.strip().split()[0] for candidate in value.split(",") if candidate.strip()]


def has_class(attrs, name):
    return name in attrs.get("class", "").split()


class SiteTests(unittest.TestCase):
    def test_local_references_exist(self):
        missing = []
        for path in MODERN_PAGES + ARCHIVE_PAGES:
            parser = parse_page(path)
            for tag, attrs, line in parser.tags:
                references = []
                for attribute in ("href", "src"):
                    if attrs.get(attribute):
                        references.append(attrs[attribute])
                for attribute in ("srcset", "data-srcset"):
                    if attrs.get(attribute):
                        references.extend(srcset_urls(attrs[attribute]))
                for value in references:
                    parts = urlsplit(value)
                    if parts.scheme or value.startswith(("#", "//")) or not parts.path:
                        continue
                    target = (path.parent / unquote(parts.path)).resolve()
                    if not target.exists():
                        missing.append(f"{path.relative_to(ROOT)}:{line} <{tag}> {value}")
        self.assertEqual(missing, [])

    def test_modern_image_attributes_match_jpegs(self):
        for path in MODERN_PAGES:
            parser = parse_page(path)
            for tag, attrs, line in parser.tags:
                if tag != "img":
                    continue
                with self.subTest(page=path.name, line=line):
                    self.assertIn("alt", attrs)
                    self.assertIn("width", attrs)
                    self.assertIn("height", attrs)
                    source = attrs.get("src", "")
                    self.assertTrue(source.startswith("images/"))
                    declared = int(attrs["width"]), int(attrs["height"])
                    self.assertEqual(declared, jpeg_size(ROOT / source))

    def test_navigation_and_skip_links_are_accessible(self):
        for path in MODERN_PAGES:
            parser = parse_page(path)
            with self.subTest(page=path.name):
                skip_links = [attrs for tag, attrs, line in parser.tags if tag == "a" and has_class(attrs, "skip-link")]
                self.assertEqual(len(skip_links), 1)
                self.assertEqual(skip_links[0].get("href"), "#main-content")
                mains = [attrs for tag, attrs, line in parser.tags if tag == "main"]
                self.assertEqual(len(mains), 1)
                self.assertEqual(mains[0].get("id"), "main-content")
                self.assertEqual(mains[0].get("tabindex"), "-1")
                current = [attrs for tag, attrs, line in parser.tags if attrs.get("aria-current") == "page"]
                self.assertEqual(len(current), 1)
                self.assertTrue(has_class(current[0], "active"))
                self.assertEqual(current[0].get("href"), path.name)
                for tag, attrs, line in parser.tags:
                    href = attrs.get("href", "")
                    if href.startswith("#"):
                        self.assertIn(href[1:], parser.ids)
                duplicates = [value for value, count in Counter(parser.ids).items() if count > 1]
                self.assertEqual(duplicates, [])

    def test_homepage_card_images_are_decorative(self):
        text = (ROOT / "index.html").read_text(encoding="utf-8")
        cards = re.findall(r'<li class="card">(.*?)</li>', text, re.DOTALL)
        self.assertEqual(len(cards), 12)
        for card in cards:
            image = re.search(r"<img\b[^>]*>", card)
            self.assertIsNotNone(image)
            self.assertIn('alt=""', image.group(0))

    def test_photo_links_have_accurate_responsive_sources(self):
        triggers = []
        for path in MODERN_PAGES:
            parser = parse_page(path)
            for tag, attrs, line in parser.tags:
                if "data-lightbox" in attrs:
                    triggers.append((path, tag, attrs, line))
        self.assertEqual(len(triggers), 31)
        for path, tag, attrs, line in triggers:
            with self.subTest(page=path.name, line=line):
                self.assertEqual(tag, "a")
                full = attrs.get("href", "")
                self.assertTrue(full.startswith("big/"))
                self.assertTrue(attrs.get("data-caption"))
                self.assertTrue(attrs.get("aria-label"))
                name = Path(full).name
                thumb = f"images/{name}"
                expected = [
                    (thumb, f"{jpeg_size(ROOT / thumb)[0]}w"),
                    (full, f"{jpeg_size(ROOT / full)[0]}w"),
                ]
                actual = []
                for candidate in attrs.get("data-srcset", "").split(","):
                    parts = candidate.strip().split()
                    self.assertEqual(len(parts), 2)
                    actual.append(tuple(parts))
                self.assertEqual(actual, expected)

    def test_lightbox_script_is_only_included_when_needed(self):
        for path in MODERN_PAGES:
            parser = parse_page(path)
            triggers = [attrs for tag, attrs, line in parser.tags if "data-lightbox" in attrs]
            scripts = [attrs for tag, attrs, line in parser.tags if tag == "script" and attrs.get("src") == "js/lightbox.js"]
            with self.subTest(page=path.name):
                self.assertEqual(len(scripts), 1 if triggers else 0)

    def test_copy_regressions_are_fixed(self):
        assise = (ROOT / "assise.html").read_text(encoding="utf-8")
        recit = (ROOT / "recit.html").read_text(encoding="utf-8")
        self.assertIn("Photos et souvenirs d&#x27;Assise", assise)
        self.assertNotIn("Photos et souvenirs de Assise", assise)
        self.assertIn("où se trouvent nos tentes", recit)
        self.assertNotIn("où se trouve nos tentes", recit)
        self.assertIn("la plage de sable fin</p>", recit)
        self.assertNotIn("la plage de sable fin)</p>", recit)


if __name__ == "__main__":
    unittest.main()
