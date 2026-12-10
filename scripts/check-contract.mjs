import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const path = "contracts/expanded-paper-api-v1.json";
const checksum = createHash("sha256")
  .update(await readFile(path))
  .digest("hex");
const pinned = (
  await readFile("contracts/expanded-paper-api-v1.sha256", "utf8")
).split(/\s+/)[0];
const expanded = JSON.parse(await readFile(path));
if (
  checksum !== pinned ||
  Object.keys(expanded.paths).length !== 22 ||
  !Object.keys(expanded.paths).every((route) =>
    route.startsWith("/api/v1/option-trials"),
  )
) {
  throw new Error("Pinned expanded paper contract is stale or incomplete.");
}

console.log(`Contract verified: expanded paper ${expanded.info.version}.`);
