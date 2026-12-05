import { copyFile, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";

const source = process.env.BACKEND_EXPANDED_OPENAPI_PATH;
if (!source) {
  throw new Error(
    "Set BACKEND_EXPANDED_OPENAPI_PATH to the backend contracts/paper-trial/expanded-api-v1.json file.",
  );
}
const destination = resolve("contracts/expanded-paper-api-v1.json");
await copyFile(resolve(source), destination);
const checksum = createHash("sha256")
  .update(await readFile(destination))
  .digest("hex");
await writeFile(
  "contracts/expanded-paper-api-v1.sha256",
  `${checksum}  expanded-paper-api-v1.json\n`,
);
console.log(`Pinned expanded paper contract ${checksum}.`);
