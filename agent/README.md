# Portfolio voice guide

The portfolio website issues a short-lived, room-scoped LiveKit token when a visitor starts a voice session. This separate worker joins that room as `portfolio-guide`, listens to speech or typed questions, and answers from [knowledge.md](./knowledge.md). The browser uses LiveKit for audio and transcripts. The agent uses LiveKit Inference for speech recognition, language generation, and speech synthesis, so it does not need ElevenLabs credentials.

## Configure

Create a LiveKit Cloud project. Add `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` to the portfolio's ignored root `.env` file for local use. Use the same values in the Vercel project's server environment variables. Never prefix these keys with `PUBLIC_`.

Install Node.js 24 or newer. From this folder, run `npm ci` and then `npm run dev` to start the worker. In another terminal, run `npm run dev` in the portfolio root. Open the portfolio and press **Talk to my profile**.

## Deploy

The worker needs a persistent runtime; Vercel only hosts the website and token endpoint. Install the LiveKit CLI, sign in with `lk cloud auth`, and run `lk agent create` from this folder. The included Dockerfile runs the worker on Node.js 24. Once the LiveKit deployment is healthy, set the three LiveKit variables in Vercel and deploy the website. The agent dispatch name in the token endpoint and worker must both remain `portfolio-guide`.

The public token endpoint checks the request origin and limits tokens to a unique room with a five-minute expiry. For a public site with significant traffic, add provider-level rate limiting and spend alerts before enabling broad access.
