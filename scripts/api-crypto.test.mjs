import assert from "node:assert/strict";
import { deriveSessionKey, sealJson, openJson } from "../src/lib/api-crypto-shared.ts";

const key = await deriveSessionKey("sess_test", "dev-secret-at-least-32-chars!!");
const token = await sealJson({ r: 12, w: false }, key);
const out = await openJson(token, key);
assert.equal(out.r, 12);
assert.equal(out.w, false);
console.log("api-crypto ok");