import test from "node:test";
import assert from "node:assert/strict";
import { loadServerConfig } from "../apps/mcp-server/src/config.ts";

test("safe local defaults", () => {
  assert.deepEqual(loadServerConfig({}), { host: "127.0.0.1", port: 8787 });
});
test("custom host and port", () => {
  assert.deepEqual(loadServerConfig({ HOST: "0.0.0.0", PORT: "8080" }), { host: "0.0.0.0", port: 8080 });
});
test("boundary ports", () => {
  assert.equal(loadServerConfig({ PORT: "1" }).port, 1);
  assert.equal(loadServerConfig({ PORT: "65535" }).port, 65535);
});
for (const port of ["", "0", "-1", "65536", "abc", "3000.5", "3000junk", "1e3"]) {
  test(`rejects invalid PORT ${JSON.stringify(port)}`, () => {
    assert.throws(() => loadServerConfig({ PORT: port }), /Invalid PORT/);
  });
}
for (const host of ["", " ", "http://localhost", "localhost:8080", "bad host"]) {
  test(`rejects invalid HOST ${JSON.stringify(host)}`, () => {
    assert.throws(() => loadServerConfig({ HOST: host }), /Invalid HOST/);
  });
}
