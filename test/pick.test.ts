// Choosing paths with the system's file dialog, which only the desktop app has.
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import { createApp, type AppOptions } from "../src/server/app.js";
import { lanAllowed } from "../src/server/lan.js";

const nothing = async () => {};
let stop = nothing;
afterEach(async () => {
  await stop();
  stop = nothing;
});
async function start(pickPaths?: AppOptions["pickPaths"]) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "kifu-pick-"));
  const app = createApp({ dbPath: path.join(dir, "t.db"), autoBackup: false, pickPaths });
  const base = `http://127.0.0.1:${await app.listen()}`;
  stop = async () => {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  };
  const post = async (body: unknown) => {
    const r = await fetch(base + "/api/pick", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { status: r.status, body: await r.json() };
  };
  return { post, available: async () => (await (await fetch(base + "/api/pick")).json()).available };
}

it("asks the dialog for the kind of path, starting from the current one", async () => {
  const asked: unknown[] = [];
  const { post, available } = await start(async (...a) => (asked.push(a), ["/x/engine"]));
  expect(await available()).toBe(true);
  expect(await post({ kind: "engine", current: "/old" })).toEqual({ status: 200, body: { paths: ["/x/engine"] } });
  expect(asked).toEqual([["engine", "/old"]]);
  expect((await post({ kind: "toString" })).status).toBe(400);
});
it("says when there is no dialog", async () => {
  const { post, available } = await start();
  expect(await available()).toBe(false);
  expect((await post({ kind: "engine" })).status).toBe(404);
});
it("can't be opened from a phone", () => expect(lanAllowed("POST", "/api/pick")).toBe(false));
