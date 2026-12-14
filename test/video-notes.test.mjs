import { strict as assert } from "node:assert";
import { test } from "node:test";
import { review } from "../video/catalog.mjs";
import { renderVideoNote, withVideoNote } from "../tools/video-notes.mjs";

test("each existing film has an article with links into its own timeline", () => {
  for (const slug of ["tidewire", "double-take"]) {
    const film = review.find((item) => item.slug === slug);
    const { title, html } = withVideoNote(process.cwd(), film).note;
    assert.ok(title.length);
    assert.ok(html.includes("<h2>"));
    const links = [...html.matchAll(/href="([^"]+)" data-seconds="([^"]+)"/g)];
    assert.ok(links.length > 1);
    for (const [, href, seconds] of links) {
      assert.equal(href, "/video/" + slug + "/?t=" + seconds);
      assert.ok(Number(seconds) >= 0 && Number(seconds) < film.duration);
    }
  }
});

test("notes preserve subsecond cues and escape handwritten HTML", () => {
  const { html, title } = renderVideoNote(review[0], "# 読み物\r\n\r\n## `1:43.5` まばたき\r\n\r\n<script>bad</script>");
  assert.equal(title, "読み物");
  assert.match(html, /data-seconds="103.5"/);
  assert.doesNotMatch(html, /<script>/);
});

test("invalid or out-of-range timecodes fail the build and notes are optional", () => {
  const video = { slug: "no-note-yet", duration: 15 };
  assert.equal(withVideoNote(process.cwd(), video), video);
  for (const cue of ["0:15", "0:60", "1:2", "-1:30", "0:00oops"]) {
    assert.throws(() => renderVideoNote(video, "# 読み物\n\n`" + cue + "`"), /Invalid timecode/);
  }
  assert.throws(() => renderVideoNote(video, "# 本文なし"), /Missing title or body/);
});
