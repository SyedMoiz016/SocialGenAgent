import assert from "node:assert/strict";
import test from "node:test";
import jwt from "jsonwebtoken";

process.env.VERCEL = "1";
process.env.FRONTEND_URL = "http://localhost:5173";
process.env.JWT_SECRET = "oauth-route-test-secret";
process.env.TOKEN_ENCRYPTION_KEY = "oauth-route-test-encryption-secret";
process.env.META_APP_ID = "test-meta-app-id";
process.env.META_APP_SECRET = "test-meta-app-secret";
process.env.META_CALLBACK_URL = "http://localhost:5000/api/social/facebook/callback";
process.env.FACEBOOK_CONFIG_ID = "test-facebook-config-id";

const [{ default: app }, { protect }, { connectPlatform }, { default: OAuthState }, { default: User }] = await Promise.all([
  import("../server.js"),
  import("../middleware/authMiddleware.js"),
  import("../controllers/socialController.js"),
  import("../models/OAuthState.js"),
  import("../models/User.js"),
]);

function getRoute(path) {
  const layer = app._router.stack.find((item) => item.route?.path === path);
  assert.ok(layer, `Expected route ${path} to be registered.`);
  return layer.route.stack[0].handle;
}

function getSocialRouterIndex() {
  return app._router.stack.findIndex((item) => (
    item.name === "router" && item.handle?.stack?.some((child) => child.route?.path === "/social/accounts")
  ));
}

async function invokeCallback(query) {
  const response = {
    redirectedTo: "",
    redirect(url) {
      this.redirectedTo = url;
    },
  };

  await getRoute("/api/social/facebook/callback")(
    {
      method: "GET",
      baseUrl: "/api",
      path: "/social/facebook/callback",
      params: {},
      query,
    },
    response
  );

  return response.redirectedTo;
}

test("Facebook callback is registered before the private social router", () => {
  const callbackIndex = app._router.stack.findIndex(
    (item) => item.route?.path === "/api/social/facebook/callback"
  );

  assert.notEqual(callbackIndex, -1);
  assert.ok(callbackIndex < getSocialRouterIndex());
});

test("Facebook callback reaches its controller without a JWT", async () => {
  const redirect = await invokeCallback({ error: "access_denied" });

  assert.match(redirect, /error=facebook_connection_failed/);
});

test("Facebook callback rejects an invalid OAuth state", async () => {
  const originalFindOne = OAuthState.findOne;
  OAuthState.findOne = async () => null;

  try {
    const redirect = await invokeCallback({ code: "test-code", state: "invalid-state" });
    assert.match(redirect, /error=facebook_connection_failed/);
  } finally {
    OAuthState.findOne = originalFindOne;
  }
});

test("Facebook connect without a JWT returns 401", async () => {
  const request = {
    method: "GET",
    baseUrl: "/api",
    path: "/social/facebook/connect",
    headers: {},
  };
  let receivedError;

  await protect(request, {}, (error) => {
    receivedError = error;
  });

  assert.equal(receivedError?.statusCode, 401);
  assert.equal(receivedError?.message, "Authentication token is required.");
});

test("Facebook connect with a valid JWT starts OAuth", async () => {
  const originalFindById = User.findById;
  const originalCreate = OAuthState.create;
  const userId = "000000000000000000000001";
  let savedState;

  User.findById = async () => ({ _id: userId });
  OAuthState.create = async (state) => {
    savedState = state;
    return state;
  };

  try {
    const request = {
      method: "GET",
      baseUrl: "/api",
      path: "/social/facebook/connect",
      headers: {
        authorization: `Bearer ${jwt.sign({ id: userId }, process.env.JWT_SECRET)}`,
      },
      params: { platform: "facebook" },
    };

    await protect(request, {}, (error) => {
      if (error) throw error;
    });

    const response = {
      statusCode: 200,
      payload: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        this.payload = payload;
      },
    };

    await connectPlatform(request, response, (error) => {
      if (error) throw error;
    });

    assert.equal(response.statusCode, 200);
    assert.equal(response.payload.success, true);
    assert.match(response.payload.authorizationUrl, /facebook\.com/);
    assert.match(response.payload.authorizationUrl, /config_id=test-facebook-config-id/);
    assert.doesNotMatch(response.payload.authorizationUrl, /scope=/);
    assert.equal(savedState.userId, userId);
    assert.equal(savedState.platform, "facebook");
  } finally {
    User.findById = originalFindById;
    OAuthState.create = originalCreate;
  }
});
