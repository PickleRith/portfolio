import { useEffect, useRef, useState, type MouseEvent } from "react";

type TubeController = {
	tubes?: {
		setColors?: (colors: string[]) => void;
		setLightsColors?: (colors: string[]) => void;
	};
	destroy?: () => void;
	dispose?: () => void;
};

type TubesCursorFactory = (
	canvas: HTMLCanvasElement,
	options: {
		tubes: {
			colors: string[];
			lights: { intensity: number; colors: string[] };
		};
	},
) => TubeController;

interface TubesBackgroundProps {
	className?: string;
	enableClickInteraction?: boolean;
}

const randomColors = (count: number) =>
	Array.from({ length: count }, () =>
		`#${Math.floor(Math.random() * 0xffffff)
			.toString(16)
			.padStart(6, "0")}`,
	);

/**
 * Interactive cursor tubes from Kevin Levron, loaded from threejs-components.
 * Attribution: https://www.framer.com/@kevin-levron/
 */
export default function TubesBackground({
	className = "",
	enableClickInteraction = true,
}: TubesBackgroundProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const appRef = useRef<TubeController | null>(null);
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		let mounted = true;
		const canvas = canvasRef.current;
		if (!canvas) return;
		// The renderer stays fixed behind the full portfolio. Forward pointer motion
		// so the effect continues to respond even though the canvas lets clicks through.
		const forwardPointer = (event: PointerEvent) => {
			canvas.dispatchEvent(
				new MouseEvent("mousemove", {
					clientX: event.clientX,
					clientY: event.clientY,
					bubbles: true,
				}),
			);
		};
		window.addEventListener("pointermove", forwardPointer, { passive: true });

		const init = async () => {
			try {
				const moduleUrl =
					"https://cdn.jsdelivr.net/npm/threejs-components@0.0.19/build/cursors/tubes1.min.js";
				// The browser loads this standalone build at runtime; Vite must leave the URL external.
				const module = await import(/* @vite-ignore */ moduleUrl);
				if (!mounted) return;
				const createTubes = module.default as TubesCursorFactory;
				const app = createTubes(canvas, {
					tubes: {
						colors: ["#c5a4ff", "#f1eaff", "#725bff"],
						lights: {
							intensity: 150,
							colors: ["#cba8ff", "#8d70ff", "#f4eaff", "#8b5cf6"],
						},
					},
				});
				if (!mounted) {
					app.destroy?.();
					app.dispose?.();
					return;
				}
				appRef.current = app;
			} catch (error) {
				console.error("Could not load the interactive tube background.", error);
				if (mounted) setFailed(true);
			}
		};

		void init();
		return () => {
			mounted = false;
			window.removeEventListener("pointermove", forwardPointer);
			const app = appRef.current;
			app?.destroy?.();
			app?.dispose?.();
			appRef.current = null;
		};
	}, []);

	const randomizeColors = (event: MouseEvent<HTMLDivElement>) => {
		if (!enableClickInteraction || event.target !== canvasRef.current) return;
		appRef.current?.tubes?.setColors?.(randomColors(3));
		appRef.current?.tubes?.setLightsColors?.(randomColors(4));
	};

	return (
		<div className={`tubes-background ${className}`} onClick={randomizeColors}>
			{failed && <div className="tubes-background-fallback" aria-hidden="true" />}
			<canvas ref={canvasRef} aria-hidden="true" />
		</div>
	);
}
