/** Native-rate mono input to 20 ms, 16 kHz PCM packets. */
export class TalkFrames {
  constructor(rate, emit) {
    this.rate = rate;
    this.emit = emit;
    this.phase = this.sum = this.count = this.used = 0;
    this.packet = new Int16Array(320);
  }
  push(channel) {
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
    constructor() {
      super();
      this.frames = new TalkFrames(sampleRate, (packet) =>
        this.port.postMessage(packet, [packet.buffer]),
      );
    }
    process(inputs) {
      if (inputs[0]?.[0]) this.frames.push(inputs[0][0]);
      return true;
    }
  }
  registerProcessor("tr-talk-capture", TalkCapture);
}
