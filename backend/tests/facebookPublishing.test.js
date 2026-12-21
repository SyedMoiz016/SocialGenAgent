import assert from "node:assert/strict";
import test from "node:test";
import { facebookService } from "../services/social/metaService.js";
import { encryptToken } from "../utils/tokenEncryption.js";
import { buildPostText } from "../utils/postText.js";

process.env.TOKEN_ENCRYPTION_KEY = "facebook-publishing-test-encryption-key";
process.env.META_GRAPH_VERSION = "v21.0";

const account = () => ({
  platform: "facebook",
  platformUserId: "page-123",
  metadata: { pageId: "page-123", pageTasks: ["CREATE_CONTENT"] },
  pageTasks: ["CREATE_CONTENT"],
  scopes: ["public_profile", "pages_show_list", "pages_read_engagement", "pages_manage_posts"],
  accessToken: encryptToken("page-access-token"),
});

test("Facebook text publishing posts to the Page feed and returns the confirmed ID", async () => {
  const originalFetch = global.fetch;
  let request;
  global.fetch = async (url, options) => {
    request = { url, options };
    return { ok: true, status: 200, async json() { return { id: "page-123_456" }; } };
  };

  try {
    const result = await facebookService.publishTextPost({ account: account(), text: "Launch caption #shoes" });
    assert.equal(result.platformPostId, "page-123_456");
    assert.match(request.url, /graph\.facebook\.com\/v21\.0\/page-123\/feed$/);
    assert.equal(request.options.method, "POST");
    assert.equal(request.options.body.get("message"), "Launch caption #shoes");
    assert.equal(request.options.body.get("access_token"), "page-access-token");
  } finally {
    global.fetch = originalFetch;
  }
});

test("Facebook image publishing posts an accessible image URL to the Page photos endpoint", async () => {
  const originalFetch = global.fetch;
  let request;
  global.fetch = async (url, options) => {
    request = { url, options };
    return { ok: true, status: 200, async json() { return { id: "photo-789" }; } };
  };

  try {
    const result = await facebookService.publishTextPost({
      account: account(),
      text: "New product visual",
      mediaUrl: "https://cdn.example.com/socialgen-shoe.jpg",
    });
    assert.equal(result.platformPostId, "photo-789");
    assert.match(request.url, /graph\.facebook\.com\/v21\.0\/page-123\/photos$/);
    assert.equal(request.options.body.get("url"), "https://cdn.example.com/socialgen-shoe.jpg");
    assert.equal(request.options.body.get("caption"), "New product visual");
    assert.equal(request.options.body.get("published"), "true");
  } finally {
    global.fetch = originalFetch;
  }
});

test("Facebook publishing rejects accounts without the stored publishing permissions", async () => {
  await assert.rejects(
    () => facebookService.publishTextPost({
      account: { ...account(), scopes: ["public_profile", "pages_show_list"] },
      text: "This must not publish",
    }),
    (error) => error.statusCode === 403 && /Reconnect Facebook/.test(error.message)
  );
});

test("generated content fields compose into one post without requiring manual text", () => {
  assert.equal(
    buildPostText({
      caption: "A caption",
      hashtags: ["#one", "two"],
      callToAction: "Shop now",
    }),
    "A caption\n\n#one #two\n\nShop now"
  );
});
