class BaseSocialService {
  constructor(platform) {
    this.platform = platform;
  }

  async getAuthorizationUrl() {
    throw new Error(`${this.platform} OAuth authorization is not implemented yet.`);
  }

  async handleCallback() {
    throw new Error(`${this.platform} OAuth callback is not implemented yet.`);
  }

  async consumeOAuthState() {
    throw new Error(`${this.platform} OAuth state validation is not implemented yet.`);
  }

  async refreshAccessToken() {
    throw new Error(`${this.platform} token refresh is not implemented yet.`);
  }

  async getProfile() {
    throw new Error(`${this.platform} profile lookup is not implemented yet.`);
  }

  async publishTextPost() {
    throw new Error(`${this.platform} text publishing is not implemented yet.`);
  }
}

export default BaseSocialService;
