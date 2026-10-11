let audio: AudioContext | null = null;
export function enableRushFeedback() {
  try {
    const Audio = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) return false;
    audio ??= new Audio();
    void audio.resume().catch(() => {});
    return true;
  } catch { return false; }
}
export function playRushFeedback(kind: "pickup" | "delivery" | "hit" | "level") {
  if (!audio || audio.state !== "running") return;
  try {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = kind === "hit" ? "triangle" : "sine";
    const pitch = kind === "hit" ? 150 : kind === "delivery" ? 660 : kind === "level" ? 440 : 880;
    const now = audio.currentTime;
    oscillator.frequency.setValueAtTime(pitch, now);
    oscillator.frequency.exponentialRampToValueAtTime(kind === "hit" ? 65 : pitch * 1.4, now + 0.09);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    oscillator.connect(gain); gain.connect(audio.destination);
    oscillator.start(now); oscillator.stop(now + 0.13);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  } catch { /* Sound is optional; the round continues if the audio device changes. */ }
}
