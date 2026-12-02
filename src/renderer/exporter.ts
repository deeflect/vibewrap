import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { WrappedReport } from "../schema.js";
import type { ExportOptions, ExportResult } from "./types.js";
import { buildStoryHtml } from "./player.js";
import { synthesizeReelWav } from "./audio.js";

/** Seconds per slide in the exported reel: ~40s for 11 slides. */
export const VIDEO_SLIDE_SEC = 3.6;
export const VIDEO_FPS = 30;

/* ───────────── binary discovery ───────────── */

function onPath(names: string[]): string | undefined {
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    if (!dir) continue;
    for (const name of names) {
      const p = join(dir, name);
      if (existsSync(p)) return p;
    }
  }
  return undefined;
}

const subdirs = (root: string, prefix = "") => {
  try { return readdirSync(root).filter((d) => d.startsWith(prefix)).sort().reverse().map((d) => join(root, d)); } catch { return []; }
};

/** Browsers cached by Playwright, Puppeteer and agent-browser: these still run headless where policy blocks it in the main Chrome. */
function cachedChromes(): string[] {
  const home = homedir();
  const pw = process.platform === "darwin" ? join(home, "Library/Caches/ms-playwright")
    : process.platform === "win32" ? join(process.env.LOCALAPPDATA ?? "", "ms-playwright") : join(home, ".cache/ms-playwright");
  const leaf = [
    "chrome-headless-shell-mac-arm64/chrome-headless-shell", "chrome-headless-shell-mac-x64/chrome-headless-shell",
    "chrome-headless-shell-linux64/chrome-headless-shell", "chrome-headless-shell-win64/chrome-headless-shell.exe",
    "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
    "chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
    "chrome-linux64/chrome", "chrome-win64/chrome.exe",
    "chrome-mac-arm64/Chromium.app/Contents/MacOS/Chromium", "chrome-mac/Chromium.app/Contents/MacOS/Chromium",
    "chrome-linux/chrome", "chrome-win/chrome.exe",
    "Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
  ];
  const dirs = [
    ...subdirs(pw, "chromium_headless_shell"), ...subdirs(pw, "chromium-"),
    ...subdirs(join(home, ".cache/puppeteer/chrome-headless-shell")), ...subdirs(join(home, ".cache/puppeteer/chrome")),
    ...subdirs(join(home, ".agent-browser/browsers"), "chrome-"),
  ];
  return dirs.flatMap((d) => leaf.map((l) => join(d, l)));
}

/** Every launchable Chromium on this machine, best first. Launch tries them in order. */
export function findChromes(): string[] {
  const own = [process.env.VIBEWRAP_CHROME, process.env.CHROME_PATH].filter((v): v is string => !!v && existsSync(v));
  const found = new Set<string>(own);
  const system = findSystemChrome();
  if (system) found.add(system);
  for (const c of cachedChromes()) if (existsSync(c)) found.add(c);
  return [...found];
}

export const findChrome = (): string | undefined => findChromes()[0];

