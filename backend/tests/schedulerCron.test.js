import assert from "node:assert/strict";
import test from "node:test";
import jwt from "jsonwebtoken";
import cronRouter from "../routes/cronRoutes.js";
import schedulerRouter from "../routes/schedulerRoutes.js";
import socialRouter from "../routes/socialRoutes.js";
import { cronAuth, isValidCronAuthorization } from "../middleware/cronAuthMiddleware.js";
import { protect } from "../middleware/authMiddleware.js";
import { runSchedulerTick, testSchedulerAuth } from "../controllers/schedulerController.js";
import { getAccounts } from "../controllers/socialController.js";
import User from "../models/User.js";
import SocialAccount from "../models/SocialAccount.js";

const originalSecret = process.env.CRON_SECRET;
const originalJwtSecret = process.env.JWT_SECRET;
const originalUserFindById = User.findById;
const originalSocialAccountFind = SocialAccount.find;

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
  const publishRoute = cronRouter.stack.find((entry) => entry.route?.path === "/cron/publish-scheduled-posts");
  const authRoute = cronRouter.stack.find((entry) => entry.route?.path === "/cron/test-auth");
  assert.ok(publishRoute);
  assert.ok(authRoute);
  assert.deepEqual(publishRoute.route.stack.map((layer) => layer.name), ["cronAuth", "runSchedulerTick"]);
  assert.deepEqual(authRoute.route.stack.map((layer) => layer.name), ["cronAuth", "testSchedulerAuth"]);
  assert.equal(cronRouter.stack.some((entry) => entry.name === "cronAuth"), false);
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

test("keeps regular JWT and cron authentication separate", async () => {
  process.env.CRON_SECRET = "c".repeat(40);
  process.env.JWT_SECRET = "test-jwt-secret";
  const user = { _id: "user-for-auth-boundary" };
  User.findById = async () => user;
  SocialAccount.find = () => ({ sort: async () => [] });

  const validJwtRequest = request({
    authorization: `Bearer ${jwt.sign({ id: user._id }, process.env.JWT_SECRET)}`,
  });
  validJwtRequest.method = "GET";
  validJwtRequest.path = "/social/accounts";
  let jwtError = null;
  await protect(validJwtRequest, {}, (error) => { jwtError = error || null; });
  assert.equal(jwtError, null);
  assert.equal(validJwtRequest.user, user);

  const accountsResponse = authResponse();
  await getAccounts(validJwtRequest, accountsResponse, (error) => { throw error; });
  assert.equal(accountsResponse.statusCode, 200);

  const missingJwtRequest = { ...validJwtRequest, headers: {} };
  let missingJwtError = null;
  await protect(missingJwtRequest, {}, (error) => { missingJwtError = error; });
  assert.equal(missingJwtError.statusCode, 401);

  const cronSecretAsJwtRequest = {
    ...validJwtRequest,
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
  };
  let cronAsJwtError = null;
  await protect(cronSecretAsJwtRequest, {}, (error) => { cronAsJwtError = error; });
  assert.equal(cronAsJwtError.statusCode, 401);

  assert.equal(socialRouter.stack[0].name, "protect");
  assert.equal(cronRouter.stack.every((entry) => entry.name !== "cronAuth"), true);
});

test.after(() => {
  if (originalSecret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = originalSecret;
  if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalJwtSecret;
  User.findById = originalUserFindById;
  SocialAccount.find = originalSocialAccountFind;
});
