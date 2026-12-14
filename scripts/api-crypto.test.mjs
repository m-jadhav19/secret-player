import assert from "node:assert/strict";
import {
  deriveSessionKey,
  deriveSessionKeyMaterial,
  importRawAesKey,
  sealJson,
  openJson,
} from "../src/lib/api-crypto-shared.ts";

const secret = "dev-secret-at-least-32-chars!!";
const sid = "sess_test";

const key = await deriveSessionKey(sid, secret);
const token = await sealJson({ r: 12, w: false }, key);
const out = await openJson(token, key);
assert.equal(out.r, 12);
assert.equal(out.w, false);

const a = await deriveSessionKeyMaterial(sid, secret);
const b = await deriveSessionKeyMaterial(sid, secret);
assert.equal(a.b64, b.b64);
const clientKey = await importRawAesKey(a.b64);
const cross = await openJson(token, clientKey);
assert.equal(cross.r, 12);
console.log("api-crypto ok");