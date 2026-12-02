// Builds the static site's generated parts from the real renderer and demo reports.
//   node scripts/build-site.mjs              demos + PNG previews (+ reel.mp4 when ffmpeg exists)
//   node scripts/build-site.mjs --no-video   skip the reel
//   node scripts/build-site.mjs --html-only  only the two demo stories; committed PNGs stay as they are (CI without Chrome)
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { tsImport } from "tsx/esm/api";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const site = join(root, "site");
const assets = join(root, "docs/assets");
const htmlOnly = process.argv.includes("--html-only");
const noVideo = process.argv.includes("--no-video");

const { buildStoryHtml, exportMedia } = await tsImport("../src/renderer/index.ts", import.meta.url);
const { findChrome, findFfmpeg } = await tsImport("../src/renderer/exporter.ts", import.meta.url);
const { DEMO_POWER_REPORT, DEMO_EVERYDAY_REPORT } = await tsImport("../src/demo-report.ts", import.meta.url);

for (const [dir, report] of [["demo", DEMO_POWER_REPORT], ["demo-everyday", DEMO_EVERYDAY_REPORT]]) {
  await mkdir(join(site, dir), { recursive: true });
  await writeFile(join(site, dir, "index.html"), buildStoryHtml(report), "utf8");
  console.log(`site/${dir}/index.html`);
}

if (htmlOnly) process.exit(0);
if (!findChrome()) {
  console.warn("No Chrome found: kept the committed PNG previews. Set VIBEWRAP_CHROME to regenerate them.");
  process.exit(0);
}

const tmp = await mkdtemp(join(tmpdir(), "vibewrap-site-"));
try {
  const video = !noVideo && !!findFfmpeg();
  const res = await exportMedia(DEMO_POWER_REPORT, { outDir: tmp, png: true, video, onProgress: (m) => console.log(`  ${m.replace(tmp, "<tmp>")}`) });
  for (const w of res.warnings) console.warn(`! ${w}`);
  if (!res.shareCardPngPath) throw new Error("share card was not rendered");

  await mkdir(assets, { recursive: true });
  const ids = DEMO_POWER_REPORT.enabledSlides;
  const slide = (id) => res.slidePngPaths[ids.indexOf(id)];
  const copies = [
    [res.shareCardPngPath, join(site, "og.png")],
    [res.shareCardPngPath, join(site, "preview-share.png")],
    [res.shareCardPngPath, join(assets, "share-card.png")],
    [slide("opener"), join(site, "preview-slide-01.png")],
    [slide("rage"), join(site, "preview-slide-05.png")],
    [slide("terminal"), join(site, "preview-slide-08.png")],
    [slide("opener"), join(assets, "slide-opener.png")],
    [slide("rage"), join(assets, "slide-rage.png")],
    [slide("terminal"), join(assets, "slide-terminal.png")],
    [slide("roster"), join(assets, "slide-roster.png")],
  ];
  if (res.videoPath) copies.push([res.videoPath, join(site, "reel.mp4")]);
  for (const [from, to] of copies) {
    if (!from) throw new Error(`missing source for ${to}`);
    await copyFile(from, to);
    console.log(to.replace(root + "/", ""));
  }
} finally {
  await rm(tmp, { recursive: true, force: true });
}
