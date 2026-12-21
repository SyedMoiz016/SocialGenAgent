import assert from "node:assert/strict";
import test from "node:test";
import schedulerRouter from "../routes/schedulerRoutes.js";
import { runSchedulerTick } from "../controllers/schedulerController.js";

const originalSecret = process.env.CRON_SECRET;

function nextError(request) {
  return new Promise((resolve) => {
    runSchedulerTick(request, {}, resolve);
  });
}

test("registers the external POST cron endpoint before JWT protection", () => {
  const layer = schedulerRouter.stack.find(
    (entry) => entry.route?.path === "/cron/publish-scheduled-posts"
  );

  assert.ok(layer, "external cron route should be registered");
  assert.equal(layer.route.methods.post, true);
  assert.equal(
    schedulerRouter.stack.indexOf(layer) < schedulerRouter.stack.findIndex((entry) => entry.name === "protect"),
    true
  );
});

test("rejects an external cron request without the Bearer secret", async () => {
  process.env.CRON_SECRET = "a".repeat(40);
  const error = await nextError({ headers: {} });
  assert.equal(error.statusCode, 401);
});

test("rejects a weakly configured cron secret", async () => {
  process.env.CRON_SECRET = "too-short";
  const error = await nextError({ headers: { authorization: "Bearer too-short" } });
  assert.equal(error.statusCode, 401);
});

test.after(() => {
  if (originalSecret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = originalSecret;
});
