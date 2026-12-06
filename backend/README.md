# SocialGen AI Backend

Scalable multi-agent backend foundation for a Social Media Marketing Automation system.

## Implemented Agent

- `ContentGenerationAgent`

## Future Agent Extension

Future agents should extend `BaseAgent` and implement:

```js
async execute(input) {}
```

Then register the new agent with `AgentManager`.

## Setup

```bash
cd backend
npm install
copy .env.example .env
npm run dev
```

Add your real credentials to `.env`.

## API Endpoints

- `POST /api/agents/content/generate`
- `GET /api/content/history`
- `GET /api/content/:id`
- `DELETE /api/content/:id`

## Example Generate Request

```json
{
  "productName": "SocialGen AI",
  "description": "AI-based social media marketing automation platform",
  "audience": "small business owners and marketing teams",
  "platform": "Instagram"
}
```
