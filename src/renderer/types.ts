import type { WrappedReport } from "../schema.js";

export interface ExportOptions {
  outDir: string;
  /** Render 1080x1920 + 1200x675 PNG cards locally */
  png?: boolean;
  /** Render animated 1080x1920 30fps video locally */
  video?: boolean;
  /** Video container format when video=true */
  videoFormat?: "mp4" | "webm";
  /** Optional progress callback for the CLI */
  onProgress?: (step: string) => void;
}

export interface ExportResult {
  htmlPath: string;
  shareCardPngPath?: string;
  slidePngPaths: string[];
  videoPath?: string;
  warnings: string[];
}

export interface RendererApi {
  /** Returns a completely self-contained local HTML string for the interactive Direction B story player */
  buildStoryHtml(report: WrappedReport): string;
  /** Writes interactive HTML + optional PNG share cards + optional MP4/WebM video locally */
  exportMedia(report: WrappedReport, opts: ExportOptions): Promise<ExportResult>;
}
