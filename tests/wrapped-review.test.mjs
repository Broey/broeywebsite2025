import assert from "node:assert/strict";
import test from "node:test";
import { allowWrappedReview } from "../lib/wrapped-review.ts";

test("the unreleased review requires development, explicit opt-in and a loopback host", () => {
  const oldMode = process.env.NODE_ENV;
  const oldReview = process.env.BROEY_WRAPPED_REVIEW;
  try {
    process.env.NODE_ENV = "development";
    process.env.BROEY_WRAPPED_REVIEW = "1";
    for (const host of ["localhost", "127.0.0.1:3467", "[::1]:3467"])
      assert.equal(allowWrappedReview(host), true);
    for (const host of [
      null,
      "broey.net",
      "localhost.example",
      "192.168.1.2",
      "127.0.0.1.example:3467",
    ]) {
      assert.equal(allowWrappedReview(host), false);
    }
    delete process.env.BROEY_WRAPPED_REVIEW;
    assert.equal(allowWrappedReview("localhost"), false);
    process.env.BROEY_WRAPPED_REVIEW = "1";
    process.env.NODE_ENV = "production";
    assert.equal(allowWrappedReview("localhost:3467"), false);
  } finally {
    if (oldMode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = oldMode;
    if (oldReview === undefined) delete process.env.BROEY_WRAPPED_REVIEW;
    else process.env.BROEY_WRAPPED_REVIEW = oldReview;
  }
});

test("public Wrapped requires authorisation, the launch boundary and a hosted master", async (t) => {
  const { hostedWrappedMasterUrl, publishedWrappedAudio } = await import("../lib/wrapped-publication.ts");
  const keys = ["BROEY_WRAPPED_2026_LIVE", "BROEY_WRAPPED_2026_MASTER_URL", "BROEY_WRAPPED_2026_MASTER_KEY", "BROEY_WRAPPED_2026_MIX_URL", "SITE_VISIBILITY", "SITE_PASSCODE"];
  const original = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const master = "https://example.test/master.mp3";
  const mix = "https://example.test/mix.mp3";
  const midnightEastern = Date.parse("2026-12-04T05:00:00Z");
  process.env.SITE_VISIBILITY = "public";
  process.env.BROEY_WRAPPED_2026_MASTER_URL = master;
  delete process.env.BROEY_WRAPPED_2026_MIX_URL;
  delete process.env.BROEY_WRAPPED_2026_LIVE;
  assert.equal(publishedWrappedAudio(midnightEastern), null);
  process.env.BROEY_WRAPPED_2026_LIVE = "1";
  assert.equal(publishedWrappedAudio(midnightEastern - 1), null);
  assert.deepEqual(publishedWrappedAudio(midnightEastern), { master });
  for (const value of [undefined, "", "bad-url", "file:///private/master.mp3", "http://example.test/master.mp3", "https://user:secret@example.test/master.mp3"]) {
    if (value === undefined) delete process.env.BROEY_WRAPPED_2026_MASTER_URL;
    else process.env.BROEY_WRAPPED_2026_MASTER_URL = value;
    assert.equal(publishedWrappedAudio(midnightEastern), null);
  }
  process.env.BROEY_WRAPPED_2026_MASTER_URL = master;
  for (const value of [mix, master, "http://example.test/mix.mp3"]) {
    process.env.BROEY_WRAPPED_2026_MIX_URL = value;
    assert.deepEqual(publishedWrappedAudio(midnightEastern), { master });
  }
  process.env.BROEY_WRAPPED_2026_MASTER_URL = hostedWrappedMasterUrl;
  delete process.env.BROEY_WRAPPED_2026_MASTER_KEY;
  assert.equal(publishedWrappedAudio(midnightEastern), null);
  process.env.BROEY_WRAPPED_2026_MASTER_KEY = "invalid";
  assert.equal(publishedWrappedAudio(midnightEastern), null);
  process.env.BROEY_WRAPPED_2026_MASTER_KEY = "ab".repeat(32);
  assert.equal(publishedWrappedAudio(midnightEastern - 1), null);
  assert.deepEqual(publishedWrappedAudio(midnightEastern), { master: hostedWrappedMasterUrl });
  process.env.SITE_VISIBILITY = "private";
  process.env.SITE_PASSCODE = "test-only";
  assert.equal(publishedWrappedAudio(midnightEastern), null);
});
