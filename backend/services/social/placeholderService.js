import BaseSocialService from "./BaseSocialService.js";

class PlaceholderSocialService extends BaseSocialService {
  constructor(platform, todo) {
    super(platform);
    this.todo = todo;
  }

  createNotImplementedError() {
    const error = new Error(`${this.platform} integration is prepared but not implemented yet. ${this.todo}`);
    error.statusCode = 501;
    return error;
  }

  async getAuthorizationUrl() {
    throw this.createNotImplementedError();
  }

  async handleCallback() {
    throw this.createNotImplementedError();
  }

  async refreshAccessToken() {
    throw this.createNotImplementedError();
  }

  async publishTextPost() {
    throw this.createNotImplementedError();
  }
}

export const instagramService = new PlaceholderSocialService(
  "instagram",
  "Requires Meta app setup, Instagram professional account, Graph API permissions, and review where applicable."
);

export const facebookService = new PlaceholderSocialService(
  "facebook",
  "Requires Meta app setup, Facebook Page permissions, and Graph API publishing permission review where applicable."
);

export const linkedinService = new PlaceholderSocialService(
  "linkedin",
  "Requires LinkedIn app setup and the correct Sign In / posting products approved for the application."
);
