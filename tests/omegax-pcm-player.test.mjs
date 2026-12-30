import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

// Behavioural test of progressive playback with a fake Web Audio clock:
// chunks are scheduled back to back, in order, once each; playback starts
// before the line is complete; an interruption stops everything queued.

async function load() {
  const source = (await readFile(new URL("../components/aprender/omegax-pcm-player.ts", import.meta.url), "utf8").then((text) => text.replace(/\r\n?/g, "\n"))).replace(/^"use client";/, "").replace(/^import \{ tapVoice \} from [^\n]*\n/m, "const tapVoice = () => () => undefined;\n");
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(output).toString("base64") + "#" + Math.random());
}

function installFakeAudio() {
  const log = { started: [], stopped: 0 };
  class FakeParam { value = 1; setValueAtTime() {} linearRampToValueAtTime() {} cancelScheduledValues() {} }
  class FakeContext {
    currentTime = 0; state = "running"; destination = {};
    createGain() { return { gain: new FakeParam(), connect() {}, disconnect() {} }; }
    createAnalyser() { return { fftSize: 1024, connect() {}, disconnect() {}, getFloatTimeDomainData() {} }; }
    createBuffer(_channels, length, rate) { return { duration: length / rate, copyToChannel() {} }; }
    createBufferSource() {
      return { buffer: null, connect() {}, start(at) { log.started.push({ at, duration: this.buffer.duration }); }, stop() { log.stopped += 1; } };
    }
    resume() { return Promise.resolve(); }
  }
  globalThis.window = { AudioContext: FakeContext, setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout, setInterval: () => 0, clearInterval: () => undefined };
  return log;
}

function fakeStream(sampleRate = 24_000) {
  const listeners = new Set();
  return {
    chunks: [], sampleRate, done: false,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    push(seconds) { this.chunks.push(new Uint8Array(Math.round(seconds * sampleRate) * 2)); for (const l of listeners) l(); },
    end() { this.done = true; for (const l of listeners) l(); },
  };
}

test("PCM stream: plays before the line is complete, in order, no gaps or repeats", async () => {
  const log = installFakeAudio();
  const { playPcmStream } = await load();
  const stream = fakeStream();
  let started = false;
  playPcmStream(stream, { estimateSeconds: 3, onStart: () => { started = true; }, onProgress: () => {}, onEnd: () => {} });
  stream.push(0.1);
  assert.equal(log.started.length, 0, "waits for a small prebuffer, not for the whole line");
  stream.push(0.2);
  assert.equal(log.started.length, 2, "starts as soon as ~250 ms are buffered, line still arriving");
  stream.push(0.4);
  stream.push(0.3);
  assert.equal(log.started.length, 4, "each chunk scheduled exactly once");
  for (let i = 1; i < log.started.length; i += 1) {
    const previous = log.started[i - 1];
    assert.ok(Math.abs(log.started[i].at - (previous.at + previous.duration)) < 1e-9, "back to back on one timeline, in order");
  }
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.equal(started, true, "onStart fires when the first sample is due, not later");
});

test("PCM stream: an interruption stops queued audio and ends the line once", async () => {
  const log = installFakeAudio();
  const { playPcmStream } = await load();
  const stream = fakeStream();
  let ends = 0;
  const handle = playPcmStream(stream, { estimateSeconds: 2, onStart: () => {}, onProgress: () => {}, onEnd: () => { ends += 1; } });
  stream.push(0.3);
  stream.push(0.3);
  handle.stop();
  handle.stop();
  stream.push(0.3);
  assert.equal(log.stopped, 2, "both scheduled chunks are stopped");
  assert.equal(log.started.length, 2, "nothing is scheduled after the interruption");
  assert.equal(ends, 1);
});

test("PCM stream: a line that ends with no audio reports it, so the class can degrade explicitly", async () => {
  installFakeAudio();
  const { playPcmStream } = await load();
  const stream = fakeStream();
  let heard = null;
  playPcmStream(stream, { estimateSeconds: 2, onStart: () => {}, onProgress: () => {}, onEnd: (value) => { heard = value; } });
  stream.end();
  assert.equal(heard, false);
});

test("PCM stream: a cut cancels audio already scheduled past the cut point", async () => {
  const log = installFakeAudio();
  const { playPcmStream } = await load();
  const stream = fakeStream();
  playPcmStream(stream, { estimateSeconds: 3, onStart: () => {}, onProgress: () => {}, onEnd: () => {} });
  stream.push(0.5);            // the sentence
  stream.push(0.5);            // the repeat starts, already scheduled but not heard
  assert.equal(log.started.length, 2);
  // Cut at the end of the first chunk: the second source must be stopped.
  stream.limitBytes = Math.round(0.5 * stream.sampleRate) * 2;
  stream.push(0.5);
  assert.equal(log.stopped, 1, "only the audio past the cut is cancelled");
  assert.equal(log.started.length, 2, "nothing new is scheduled past the cut");
});
