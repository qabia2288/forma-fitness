import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { repositoryPool } from "../server/repositories.ts";
import { getScopeGeneration, guardScope, scopedStorageKey, setDataScope } from "../src/auth/dataScope.ts";
import { identity, verificationError } from "../server/identity.ts";

test("temporary auth connectivity failures never invalidate the account session", () => {
  for (const status of [0, 429, 500, 502, 503]) {
    const error = verificationError({ status });
    assert.equal(error.status, 503);
    assert.match(error.message, /Повторить/);
  }
  for (const status of [400, 401, 403]) {
    assert.equal(verificationError({ status }).status, 401);
  }
  assert.equal(verificationError(null).status, 401);
});

test("scope changes suppress stale results and isolate browser storage keys", () => {
  setDataScope("guest");
  const generation = getScopeGeneration();
  const updates: unknown[] = [];
  const write = guardScope((value: { value?: string }) => updates.push(value));
  assert.equal(scopedStorageKey("plans"), "plans");
  setDataScope("test-account-a");
  assert.equal(getScopeGeneration(), generation + 1);
  write({ value: "private old diary" });
  assert.deepEqual(updates, []);
  assert.equal(scopedStorageKey("plans"), "plans:account:test-account-a");
  assert.throws(() => setDataScope("../bad"));
  setDataScope("guest");
});

test("preview rejects unverified identity and only permits explicit guest mode", async () => {
  assert.equal((await identity(undefined, "guest")).id, "guest");
  await assert.rejects(identity(undefined, "account-a"), { status: 401 });
  await assert.rejects(identity(undefined, undefined), { status: 401 });
  await assert.rejects(identity("forged-token", "account-a"), { status: 401 });
});

test("concurrent account repository graphs retain separate persisted diaries", async () => {
  const directory = await mkdtemp(join(tmpdir(), "forma-auth-test-"));
  const pool = repositoryPool(directory);
  const [a, b, guest] = await Promise.all([pool("account-a"), pool("account-b"), pool("guest")]);
  const [wa, wb] = await Promise.all([a.startWorkout("A"), b.startWorkout("B")]);
  assert.equal(wa.userId, "account-a");
  assert.equal(wb.userId, "account-b");
  assert.equal((await a.loadActive()).title, "A");
  assert.equal((await b.loadActive()).title, "B");
  assert.equal(await guest.loadActive(), null);
  const reopened = repositoryPool(directory);
  assert.equal((await (await reopened("account-a")).loadActive()).id, wa.id);
  assert.equal((await (await reopened("account-b")).loadActive()).id, wb.id);
});
