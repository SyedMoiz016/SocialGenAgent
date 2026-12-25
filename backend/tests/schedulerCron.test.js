import assert from "node:assert/strict";
import test from "node:test";
import cronRouter from "../routes/cronRoutes.js";
import schedulerRouter from "../routes/schedulerRoutes.js";
import { cronAuth, isValidCronAuthorization } from "../middleware/cronAuthMiddleware.js";
import { runSchedulerTick, testSchedulerAuth } from "../controllers/schedulerController.js";

const originalSecret = process.env.CRON_SECRET;

function authResponse() {
  return {
    statusCode: 0,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(value) {
      this.body = value;
    },
  };
}

function request(headers = {}) {
  return {
    method: "POST",
    baseUrl: "/api",
    path: "/cron/test-auth",
    headers,
  };
}

test("registers both cron endpoints outside the JWT scheduler router", () => {
  assert.ok(cronRouter.stack.some((entry) => entry.route?.path === "/cron/publish-scheduled-posts"));
  assert.ok(cronRouter.stack.some((entry) => entry.route?.path === "/cron/test-auth"));
  assert.equal(
    schedulerRouter.stack.some((entry) => entry.route?.path === "/cron/publish-scheduled-posts"),
    false
  );
  assert.equal(schedulerRouter.stack.find((entry) => entry.name === "protect") !== undefined, true);
});

test("rejects a missing cron credential", () => {
  process.env.CRON_SECRET = "a".repeat(40);
  const response = authResponse();
  cronAuth(request(), response, () => {});
  assert.equal(response.statusCode, 401);
});

test("rejects a weak or incorrect cron credential", () => {
  process.env.CRON_SECRET = "too-short";
  const weakResponse = authResponse();
  cronAuth(request({ authorization: "Bearer too-short" }), weakResponse, () => {});
  assert.equal(weakResponse.statusCode, 401);

  process.env.CRON_SECRET = "a".repeat(40);
  const incorrectResponse = authResponse();
  cronAuth(request({ authorization: `Bearer ${"b".repeat(40)}` }), incorrectResponse, () => {});
  assert.equal(incorrectResponse.statusCode, 401);
});

test("accepts valid cron credentials and runs a mocked scheduler worker", async () => {
  process.env.CRON_SECRET = "a".repeat(40);
  let workerCalled = false;
  const response = authResponse();

  assert.equal(
    isValidCronAuthorization(request({ authorization: `Bearer ${process.env.CRON_SECRET}` })),
    true
  );

  await runSchedulerTick(
    request({ authorization: `Bearer ${process.env.CRON_SECRET}` }),
    response,
    (error) => { throw error; },
    async () => { workerCalled = true; }
  );

  assert.equal(workerCalled, true);
  assert.equal(response.statusCode, 200);
});

test("validates and serves the no-op cron auth endpoint without publishing", () => {
  process.env.CRON_SECRET = "a".repeat(40);
  const response = authResponse();

  cronAuth(
    request({ authorization: `Bearer ${process.env.CRON_SECRET}` }),
    response,
    () => testSchedulerAuth({}, response)
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.message, "Cron authentication successful.");
});

test.after(() => {
  if (originalSecret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = originalSecret;
});
