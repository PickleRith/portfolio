import type { APIRoute } from "astro";
import { RoomAgentDispatch, RoomConfiguration } from "@livekit/protocol";
import { AccessToken } from "livekit-server-sdk";
import { sameOrigin } from "@/lib/admin-auth";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
	if (!sameOrigin(request)) return new Response(null, { status: 403 });

	const url = import.meta.env.LIVEKIT_URL || process.env.LIVEKIT_URL;
	const key = import.meta.env.LIVEKIT_API_KEY || process.env.LIVEKIT_API_KEY;
	const secret = import.meta.env.LIVEKIT_API_SECRET || process.env.LIVEKIT_API_SECRET;
	if (!url || !key || !secret || !/^wss:\/\//.test(url)) {
		return Response.json(
			{ error: "The voice guide is not configured yet." },
			{ status: 503, headers: { "Cache-Control": "no-store" } },
		);
	}

	try {
		const room = `portfolio-${crypto.randomUUID()}`;
		const token = new AccessToken(key, secret, {
			identity: `visitor-${crypto.randomUUID()}`,
			name: "Portfolio visitor",
			ttl: "5m",
		});
		token.addGrant({ roomJoin: true, room, canPublish: true, canPublishData: true, canSubscribe: true });
		token.roomConfig = new RoomConfiguration({
			agents: [new RoomAgentDispatch({ agentName: "portfolio-guide" })],
		});
		return Response.json(
			{ server_url: url, participant_token: await token.toJwt() },
			{ status: 201, headers: { "Cache-Control": "no-store, private" } },
		);
	} catch (error) {
		console.error("LiveKit token creation failed", error);
		return Response.json(
			{ error: "Could not start the voice guide. Please try again." },
			{ status: 500, headers: { "Cache-Control": "no-store" } },
		);
	}
};
