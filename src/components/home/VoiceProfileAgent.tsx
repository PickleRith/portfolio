import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
	RoomAudioRenderer, SessionProvider, useAgent, useSession, useSessionMessages,
} from "@livekit/components-react";
import { TokenSource } from "livekit-client";

export default function VoiceProfileAgent() {
	const tokenSource = useMemo(() => TokenSource.endpoint("/api/livekit/token", { credentials: "same-origin" }), []);
	const session = useSession(tokenSource, { agentName: "portfolio-guide" });
	const agent = useAgent(session);
	const { messages, send, isSending } = useSessionMessages(session);
	const [draft, setDraft] = useState("");
	const [notice, setNotice] = useState("");
	const [starting, setStarting] = useState(false);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const sessionRef = useRef(session);
	sessionRef.current = session;

	useEffect(() => () => { void sessionRef.current.end(); }, []);

	const active = session.isConnected;
	const state = agent.state;
	const mode = starting || state === "connecting" || state === "initializing" || state === "pre-connect-buffering"
		? "connecting"
		: state === "speaking" ? "speaking"
		: state === "thinking" ? "thinking"
		: active ? "listening" : state === "failed" ? "error" : "ready";
	const statusLabel = mode === "error" ? "OFFLINE" : mode.toUpperCase();
	const statusNotice = notice || (mode === "connecting" ? "Connecting to the profile guide…"
		: mode === "speaking" ? "Your guide is speaking."
		: mode === "thinking" ? "Thinking about your question."
		: mode === "listening" ? "Ask about Rithvik’s work, projects, or experience."
		: mode === "error" ? "The voice guide is unavailable. Please try again."
		: "Ask by voice or type a question.");

	const startOrEnd = async () => {
		if (starting) return;
		if (active) {
			await session.end();
			setNotice("Voice session ended.");
			return;
		}
		if (!navigator.mediaDevices?.getUserMedia) {
			setNotice("Microphone access is unavailable in this browser.");
			return;
		}
		setNotice("");
		setStarting(true);
		try {
			await session.start({ tracks: { microphone: { enabled: true } } });
			await session.room.startAudio();
		} catch (error) {
			await session.end();
			setNotice(error instanceof Error ? error.message : "Could not start the voice guide. Please try again.");
		} finally {
			setStarting(false);
		}
	};

	const submitQuestion = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const text = draft.trim();
		if (!text) return;
		if (!active) {
			setNotice("Start a voice session before sending a typed question.");
			inputRef.current?.focus();
			return;
		}
		try {
			await send(text);
			setDraft("");
			setNotice("");
		} catch {
			setNotice("Your question could not be sent. Please try again.");
		}
	};

	useEffect(() => {
		const canvas = canvasRef.current;
		const context = canvas?.getContext("2d");
		if (!canvas || !context) return;
		let frame = 0;
		let phase = 0;
		let volume = 0;
		const draw = () => {
			const box = canvas.getBoundingClientRect();
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			if (canvas.width !== Math.round(box.width * dpr) || canvas.height !== Math.round(box.height * dpr)) {
				canvas.width = Math.round(box.width * dpr);
				canvas.height = Math.round(box.height * dpr);
			}
			const level = mode === "speaking"
				? agent.internal.agentParticipant?.audioLevel ?? 0
				: active ? session.room.localParticipant.audioLevel : 0;
			volume = volume * 0.75 + Math.min(1, Math.max(0, level)) * 0.25;
			phase += 0.075;
			context.clearRect(0, 0, canvas.width, canvas.height);
			context.beginPath();
			for (let i = 0; i < 96; i += 1) {
				const x = (i / 95) * canvas.width;
				const wave = Math.sin(i * 0.18 + phase) * 0.10 + Math.sin(i * 0.07 - phase * 0.8) * 0.08;
				const signal = active ? volume * (0.65 + Math.sin(i * 0.23 + phase * 2) * 0.35) : 0;
				const y = canvas.height * (0.5 + wave + signal * Math.sin(i * 0.31 + phase) * 0.38);
				if (i === 0) context.moveTo(x, y);
				else context.lineTo(x, y);
			}
			context.strokeStyle = active ? "#c4b6ff" : "rgba(196, 182, 255, .58)";
			context.lineWidth = 1.5 * dpr;
			context.shadowColor = "#9b7cff";
			context.shadowBlur = (active ? 12 : 5) * dpr;
			context.stroke();
			frame = requestAnimationFrame(draw);
		};
		draw();
		return () => cancelAnimationFrame(frame);
	}, [active, mode, agent.internal.agentParticipant, session.room]);

	const userMessage = [...messages].reverse().find((message) => message.type === "userTranscript" ||
		(message.type === "chatMessage" && message.from?.identity === session.room.localParticipant.identity));
	const agentMessage = [...messages].reverse().find((message) => message.type === "agentTranscript" ||
		(message.type === "chatMessage" && message.from?.identity !== session.room.localParticipant.identity));
	const answer = agentMessage && (!userMessage || agentMessage.timestamp >= userMessage.timestamp) ? agentMessage.message : "";

	return (
		<SessionProvider session={session}>
			<section className="voice-agent" aria-label="Voice profile guide">
				<div className="voice-agent-topline">
					<span>VOICE PROFILE / AI GUIDE</span>
					<span className={`voice-agent-status is-${mode}`}><i aria-hidden="true" />{statusLabel}</span>
				</div>
				<h2>Ask about my work.</h2>
				<p className="voice-agent-intro">A voice guide to my background, experience, and projects.</p>
				<div className={`voice-agent-wave is-${mode}`}>
					<canvas ref={canvasRef} aria-label="Voice waveform" role="img" />
					<span role="status" aria-live="polite" aria-atomic="true">{statusNotice}</span>
				</div>
				{(userMessage || answer) && <div className="voice-agent-response" aria-live="polite">
					{userMessage && <p className="voice-agent-question">YOU <span>{userMessage.message}</span></p>}
					{answer && <p className="voice-agent-answer">{answer}</p>}
				</div>}
				<form className="voice-agent-form" onSubmit={(event) => void submitQuestion(event)}>
					<input ref={inputRef} value={draft} onChange={(event) => setDraft(event.target.value)} aria-label="Ask a question about Rithvik" placeholder="Ask a follow-up..." />
					<button type="submit" disabled={!draft.trim() || isSending} aria-label="Send question">Ask</button>
				</form>
				<button className={`voice-agent-talk ${active ? "is-listening" : ""}`} type="button" onClick={() => void startOrEnd()} aria-pressed={active} disabled={starting}>
					<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 13.2a3.2 3.2 0 0 0 3.2-3.2V5a3.2 3.2 0 0 0-6.4 0v5a3.2 3.2 0 0 0 3.2 3.2Z"/><path d="M4.6 9.5a5.4 5.4 0 0 0 10.8 0M10 15v3M7.2 18h5.6"/></svg>
					<span>{starting ? "Connecting..." : active ? "End voice session" : "Talk to my profile"}</span>
				</button>
				<RoomAudioRenderer />
				<p className="voice-agent-footnote">MIC ACTIVE ONLY DURING A VOICE SESSION</p>
			</section>
		</SessionProvider>
	);
}
