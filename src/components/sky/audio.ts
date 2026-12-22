const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];

export class SkyAudioEngine {
	private ctx: AudioContext | null = null;
	private bgm: HTMLAudioElement | null = null;
	private enabled = false;
	private fadeFrame: number | null = null;

	private ensureContext(): AudioContext | null {
		if (typeof window === "undefined") return null;
		if (!this.ctx) {
			const AudioCtx =
				window.AudioContext ||
				(window as unknown as { webkitAudioContext: typeof AudioContext })
					.webkitAudioContext;
			if (!AudioCtx) return null;
			this.ctx = new AudioCtx();
		}
		if (this.ctx.state === "suspended") {
			void this.ctx.resume();
		}
		return this.ctx;
	}

	public setEnabled(enabled: boolean, musicSrc?: string): void {
		this.enabled = enabled;
		if (enabled) {
			this.ensureContext();
			if (musicSrc) {
				if (!this.bgm) {
					this.bgm = new Audio(encodeURI(musicSrc));
					this.bgm.loop = true;
					this.bgm.volume = 0;
				}
				this.bgm.play().catch(() => {
					// Autoplay or missing file should fail quietly.
				});
				this.rampBgm(0.28, 900);
			}
		} else if (this.bgm) {
			this.rampBgm(0, 450, true);
		}
	}

	private rampBgm(
		target: number,
		durationMs: number,
		pauseAtEnd = false,
	): void {
		if (!this.bgm) return;
		if (this.fadeFrame !== null) {
			cancelAnimationFrame(this.fadeFrame);
			this.fadeFrame = null;
		}
		const audio = this.bgm;
		const startVol = audio.volume;
		const startTime = performance.now();

		const step = (now: number) => {
			const t = Math.min((now - startTime) / durationMs, 1);
			const eased = 1 - (1 - t) ** 3;
			audio.volume = Math.max(
				0,
				Math.min(1, startVol + (target - startVol) * eased),
			);
			if (t < 1) {
				this.fadeFrame = requestAnimationFrame(step);
			} else {
				this.fadeFrame = null;
				if (pauseAtEnd && target === 0) {
					audio.pause();
				}
			}
		};
		this.fadeFrame = requestAnimationFrame(step);
	}

	public playPortalChime(index: number): void {
		if (!this.enabled) return;
		const ctx = this.ensureContext();
		if (!ctx) return;

		const now = ctx.currentTime;
		const freq =
			PENTATONIC_HZ[
				((index % PENTATONIC_HZ.length) + PENTATONIC_HZ.length) %
					PENTATONIC_HZ.length
			];

		const osc = ctx.createOscillator();
		const overtone = ctx.createOscillator();
		const gain = ctx.createGain();

		osc.type = "sine";
		osc.frequency.setValueAtTime(freq, now);
		overtone.type = "triangle";
		overtone.frequency.setValueAtTime(freq * 2, now);

		const overtoneGain = ctx.createGain();
		overtoneGain.gain.setValueAtTime(0.18, now);

		gain.gain.setValueAtTime(0.0001, now);
		gain.gain.exponentialRampToValueAtTime(0.07, now + 0.03);
		gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

		osc.connect(gain);
		overtone.connect(overtoneGain);
		overtoneGain.connect(gain);
		gain.connect(ctx.destination);

		osc.start(now);
		overtone.start(now);
		osc.stop(now + 1.2);
		overtone.stop(now + 1.2);
	}

	public playPortalDiveChime(): void {
		if (!this.enabled) return;
		const ctx = this.ensureContext();
		if (!ctx) return;

		const now = ctx.currentTime;
		const notes = [523.25, 587.33, 659.25, 783.99, 1046.5];
		notes.forEach((freq, idx) => {
			const start = now + idx * 0.065;
			const osc = ctx.createOscillator();
			const harmonic = ctx.createOscillator();
			const harmGain = ctx.createGain();
			const gain = ctx.createGain();

			osc.type = "sine";
			osc.frequency.setValueAtTime(freq, start);
			harmonic.type = "triangle";
			harmonic.frequency.setValueAtTime(freq * 2, start);
			harmGain.gain.setValueAtTime(0.16, start);

			gain.gain.setValueAtTime(0.0001, start);
			gain.gain.exponentialRampToValueAtTime(0.055, start + 0.04);
			gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.5);

			osc.connect(gain);
			harmonic.connect(harmGain);
			harmGain.connect(gain);
			gain.connect(ctx.destination);

			osc.start(start);
			harmonic.start(start);
			osc.stop(start + 1.55);
			harmonic.stop(start + 1.55);
		});
	}

	public dispose(): void {
		this.enabled = false;
		if (this.fadeFrame !== null) {
			cancelAnimationFrame(this.fadeFrame);
			this.fadeFrame = null;
		}
		if (this.bgm) {
			this.bgm.pause();
			this.bgm.src = "";
			this.bgm = null;
		}
		if (this.ctx) {
			void this.ctx.close();
			this.ctx = null;
		}
	}
}
