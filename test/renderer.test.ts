import { test } from "node:test";
import assert from "node:assert/strict";
import { DEMO_EVERYDAY_REPORT, DEMO_POWER_REPORT } from "../src/demo-report.js";
import type { ArchetypeId, WrappedReport } from "../src/schema.js";
import { buildStoryHtml, archetypeEmblemSvg } from "../src/renderer/index.js";
import { ARCHETYPE_IDS } from "../src/renderer/svgs.js";

const reports: Array<[string, WrappedReport]> = [["power", DEMO_POWER_REPORT], ["everyday", DEMO_EVERYDAY_REPORT]];

for (const [name, report] of reports) {
  test(`${name}: renders a complete standalone story`, () => {
    const html = buildStoryHtml(report);
    assert.match(html, /^<!doctype html>/);
    assert.ok(html.trimEnd().endsWith("</html>"));
    for (const [i, id] of report.enabledSlides.entries()) {
      assert.ok(html.includes(`data-slide="${id}"`), `slide ${id} missing`);
      assert.ok(html.includes(`${String(i + 1).padStart(2, "0")} / ${String(report.enabledSlides.length).padStart(2, "0")}`));
    }
    assert.equal((html.match(/<section class="slide/g) ?? []).length, report.enabledSlides.length);
    assert.ok(html.includes('class="card"'), "16:9 share card missing");
    assert.ok(html.includes("window.__vibewrap"), "capture hook missing");
    assert.ok(html.includes('class="mark"'), "logo mark missing");
    assert.ok((html.match(/class="pun"/g) ?? []).length >= 6, "slide puns missing");
    assert.ok(html.includes('class="emblem"'), "archetype emblem missing");
    assert.ok(!/\$200\b/.test(html), "hardcoded $200 plan copy");
    assert.ok(!/<script[^>]+src=/.test(html), "external scripts are not allowed");
    assert.ok(html.includes(report.spend.comparison.headline.replace(/'/g, "&#39;")));
  });

  test(`${name}: data JSON parses and carries the summary`, () => {
    const html = buildStoryHtml(report);
    const json = html.match(/<script type="application\/json" id="vw-data">([\s\S]*?)<\/script>/)![1]!;
    const data = JSON.parse(json);
    assert.deepEqual(data.slideIds, report.enabledSlides);
    assert.ok(data.summary.includes(report.archetype.title));
  });
}

test("ROI line only appears when estimatedRoiMultiple is present", () => {
  assert.ok(!buildStoryHtml(DEMO_POWER_REPORT).includes("what you paid in subscriptions"));
  const withRoi = structuredClone(DEMO_POWER_REPORT);
  withRoi.spend.userMonthlySpendUsd = 200;
  withRoi.spend.estimatedRoiMultiple = 31.1;
  const html = buildStoryHtml(withRoi);
  assert.ok(html.includes("31.1×"));
  assert.ok(html.includes("what you paid in subscriptions"));
});

test("escapes hostile handles, repo names and words", () => {
  const evil = structuredClone(DEMO_POWER_REPORT);
  const x = `</script><img src=x onerror=alert(1)>`;
  evil.handle = x;
  evil.terminal.topProjects[0]!.name = x;
  evil.time.peakDay!.topProject = x;
  evil.rage.typoRage[0]!.word = `<b>"x"</b>`;
  evil.roster.topModels[0]!.name = x;
  evil.shareCard.headline = x;
  evil.archetype.title = x;
  const html = buildStoryHtml(evil);
  assert.ok(!html.includes("<img src=x"), "raw tag leaked");
  assert.equal((html.match(/<\/script>/g) ?? []).length, 2, "only the two real script closers");
  assert.ok(!html.includes('<b>"x"</b>'));
});

test("every archetype has an emblem", () => {
  const ids: ArchetypeId[] = ["swearing-agent-wrangler", "pre-dawn-shipper", "manners-model-whisperer", "one-word-commander", "token-furnace", "model-hopper",
    "single-model-loyalist", "streak-machine", "weekend-commit-machine", "endless-thread-hermit", "tab-accept-philosopher", "quiet-shipper"];
  assert.deepEqual([...ARCHETYPE_IDS].sort(), [...ids].sort());
  for (const id of ids) assert.match(archetypeEmblemSvg(id), /<svg[\s\S]+<(path|rect|circle)/);
});

test("handles thin reports: git-only rage, no subagents, stoic tone", () => {
  const r = structuredClone(DEMO_EVERYDAY_REPORT);
  r.enabledSlides = ["opener", "rage", "firepower", "share"];
  r.rage = { ...r.rage, mode: "git", toneBucket: "stoic", gitRoast: { fixCommits: 40, wipCommits: 3, revertCommits: 1, panicCommits: 0, topCommitWords: [{ word: "fix", count: 40 }] } };
  r.time.monthly = [];
  r.time.growthMultiple = undefined;
  const html = buildStoryHtml(r);
  assert.equal((html.match(/<section class="slide/g) ?? []).length, 4);
  assert.ok(html.includes("fix commits"));
});

test("big numbers never render as raw digit runs", async () => {
  const { compactStat, tidyNums, providerStripSvg } = await import("../src/renderer/svgs.js");
  assert.equal(compactStat("111266925150"), "111B");
  assert.equal(compactStat("$68,420,000"), "$68.4M");
  assert.equal(compactStat("1,190"), "1,190");
  assert.equal(tidyNums("You typed 929,450 words."), "You typed 929k words.");
  const r = structuredClone(DEMO_POWER_REPORT);
  r.shareCard.stats[0]!.value = "111266925150";
  const text = buildStoryHtml(r).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ");
  assert.ok(!/\d{7,}|\d{1,3}(,\d{3}){2,}/.test(text), "raw 7+ digit number on a slide");
  const strip = providerStripSvg(r, 4);
  assert.equal((strip.match(/<rect[^>]+rx="8"/g) ?? []).length, 5, "4 chips + a +N pill");
  assert.ok(strip.includes(">+2<"));
});

test("synthesizeReelWav: valid stereo 44.1k 16-bit WAV, right length, audible, never clips", async () => {
  const { synthesizeReelWav } = await import("../src/renderer/audio.js");
  const ids = DEMO_POWER_REPORT.enabledSlides, sec = 3.6, total = ids.length * sec + 0.6;
  const t0 = performance.now();
  const wav = synthesizeReelWav(ids, sec, total);
  assert.ok(performance.now() - t0 < 2000, "synthesis too slow");
  assert.equal(wav.toString("ascii", 0, 4), "RIFF");
  assert.equal(wav.toString("ascii", 8, 12), "WAVE");
  assert.equal(wav.readUInt32LE(4), wav.length - 8);
  assert.equal(wav.readUInt16LE(20), 1, "PCM");
  assert.equal(wav.readUInt16LE(22), 2, "stereo");
  assert.equal(wav.readUInt32LE(24), 44100);
  assert.equal(wav.readUInt16LE(34), 16);
  assert.equal(wav.toString("ascii", 36, 40), "data");
  const frames = wav.readUInt32LE(40) / 4;
  assert.ok(Math.abs(frames / 44100 - total) < 0.01, `duration ${frames / 44100}`);
  const pcm = new Int16Array(wav.buffer, wav.byteOffset + 44, frames * 2);
  let sq = 0, peak = 0, diff = 0;
  for (let i = 0; i < pcm.length; i++) { const v = pcm[i]!; sq += v * v; peak = Math.max(peak, Math.abs(v)); if (i % 2 === 0) diff += Math.abs(v - pcm[i + 1]!); }
  const rms = Math.sqrt(sq / pcm.length) / 32768;
  assert.ok(rms > 0.05 && rms < 0.3, `rms ${rms}`);
  assert.ok(peak < 32000, `peak ${peak} touches full scale`);
  assert.ok(diff > 0, "left and right are identical (no stereo width)");
  assert.deepEqual(synthesizeReelWav(ids.slice(0, 2), 1), synthesizeReelWav(ids.slice(0, 2), 1), "not deterministic");
});

test("story ships live audio, deterministic cross-transitions and X sharing", async () => {
  const { tweetText } = await import("../src/renderer/player.js");
  const html = buildStoryHtml(DEMO_POWER_REPORT);
  for (const id of ['id="sharex"', 'id="copypng"', 'id="save"', 'id="sound"', 'id="soundpill"', 'id="wipe"']) assert.ok(html.includes(id), `${id} missing`);
  assert.ok(html.includes("https://x.com/intent/tweet?text="), "X intent missing");
  assert.ok(html.includes("new ClipboardItem({ 'image/png'"), "PNG clipboard write missing");
  assert.ok(html.includes("createBiquadFilter") && html.includes("function sfxCut"), "audio engine missing");
  assert.ok(/function showAt[\s\S]+lt > d - TR[\s\S]+show\(i \+ 1/.test(html), "seek must render the outgoing+incoming overlap");
  assert.ok(html.includes("translateY(' + (-24 * e)") && html.includes("(28 * (1 - e))"), "transition travel missing");
  const data = JSON.parse(html.match(/<script type="application\/json" id="vw-data">([\s\S]*?)<\/script>/)![1]!);
  assert.equal(data.audio.transition, 0.36);
  for (const r of [DEMO_POWER_REPORT, DEMO_EVERYDAY_REPORT]) {
    const t = tweetText(r);
    assert.ok(t.length <= 240 && t.includes(r.archetype.title) && t.includes("npx vibewrap"));
    assert.ok(!/#|[\u{1F300}-\u{1FAFF}]/u.test(t), "no hashtags or emoji");
  }
  const long = structuredClone(DEMO_POWER_REPORT);
  long.archetype.title = "x".repeat(300);
  assert.ok(tweetText(long).length <= 240);
});
