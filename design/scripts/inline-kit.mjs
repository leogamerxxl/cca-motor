import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const KIT = join(dirname(fileURLToPath(import.meta.url)), "..", "kit");
const strip = (file) => readFileSync(join(KIT, file), "utf8").replace(/^export /gm, "");

export function kitScript() {
  return strip("iso-kit.mjs");
}

export function glScript() {
  return strip("gl.mjs");
}

export function turnScript() {
  return strip("turn.mjs");
}

export function fixedScript() {
  return strip("turn-fixed.mjs") + "\n" + strip("canvas-painter.mjs");
}

export function glSharedScript() {
  return strip("gl-shared.mjs");
}

// model.mjs al unei figuri, pentru pagină: fără `export`, iar importul rezultatelor
// (`import { REZ } from "../kit/rezultate.mjs";`) devine `const REZ = {…};` cu valorile citite acum
// din fișierele etapelor. Pagina rămâne de sine stătătoare (fără server, fără fișiere externe).
export async function modelScript(file) {
  const { REZ } = await import("../kit/rezultate.mjs");
  const text = readFileSync(file, "utf8");
  const line = /^import \{ REZ \} from "\.\.\/kit\/rezultate\.mjs";$/m;
  if (/^import /m.test(text.replace(line, ""))) throw new Error(`${file}: model.mjs nu poate importa altceva decât REZ`);
  return text.replace(line, `const REZ = ${JSON.stringify(REZ)};`).replace(/^export /gm, "");
}
