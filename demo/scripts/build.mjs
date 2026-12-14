// Build the site: copy src/ to dist/. (version.json is written where the commit is known: the image build or the deploy.)
import { cpSync, rmSync } from "node:fs";

rmSync("dist", { recursive: true, force: true });
cpSync("src", "dist", { recursive: true });
console.log("built dist/");
