import {
  configure,
  g2pAsync,
  extractFullContextAsync,
  runFrontendAsync,
  synthesizeAsync,
} from "openjtalkjs";

const statusEl = document.getElementById("status");
const textEl = document.getElementById("text");
const g2pEl = document.getElementById("g2p");
const frontendTbody = document.querySelector("#frontend tbody");
const labelsEl = document.getElementById("labels");
const audioEl = document.getElementById("audio");

function setStatus(msg) {
  statusEl.textContent = msg;
}

function pcmFloat32ToWavBuffer(pcm, sampleRate) {
  const channels = 1;
  const bitsPerSample = 16;
  const blockAlign = channels * bitsPerSample / 8;
  const byteRate = sampleRate * blockAlign;
  const dataSize = pcm.length * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset, str) => {
    for (let i = 0; i < str.length; i += 1) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(36, "data");
  view.setUint32(40, dataSize, true);

  let o = 44;
  for (let i = 0; i < pcm.length; i += 1) {
    const s = Math.max(-32768, Math.min(32767, Math.round(pcm[i])));
    view.setInt16(o, s, true);
    o += 2;
  }
  return buffer;
}

async function init() {
  setStatus("Initializing runtime...");
  await configure({
    dicUrl: "/assets/dic",
    voiceUrl: "/assets/voice.htsvoice",
  });
  setStatus("Initialized");
}

async function run() {
  const text = textEl.value.trim();
  if (!text) return;
  setStatus("Running...");
  const [g2pText, nodes, labels, synth] = await Promise.all([
    g2pAsync(text, { kana: false }),
    runFrontendAsync(text),
    extractFullContextAsync(text),
    synthesizeAsync(text),
  ]);
  g2pEl.textContent = g2pText;

  frontendTbody.innerHTML = nodes
    .map(
      (n) =>
        `<tr><td>${n.string}</td><td>${n.read}</td><td>${n.pron}</td>` +
        `<td>${n.pos}</td><td>${n.acc}</td><td>${n.mora_size}</td><td>${n.chain_flag}</td></tr>`,
    )
    .join("");

  labelsEl.textContent = labels.slice(0, 8).join("\n");

  const wav = pcmFloat32ToWavBuffer(synth.pcm, synth.sampleRate);
  const url = URL.createObjectURL(new Blob([wav], { type: "audio/wav" }));
  audioEl.src = url;
  setStatus(`Done (${synth.pcm.length} samples @ ${synth.sampleRate}Hz)`);
}

document.getElementById("init").addEventListener("click", () => {
  init().catch((error) => setStatus(`Init failed: ${error.message}`));
});
document.getElementById("run").addEventListener("click", () => {
  run().catch((error) => setStatus(`Synthesis failed: ${error.message}`));
});