function findSystemChrome(): string | undefined {
  const home = homedir();
  const mac = ["Google Chrome.app/Contents/MacOS/Google Chrome", "Chromium.app/Contents/MacOS/Chromium", "Brave Browser.app/Contents/MacOS/Brave Browser",
    "Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary"];
  const win = (base: string | undefined) => base ? [
    join(base, "Google/Chrome/Application/chrome.exe"), join(base, "Chromium/Application/chrome.exe"),
    join(base, "BraveSoftware/Brave-Browser/Application/brave.exe"), join(base, "Microsoft/Edge/Application/msedge.exe"),
  ] : [];
  const candidates = process.platform === "darwin"
    ? [...mac.map((m) => join("/Applications", m)), ...mac.map((m) => join(home, "Applications", m))]
    : process.platform === "win32"
      ? [...win(process.env.PROGRAMFILES), ...win(process.env["PROGRAMFILES(X86)"]), ...win(process.env.LOCALAPPDATA)]
      : [];
  for (const c of candidates) if (existsSync(c)) return c;
  if (process.platform === "win32") return undefined;
  return onPath(["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "brave-browser", "microsoft-edge", "microsoft-edge-stable"]);
}

export function findFfmpeg(): string | undefined {
  const env = process.env.FFMPEG_PATH;
  if (env && existsSync(env)) return env;
  return onPath(process.platform === "win32" ? ["ffmpeg.exe"] : ["ffmpeg"]);
}

/* ───────────── minimal CDP over Node's built-in WebSocket ───────────── */

type Json = Record<string, any>;

class Cdp {
  private id = 0;
  private pending = new Map<number, { res: (v: Json) => void; rej: (e: Error) => void }>();
  private waiters: Array<{ method: string; sessionId?: string; res: (v: Json) => void }> = [];
  sessionId?: string;

  private constructor(private ws: WebSocket) {
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id != null) {
        const p = this.pending.get(msg.id);
        if (!p) return;
        this.pending.delete(msg.id);
        if (msg.error) p.rej(new Error(`${msg.error.message}`)); else p.res(msg.result ?? {});
      } else if (msg.method) {
        this.waiters = this.waiters.filter((w) => {
          if (w.method === msg.method && (!w.sessionId || w.sessionId === msg.sessionId)) { w.res(msg.params ?? {}); return false; }
          return true;
        });
      }
    });
    ws.addEventListener("close", () => { for (const p of this.pending.values()) p.rej(new Error("Chrome closed the connection")); this.pending.clear(); });
  }

  static connect(url: string): Promise<Cdp> {
    return new Promise((res, rej) => {
      const ws = new WebSocket(url);
      ws.addEventListener("open", () => res(new Cdp(ws)), { once: true });
      ws.addEventListener("error", () => rej(new Error("Could not connect to Chrome DevTools")), { once: true });
    });
  }

  send(method: string, params: Json = {}, sessionId = this.sessionId): Promise<Json> {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    return new Promise((res, rej) => this.pending.set(id, { res, rej }));
  }

  once(method: string, timeoutMs = 15000): Promise<Json> {
    return new Promise((res, rej) => {
      const w = { method, sessionId: this.sessionId, res: (v: Json) => { clearTimeout(t); res(v); } };
      const t = setTimeout(() => { this.waiters = this.waiters.filter((x) => x !== w); rej(new Error(`Timed out waiting for ${method}`)); }, timeoutMs);
      this.waiters.push(w);
    });
  }

  async eval<T = unknown>(expression: string): Promise<T> {
    const r = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`Page error: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
    return r.result?.value as T;
  }

  close() { try { this.ws.close(); } catch { /* already closed */ } }
}

async function launchChrome(bin: string, profile: string): Promise<{ proc: ChildProcess; wsUrl: string }> {
  const proc = spawn(bin, [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
    "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--hide-scrollbars", "--mute-audio",
    "--force-color-profile=srgb", "--font-render-hinting=none", "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  const wsUrl = await new Promise<string>((res, rej) => {
    let buf = "";
    const t = setTimeout(() => rej(new Error("Chrome did not start within 20s")), 20000);
    proc.stderr!.on("data", (d) => {
      buf += String(d);
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) { clearTimeout(t); res(m[1]!); }
    });
    proc.on("error", (e) => { clearTimeout(t); rej(e); });
    proc.on("exit", (code) => { clearTimeout(t); rej(new Error(`Chrome exited early (code ${code})`)); });
  });
  return { proc, wsUrl };
}

async function openPage(cdp: Cdp, url: string, width: number, height: number) {
  const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
  cdp.sessionId = sessionId;
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await setViewport(cdp, width, height);
  const loaded = cdp.once("Page.loadEventFired", 30000);
  await cdp.send("Page.navigate", { url });
  await loaded;
  // Web fonts if online; system fallbacks otherwise. Never block longer than 5s.
  await cdp.eval("Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 5000))]).then(() => true)");
  await cdp.eval("window.__vibewrap.capture(), true");
}

const setViewport = (cdp: Cdp, width: number, height: number) =>
  cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile: false });

const nextFrame = "new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))";

async function shot(cdp: Cdp, format: "png" | "jpeg" = "png"): Promise<Buffer> {
  const { data } = await cdp.send("Page.captureScreenshot", format === "png" ? { format } : { format, quality: 94 });
  return Buffer.from(data, "base64");
}

function slideFileName(i: number, id: string) {
  return `slide-${String(i + 1).padStart(2, "0")}-${id}.png`;
}

/* ───────────── RendererApi.exportMedia ───────────── */

export async function exportMedia(report: WrappedReport, opts: ExportOptions): Promise<ExportResult> {
  const log = opts.onProgress ?? (() => {});
  const outDir = resolve(opts.outDir);
  await mkdir(outDir, { recursive: true });
  const htmlPath = join(outDir, `vibewrap-${report.year}.html`);
  await writeFile(htmlPath, buildStoryHtml(report), "utf8");
  log(`Story written: ${htmlPath}`);

  const result: ExportResult = { htmlPath, slidePngPaths: [], warnings: [] };
  if (!opts.png && !opts.video) return result;

  const chromes = findChromes();
  if (!chromes.length) {
    result.warnings.push("PNG/video export skipped: no Chrome, Chromium, Edge or Brave found. Install one, or set VIBEWRAP_CHROME=/path/to/chrome. The HTML story still works and has a Save PNG button.");
    return result;
  }
  if (typeof (globalThis as { WebSocket?: unknown }).WebSocket !== "function") {
    result.warnings.push("PNG/video export needs Node 22+ (built-in WebSocket). The HTML story still works and has a Save PNG button.");
    return result;
  }
  const ffmpeg = opts.video ? findFfmpeg() : undefined;
  if (opts.video && !ffmpeg) result.warnings.push("Video export skipped: ffmpeg is not on PATH. Install it (brew install ffmpeg / apt install ffmpeg / winget install ffmpeg) or set FFMPEG_PATH.");

  const profile = await mkdtemp(join(tmpdir(), "vibewrap-chrome-"));
  let proc: ChildProcess | undefined;
  let cdp: Cdp | undefined;
  try {
    const url = pathToFileURL(htmlPath).href + "#capture";
    const failures: string[] = [];
    // Managed Macs can block headless in the main Chrome by policy, so fall through to the next binary.
    for (const bin of chromes) {
      try {
        log(`Starting headless ${bin.split(/[\\/]/).pop()}…`);
        const launched = await launchChrome(bin, profile);
        proc = launched.proc;
        cdp = await Cdp.connect(launched.wsUrl);
        await openPage(cdp, url, 540, 960);
        break;
      } catch (e) {
        failures.push(`${bin}: ${(e as Error).message}`);
        cdp?.close(); cdp = undefined;
        proc?.kill(); proc = undefined;
      }
    }
    if (!cdp) throw new Error(`no browser could run headless (${failures.join("; ")})`);
    const ids = report.enabledSlides;

    if (opts.png) {
      try {
        const slidesDir = join(outDir, "slides");
        await mkdir(slidesDir, { recursive: true });
        for (let i = 0; i < ids.length; i++) {
          await cdp.eval(`window.__vibewrap.showSlide(${i}, 0.85), ${nextFrame}`);
          const p = join(slidesDir, slideFileName(i, ids[i]!));
          await writeFile(p, await shot(cdp));
          result.slidePngPaths.push(p);
          log(`Slide ${i + 1}/${ids.length} → ${p}`);
        }
        await setViewport(cdp, 1200, 675);
        await cdp.eval(`window.__vibewrap.setMode("share16x9"), ${nextFrame}`);
        const sharePath = join(outDir, `vibewrap-${report.year}-share.png`);
        await writeFile(sharePath, await shot(cdp));
        result.shareCardPngPath = sharePath;
        log(`Share card → ${sharePath}`);
        await setViewport(cdp, 540, 960);
        await cdp.eval(`window.__vibewrap.setMode("story"), ${nextFrame}`);
      } catch (e) {
        result.warnings.push(`PNG export failed: ${(e as Error).message}`);
      }
    }

    if (opts.video && ffmpeg) {
      try {
        result.videoPath = await renderVideo(cdp, ffmpeg, report, outDir, opts.videoFormat ?? "mp4", log);
      } catch (e) {
        result.warnings.push(`Video export failed: ${(e as Error).message}`);
      }
    }
  } catch (e) {
    result.warnings.push(`PNG/video export failed: ${(e as Error).message}. The HTML story still works.`);
  } finally {
    cdp?.close();
    proc?.kill();
    await rm(profile, { recursive: true, force: true }).catch(() => {});
  }
  return result;
}

async function renderVideo(cdp: Cdp, ffmpeg: string, report: WrappedReport, outDir: string, format: "mp4" | "webm", log: (s: string) => void): Promise<string> {
  const out = join(outDir, `vibewrap-${report.year}.${format}`);
  const durationEnv = Number(process.env.VIBEWRAP_VIDEO_SECONDS);
  await cdp.eval(`window.__vibewrap.slideDurationSec = ${VIDEO_SLIDE_SEC}, true`);
  const full = await cdp.eval<number>("window.__vibewrap.totalDurationSec");
  // shortcut: VIBEWRAP_VIDEO_SECONDS trims the reel (used by smoke tests); no CLI flag for it yet.
  const total = durationEnv > 0 ? Math.min(durationEnv, full) : full + 0.6;
  const frames = Math.ceil(total * VIDEO_FPS);
  const codec = format === "webm"
    ? ["-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "32", "-row-mt", "1", "-deadline", "good", "-cpu-used", "4", "-c:a", "libopus", "-b:a", "128k"]
    : ["-c:v", "libx264", "-preset", "medium", "-crf", "18", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart"];
  const wavDir = await mkdtemp(join(tmpdir(), "vibewrap-audio-"));
  try {
    const wavPath = join(wavDir, "reel.wav");
    await writeFile(wavPath, synthesizeReelWav(report.enabledSlides, VIDEO_SLIDE_SEC, total));
    const ff = spawn(ffmpeg, [
      "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(VIDEO_FPS), "-i", "-", "-i", wavPath,
      // JPEG frames are full-range; convert to limited-range yuv420p so X/IG/iOS play it with correct blacks.
      "-map", "0:v", "-map", "1:a", "-vf", "scale=out_range=tv,format=yuv420p", ...codec, "-shortest", "-r", String(VIDEO_FPS), out,
    ], { stdio: ["pipe", "ignore", "pipe"] });
    let ffErr = "";
    ff.stderr!.on("data", (d) => { ffErr += String(d); });
    const done = new Promise<void>((res, rej) => {
      ff.on("error", rej);
      ff.on("close", (code) => (code === 0 ? res() : rej(new Error(`ffmpeg exited ${code}: ${ffErr.trim().slice(-400)}`))));
    });
    done.catch(() => {}); // surfaced below
    log(`Rendering ${frames} frames (${total.toFixed(1)}s at ${VIDEO_FPS}fps)…`);
    for (let f = 0; f < frames; f++) {
      await cdp.eval(`window.__vibewrap.seek(${(f / VIDEO_FPS).toFixed(4)}), new Promise(r => requestAnimationFrame(() => r(true)))`);
      const buf = await shot(cdp, "jpeg");
      if (!ff.stdin!.write(buf)) await new Promise((r) => ff.stdin!.once("drain", r));
      if (f % (VIDEO_FPS * 5) === 0) log(`Video ${Math.round((f / frames) * 100)}%`);
    }
    ff.stdin!.end();
    await done;
    log(`Video → ${out}`);
    return out;
  } finally {
    await rm(wavDir, { recursive: true, force: true }).catch(() => {});
  }
}
