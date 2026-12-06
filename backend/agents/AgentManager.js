class AgentManager {
  constructor() {
    this.agents = new Map();
  }

  registerAgent(key, agent) {
    if (!key || !agent || typeof agent.execute !== "function") {
      throw new Error("A valid agent key and executable agent instance are required.");
    }

    this.agents.set(key, agent);
  }

  getAgent(key) {
    const agent = this.agents.get(key);

    if (!agent) {
      throw new Error(`Agent '${key}' is not registered.`);
    }

    return agent;
  }

  async executeAgent(key, input) {
    const agent = this.getAgent(key);
    return agent.execute(input);
  }

  listAgents() {
    return Array.from(this.agents.keys());
  }
}

export default AgentManager;
