import assert from "node:assert/strict";
import { test } from "node:test";
import { playedWholeWrappedTrack, trackWrappedEvent, WrappedProgress } from "../lib/wrapped-analytics.ts";

test("deep links and chapter skips do not complete the experience", () => {
  const progress = new WrappedProgress();
  assert.deepEqual(progress.visit(3, 3, 3), { started: false, completed: false });
  assert.deepEqual(progress.visit(1, 0, 3), { started: true, completed: false });
  assert.equal(progress.visit(3, 1, 3).completed, false);
  assert.equal(progress.visit(2, 3, 3).completed, false);
  assert.equal(progress.visit(3, 2, 3).completed, true);
  assert.equal(progress.visit(3, 2, 3).completed, false);
});

test("returning to the cover starts a new progression", () => {
  const progress = new WrappedProgress();
  progress.visit(1, 0, 3);
  progress.visit(2, 1, 3);
  progress.visit(0, 2, 3);
  assert.equal(progress.visit(3, 0, 3).completed, false);
  assert.equal(progress.visit(1, 0, 3).started, true);
  assert.equal(progress.visit(3, 1, 3).completed, false);
});

test("completion requires a natural end and contiguous playback across the track", () => {
  const completion = (ranges, ended = true, duration = 260) => playedWholeWrappedTrack({
    ended, duration, played: { length: ranges.length, start: i => ranges[i][0], end: i => ranges[i][1] },
  });
  assert.equal(completion([[0, 259.9]]), true);
  assert.equal(completion([[0, 260]], false), false);
  assert.equal(completion([[259, 260]]), false);
  assert.equal(completion([[0, 8], [259, 260]]), false);
  assert.equal(completion([[0, 130], [131, 260]]), false);
  assert.equal(completion([], true, NaN), false);
});

test("Wrapped events reuse Umami, deduplicate, honor opt-out and send only campaign metadata", () => {
  const calls = [];
  const session = new Map();
  const local = new Map();
  globalThis.window = {
    location: { hostname: "broey.net", search: "?utm_campaign=wrapped_2026&utm_source=newsletter&utm_medium=email&utm_content=private%40example.com" },
    sessionStorage: { getItem: key => session.get(key), setItem: (key, value) => session.set(key, value) },
    localStorage: { getItem: key => local.get(key) },
    umami: { track: (...args) => { calls.push(args); } },
  };
  try {
    const externalEntry = window.location.search;
    window.location.search = "";
    local.set("umami.disabled", "1");
    trackWrappedEvent("wrapped_home_banner_click", "home", {});
    trackWrappedEvent("wrapped_music_open", "wrapped_finale", { destination_path: "/music" });
    trackWrappedEvent("wrapped_start", "wrapped", {});
    assert.equal(calls.length, 0);
    local.clear();
    trackWrappedEvent("wrapped_home_banner_click", "home", {});
    trackWrappedEvent("wrapped_home_banner_click", "home", {});
    assert.deepEqual(calls.splice(0), [["wrapped_home_banner_click", {
      campaign: "wrapped_2026", source_surface: "home", page_path: "/",
    }]]);
    window.location.search = externalEntry;
    trackWrappedEvent("wrapped_start", "wrapped", {});
    trackWrappedEvent("wrapped_start", "wrapped", {});
    window.location.search = "?utm_campaign=only-u&utm_source=private%40example.com";
    const link = { release_slug: "only-u", destination_type: "release_page" };
    trackWrappedEvent("wrapped_release_click", "wrapped_journal", link, "wrapped_journal:only-u");
    trackWrappedEvent("wrapped_release_click", "wrapped_journal", link, "wrapped_journal:only-u");
    trackWrappedEvent("wrapped_music_open", "wrapped_finale", { destination_path: "/music" });
    trackWrappedEvent("wrapped_music_open", "wrapped_finale", { destination_path: "/music" });
    assert.deepEqual(calls.map(([event]) => event), ["wrapped_start", "wrapped_release_click", "wrapped_music_open"]);
    assert.deepEqual(calls[1][1], {
      campaign: "wrapped_2026", source_surface: "wrapped_journal", page_path: "/journal/2026-in-retrospect",
      utm_campaign: "wrapped_2026", utm_source: "newsletter", utm_medium: "email", ...link,
    });
    assert.deepEqual(calls[2][1], {
      campaign: "wrapped_2026", source_surface: "wrapped_finale", page_path: "/wrapped/2026",
      destination_path: "/music", utm_campaign: "wrapped_2026", utm_source: "newsletter", utm_medium: "email",
    });
  } finally {
    delete globalThis.window;
  }
});
