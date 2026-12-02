import type { RendererApi } from "./types.js";
import { buildStoryHtml } from "./player.js";
import { exportMedia } from "./exporter.js";

export { buildStoryHtml, exportMedia };
export { vibewrapLogoSvg, archetypeEmblemSvg } from "./svgs.js";

export const renderer: RendererApi = { buildStoryHtml, exportMedia };
