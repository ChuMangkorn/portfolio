// Four short recordings (see sounds/CREDITS.txt). Silent until the visitor asks for sound; the files load then.
const names = { fold: 1.5, rustle: 1.1, chime: 0.5, dragon: 0.9 };
let context, ready;
export const sound = {
  on: false,
  async turn(on) {
    sound.on = on;
    if (!on) return context?.suspend();
    context ??= new AudioContext();
    context.resume();
    ready ??= Promise.all(Object.keys(names).map(async (name) => [name, await context.decodeAudioData(await (await fetch(`sounds/${name}.mp3`)).arrayBuffer())])).then(Object.fromEntries);
    try { await ready; } catch { ready = null; sound.on = false; }
  },
  async play(name, later = 0) {
    if (!sound.on) return;
    const source = context.createBufferSource(), level = context.createGain();
    source.buffer = (await ready)[name];
    level.gain.value = names[name];
    source.connect(level).connect(context.destination);
    source.start(context.currentTime + later);
    sound.last = name;
  },
};
