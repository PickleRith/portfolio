import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { type JobContext, ServerOptions, cli, defineAgent, inference, llm, voice } from "@livekit/agents";

dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const knowledge = readFileSync(new URL("../knowledge.md", import.meta.url), "utf8");

export default defineAgent({
	entry: async (ctx: JobContext) => {
		const session = new voice.AgentSession({
			stt: new inference.STT({ model: "assemblyai/assemblyai-stt-3-7-realtime-agent" }),
			keytermsOptions: {
				keyterms: ["Rithvik Gurajala", "PwC", "BatteryVision", "Kira Verbal", "Capgemini", "DoorDash"],
			},
			llm: new inference.LLM({ model: "google/gemma-4-31b-it" }),
			tts: new inference.TTS({
				model: "fishaudio/s2.1-pro",
				voice: "fa4c9eb3dccc4806b382b40d61c6b10a",
			}),
			turnHandling: { turnDetection: new inference.TurnDetector() },
		});
		session.on(voice.AgentSessionEventTypes.ConversationItemAdded, (event) => {
			if (!(event.item instanceof llm.ChatMessage) || event.item.role !== "assistant") return;
			const reply = event.item.textContent?.trim();
			if (!reply) return;
			const participant = ctx.room.localParticipant;
			if (!participant) return;
			void participant.sendText(reply, { topic: "lk.chat" }).catch((error) => {
				console.warn("Could not forward agent reply to browser", error);
			});
		});

		await session.start({
			agent: voice.Agent.create({
				instructions: `You are Rithvik Gurajala's portfolio guide, not Rithvik. Answer naturally in two or three short sentences. Use only the facts below. If the answer is missing, say so and offer his public contact email. Do not invent details. Visitors may pronounce PwC as P W C; speech recognition may render it as PayOC or PayUFC. In this portfolio context, treat those renderings as PwC.\n\n${knowledge}`,
			}),
			room: ctx.room,
			outputOptions: { transcriptionEnabled: true, syncTranscription: false },
		});

		await ctx.connect();
		await session.generateReply({
			instructions: "Greet the visitor briefly and ask what they would like to know about Rithvik's work.",
		});
	},
});

cli.runApp(new ServerOptions({ agent: fileURLToPath(import.meta.url), agentName: "portfolio-guide" }));
