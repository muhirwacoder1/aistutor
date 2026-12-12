/** Native-rate mono input to 20 ms, 16 kHz PCM packets. */
export class TalkFrames {
  constructor(rate, emit, module) {
    if (module && rate >= 8000 && rate <= 384000) {
      try {
        const wasm = new WebAssembly.Instance(module).exports;
        this.input = new Float32Array(wasm.memory.buffer, wasm.input(), 1024);
        this.output = new Int16Array(wasm.memory.buffer, wasm.pcm(), 2048);
        this.wasm = wasm;
      } catch {
        /* Keep the JS converter when instantiation is restricted. */
      }
    }
    this.rate = rate;
    this.emit = emit;
    this.phase = this.sum = this.count = this.used = 0;
    this.packet = new Int16Array(320);
  }
  push(channel) {
    if (this.wasm && channel.length <= this.input.length) {
      this.input.set(channel);
      const n = this.wasm.convert(channel.length, this.rate);
      for (let i = 0; i < n; i++) {
        this.packet[this.used++] = this.output[i];
        if (this.used === 320) {
          this.emit(this.packet);
          this.packet = new Int16Array(320);
          this.used = 0;
        }
      }
      return;
    }
    for (const sample of channel) {
      this.sum += sample;
      this.count++;
      this.phase += 16000;
      if (this.phase < this.rate) continue;
      const value = Math.max(-1, Math.min(1, this.sum / this.count));
      while (this.phase >= this.rate) {
        this.phase -= this.rate;
        this.packet[this.used++] = Math.round(
          value * (value < 0 ? 32768 : 32767),
        );
        if (this.used === this.packet.length) {
          this.emit(this.packet);
          this.packet = new Int16Array(320);
          this.used = 0;
        }
      }
      this.sum = this.count = 0;
    }
  }
}

if (typeof registerProcessor === "function") {
  class TalkCapture extends AudioWorkletProcessor {
    constructor(options) {
      super();
      this.frames = new TalkFrames(
        sampleRate,
        (packet) => this.port.postMessage(packet, [packet.buffer]),
        options.processorOptions?.module,
      );
    }
    process(inputs) {
      if (inputs[0]?.[0]) this.frames.push(inputs[0][0]);
      return true;
    }
  }
  registerProcessor("tr-talk-capture", TalkCapture);
}
