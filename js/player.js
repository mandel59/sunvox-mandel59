import { createSunVoxPlayer } from "./sunvox-player.js";

const stableAudioKey = "sunvox.stableInstrumentAudio";
function readStableAudio() {
  try { return localStorage.getItem(stableAudioKey) === "true"; }
  catch { return false; }
}

const player = createSunVoxPlayer({
  stableInstrumentAudio: readStableAudio(),
  resourceBaseUrl: new URL("/", window.location.href),
  runtimeBaseUrl: new URL("/sunvox_lib/sunvox_lib/js/lib/", window.location.href),
  onStateChange: (detail) => window.dispatchEvent(new CustomEvent("sunvox-player-state", { detail })),
  onReady: () => window.dispatchEvent(new Event("sunvox-player-api-ready")),
  onStatus: updateStatus,
  onLog: (level, message) => console[level](`[SunVox worker] ${message}`),
});

function updateStatus(message) {
  const statusElement = document.getElementById("status");
  if (statusElement) statusElement.textContent = message;
  if (message) console.log(message);
}

window.playLoadedProject = player.playLoadedProject;
window.stopPlayback = player.stopPlayback;
window.setMasterVolume = player.setMasterVolume;
window.getMasterVolume = player.getMasterVolume;
window.getAudioTransportState = player.getAudioTransportState;
window.setStableInstrumentAudio = async (enabled) => {
  await player.setStableInstrumentAudio(enabled);
  try { localStorage.setItem(stableAudioKey, String(enabled)); }
  catch { /* Keep the setting for this session when storage is unavailable. */ }
};
window.preloadProject = player.preloadProject;
window.preloadSynth = player.preloadSynth;
window.resumeInstrumentAudio = player.resumeAudio;
window.playSynthNote = player.playSynthNote;
window.stopSynthNote = player.stopSynthNote;
window.stopInstrumentNotes = player.stopInstrumentNotes;
window.setSynthController = player.setSynthController;
window.configureSynthControllers = player.configureSynthControllers;
window.positionSeconds = player.positionSeconds;
window.seekProject = player.seekProject;
window.pauseProject = player.pauseProject;
window.resumeProject = player.resumeProject;
window.getPlayerState = player.getPlayerState;

// Preserve the site's volume hook used by its UI and playback checks.
window.loadAndPlay = async (url, seconds) => {
  const result = await player.loadAndPlay(url, seconds);
  try { await window.setMasterVolume(player.getMasterVolume()); } catch { /* non-fatal */ }
  return result;
};
// Back/forward cache restores this document, including the original player.
window.addEventListener("pagehide", (event) => {
  if (!event.persisted) {
    player.dispose();
    return;
  }
  // Keep the position, but wait for the user to resume after going back.
  void player.pauseProject().catch((error) => console.warn("Could not pause SunVox", error));
});
updateStatus("Ready");
