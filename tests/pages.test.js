"use strict";
const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path");
const { build, PAGES } = require("../tools/build_pages.js"), LESSONS = require("../plugins/trading-gym/app/lessons.js");
const ROOT = path.join(__dirname, ".."), SITE = "https://umair706.github.io/day-trading-gym/";
const files = build(), pages = Object.entries(files).filter(([name]) => name.endsWith(".html"));

test("the saved pages match the lessons", () => {
  assert.equal(PAGES.length, LESSONS.length);
  for (const [name, text] of Object.entries(files))
    assert.ok(fs.readFileSync(path.join(ROOT, name), "utf8") === text, `${name} is old. Run: node tools/build_pages.js`);
});

test("every page has its own title and description, short enough to show in search", () => {
  const seen = new Set();
  for (const [name, text] of pages) {
    const title = text.match(/<title>(.*?)<\/title>/)[1], about = text.match(/name="description" content="(.*?)"/)[1];
    assert.ok(about.length <= 160, `${name}: description has ${about.length} letters`);
    assert.ok(!seen.has(title) && !seen.has(about), `${name} repeats a title or description`);
    seen.add(title).add(about);
    assert.equal(text.match(/<h1>/g).length, 1, name);
    for (const m of text.matchAll(/ld\+json">(.*?)<\/script>/g)) JSON.parse(m[1]);
  }
});

test("links between our own files work, in the pages, README and llms.txt", () => {
  const texts = { ...files, "README.md": fs.readFileSync(path.join(ROOT, "README.md"), "utf8") };
  for (const [name, text] of Object.entries(texts)) {
    const links = [...text.matchAll(/(?:href|src)="([^"]+)"|\]\(([^)\s]+)\)|<loc>([^<]+)</g)].map(m => m[1] || m[2] || m[3]);
    for (const link of links) {
      let file = link.startsWith(SITE) ? link.slice(SITE.length) : link.replace(/^https:\/\/github\.com\/Umair706\/day-trading-gym\/blob\/main\//, "/");
      if (/^(https?:|#)/.test(file)) continue;
      const from = link.startsWith("http") ? ROOT : path.join(ROOT, path.dirname(name));
      assert.ok(fs.existsSync(path.join(from, file.replace(/#.*/, ""))), `${name} links to ${link}`);
    }
  }
});
