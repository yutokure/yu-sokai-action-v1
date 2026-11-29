// Retain synchronous article lookup for the manual generator and offline tools.
// The game loads the requested article language when the guide opens.
import { LOCALES } from "../localization/index.js";
import { loadGuideArticles } from "./runtime-catalog.js";

await Promise.all(LOCALES.map(({ id }) => loadGuideArticles(id)));

export * from "./runtime-catalog.js";
