import assert from "node:assert/strict";
import test from "node:test";
import { createScheduledPost, getSchedulerCampaign } from "../controllers/schedulerController.js";
import Campaign from "../models/Campaign.js";
import Content from "../models/Content.js";
import ScheduledPost from "../models/ScheduledPost.js";
import SocialAccount from "../models/SocialAccount.js";

const originalCampaignFindOne = Campaign.findOne;
const originalContentFind = Content.find;
const originalContentFindOne = Content.findOne;
const originalScheduledFindOne = ScheduledPost.findOne;
const originalScheduledCreate = ScheduledPost.create;
const originalAccountFindOne = SocialAccount.findOne;

test("scheduler resolves a user's campaign content for the scheduling preview", async () => {
  const campaign = { _id: "65f000000000000000000001", userId: "65f000000000000000000010", name: "Spring launch", contentId: "65f000000000000000000002", contentIds: [] };
  const content = { _id: "65f000000000000000000002", userId: "65f000000000000000000010", platform: "Instagram", productName: "Everyday shoe", caption: "A real caption", hashtags: ["#shoes"], callToAction: "Shop today", productDescription: "Verified details" };
  Campaign.findOne = () => ({ lean: async () => campaign });
  Content.find = () => ({ sort: () => ({ lean: async () => [content] }) });

  const response = { statusCode: 0, body: null, status(code) { this.statusCode = code; return this; }, json(value) { this.body = value; } };
  await getSchedulerCampaign({ params: { id: campaign._id }, user: { _id: campaign.userId } }, response, (error) => { throw error; });

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data.posts[0].caption, content.caption);
  assert.deepEqual(response.body.data.posts[0].hashtags, content.hashtags);
  assert.equal(response.body.data.posts[0].callToAction, content.callToAction);
});

test("scheduler preview preserves campaign-level generated content when no content reference exists", async () => {
  const campaign = {
    _id: "65f000000000000000000003",
    userId: "65f000000000000000000010",
    name: "Sneakers New collection",
    productName: "Sneakers",
    platforms: ["facebook"],
    caption: "Original campaign caption",
    hashtags: ["#sneakers"],
    callToAction: "Shop the collection",
    generatedImageUrl: "https://cdn.example.com/sneakers.jpg",
    contentId: null,
    contentIds: [],
  };
  Campaign.findOne = () => ({ lean: async () => campaign });
  Content.find = () => ({ sort: () => ({ lean: async () => [] }) });

  const response = { statusCode: 0, body: null, status(code) { this.statusCode = code; return this; }, json(value) { this.body = value; } };
  await getSchedulerCampaign({ params: { id: campaign._id }, user: { _id: campaign.userId } }, response, (error) => { throw error; });

  const post = response.body.data.posts[0];
  assert.equal(post.caption, campaign.caption);
  assert.deepEqual(post.hashtags, campaign.hashtags);
  assert.equal(post.callToAction, campaign.callToAction);
  assert.equal(post.imageUrl, campaign.generatedImageUrl);
});

test("scheduler builds post text from campaign-linked generated content", async () => {
  const campaign = { _id: "65f000000000000000000001", userId: "65f000000000000000000010", name: "Spring launch", contentId: "65f000000000000000000002", contentIds: [], platforms: ["instagram"], caption: "" };
  const content = { _id: "65f000000000000000000002", userId: "65f000000000000000000010", platform: "Instagram", caption: "A real caption", hashtags: ["shoes"], callToAction: "Shop today", productImage: "" };
  const account = { _id: "65f000000000000000000003", userId: "65f000000000000000000010", platform: "instagram", connected: true };
  let created;
  Campaign.findOne = async () => campaign;
  Content.findOne = async () => content;
  SocialAccount.findOne = async () => account;
  ScheduledPost.findOne = () => ({ select: () => ({ lean: async () => null }) });
  ScheduledPost.create = async (value) => { created = value; return value; };

  const response = { statusCode: 0, body: null, status(code) { this.statusCode = code; return this; }, json(value) { this.body = value; } };
  await createScheduledPost({ body: { campaignId: campaign._id, contentId: content._id, socialAccountId: account._id, platform: "instagram", scheduledAt: "2099-01-01T12:00:00.000Z", caption: "", hashtags: [], callToAction: "" }, user: { _id: campaign.userId } }, response, (error) => { throw error; });

  assert.equal(response.statusCode, 201);
  assert.equal(created.text, "A real caption\n\n#shoes\n\nShop today");
  assert.equal(created.contentId, content._id);
  assert.equal(created.campaignId, campaign._id);
});

test.after(() => {
  Campaign.findOne = originalCampaignFindOne;
  Content.find = originalContentFind;
  Content.findOne = originalContentFindOne;
  ScheduledPost.findOne = originalScheduledFindOne;
  ScheduledPost.create = originalScheduledCreate;
  SocialAccount.findOne = originalAccountFindOne;
});
