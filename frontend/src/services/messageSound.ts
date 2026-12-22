// One audio context per tab. Browsers require a user gesture before audio can play.
let context: AudioContext | undefined;
let lastTone = 0;

function preferenceKey(userId: string) {
  return `messenger.message-sound:${userId}`;
}

export function messageSoundEnabled(userId: string) {
  try {
    return window.localStorage.getItem(preferenceKey(userId)) === "on";
  } catch {
    return false;
  }
}

async function unlock() {
  try {
    if (typeof window.AudioContext !== "function") return false;
    context ??= new window.AudioContext();
    if (context.state === "suspended") await context.resume();
    return context.state === "running";
  } catch {
    return false;
  }
}

export async function setMessageSoundEnabled(userId: string, enabled: boolean) {
  try {
    window.localStorage.setItem(preferenceKey(userId), enabled ? "on" : "off");
  } catch {
    return false;
  }
  if (!enabled) return true;
  if (await unlock()) {
    playMessageSound(userId);
    return true;
  }
  return false;
}

export function enableMessageSoundOnInteraction(userId: string) {
  function interacted() {
    if (messageSoundEnabled(userId)) void unlock();
  }
  window.addEventListener("pointerdown", interacted);
  window.addEventListener("keydown", interacted);
  return () => {
    window.removeEventListener("pointerdown", interacted);
    window.removeEventListener("keydown", interacted);
  };
}

export function playMessageSound(userId: string) {
  if (
    !messageSoundEnabled(userId) ||
    context?.state !== "running" ||
    document.visibilityState !== "visible" ||
    Date.now() - lastTone < 350
  )
    return;
  lastTone = Date.now();
  try {
    const start = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(880, start);
    oscillator.frequency.setValueAtTime(1174.66, start + 0.08);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.09, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.23);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
  } catch {
    // Sound must never interrupt notification or message delivery.
  }
}
