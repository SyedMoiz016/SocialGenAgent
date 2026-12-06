class BaseAgent {
  constructor(agentName) {
    if (!agentName) {
      throw new Error("Agent name is required.");
    }

    this.agentName = agentName;
  }

  async execute() {
    throw new Error(`${this.agentName} must implement execute(input).`);
  }
}

export default BaseAgent;
