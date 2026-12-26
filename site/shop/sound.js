// Real recordings, silent until the visitor asks. Who recorded them is in SOUNDS.md.
const LOOPS = { rain: [0.6, 0], soup: [0.32, -0.45], buzz: [0.26, 0.15] }; // how loud, how far left or right
const ONCE = { slip: 0.5, bowl: 0.8, thunder: 0.9 };

let context, mixer, recordings, loading;
export let soundIsOn = false;

// Joins the end of a loop to its beginning with a crossfade, so the seam is not heard.
function loop(recording, seconds = 0.6) {
  const rate = recording.sampleRate;
  const fade = Math.floor(seconds * rate);
  const edge = Math.floor(0.06 * rate);
  const length = recording.length - 2 * edge - fade;
  const joined = context.createBuffer(recording.numberOfChannels, length, rate);
  for (let channel = 0; channel < recording.numberOfChannels; channel++) {
    const from = recording.getChannelData(channel);
    const to = joined.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      const part = i / fade;
      to[i] = part < 1 ? from[edge + i] * Math.sqrt(part) + from[edge + length + i] * Math.sqrt(1 - part) : from[edge + i];
    }
  }
  return joined;
}

function play(recording, volume, { pan = 0, repeat = false, rate = 1 } = {}) {
  const source = context.createBufferSource();
  source.buffer = recording;
  source.loop = repeat;
  source.playbackRate.value = rate;
  const level = context.createGain();
  level.gain.value = volume;
  const side = context.createStereoPanner();
  side.pan.value = pan;
  source.connect(level).connect(side).connect(mixer);
  source.start();
}

async function load() {
  context = new AudioContext();
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.ratio.value = 6;
  mixer = context.createGain();
  mixer.gain.value = 0;
  mixer.connect(limiter).connect(context.destination);
  const names = [...Object.keys(LOOPS), ...Object.keys(ONCE)];
  const read = async (name) => [name, await context.decodeAudioData(await (await fetch(`sound/${name}.m4a`)).arrayBuffer())];
  recordings = Object.fromEntries(await Promise.all(names.map(read)));
  for (const [name, [volume, pan]] of Object.entries(LOOPS)) play(loop(recordings[name]), volume, { pan, repeat: true });
}

export async function setSound(on) {
  soundIsOn = on;
  if (on) {
    loading ??= load();
    try {
      await loading;
    } catch (error) {
      loading = null;
      soundIsOn = false;
      throw error;
    }
    if (!document.hidden) await context.resume();
  }
  mixer?.gain.setTargetAtTime(soundIsOn ? 0.9 : 0, context.currentTime, soundIsOn ? 0.4 : 0.09);
}

export function hear(name, rate = 1) {
  if (soundIsOn && recordings && context.state === "running") play(recordings[name], ONCE[name], { rate });
}

document.addEventListener("visibilitychange", () => {
  if (soundIsOn && context) document.hidden ? context.suspend() : context.resume();
});
