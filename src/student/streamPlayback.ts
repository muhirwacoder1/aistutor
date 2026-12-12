// Voice providers stream mono, little-endian PCM. Schedule each packet on the
// same audio clock so the first packet can play while later ones are arriving.
export class StreamPlayback {
  private nextStart = 0;
  private sources = new Set<AudioBufferSourceNode>();
  private lowByte: number | undefined;

  constructor(
    private context: AudioContext,
    private output: AudioNode,
    private onPlaying: (playing: boolean) => void,
  ) {}

  append(packet: Uint8Array, rate: number) {
    const prefix = this.lowByte === undefined ? 0 : 1;
    const count = Math.floor((prefix + packet.length) / 2);
    if (!count) {
      if (packet.length) this.lowByte = packet[0];
      return;
    }
    const buffer = this.context.createBuffer(1, count, rate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < count; i++) {
      const offset = i * 2 - prefix;
      const low = offset < 0 ? this.lowByte! : packet[offset];
      const value = low | (packet[offset + 1] << 8);
      samples[i] = (value >= 32768 ? value - 65536 : value) / 32768;
    }
    this.lowByte = (packet.length + prefix) % 2 ? packet[packet.length - 1] : undefined;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.output);
    const first = this.sources.size === 0;
    this.sources.add(source);
    source.onended = () => {
      source.disconnect();
      this.sources.delete(source);
      if (!this.sources.size) this.onPlaying(false);
    };
    const now = this.context.currentTime;
    const start = this.nextStart > now ? this.nextStart : now + 0.012;
    this.nextStart = start + buffer.duration;
    source.start(start);
    if (first) this.onPlaying(true);
  }

  clear() {
    for (const source of this.sources) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    this.sources.clear();
    this.nextStart = 0;
    this.lowByte = undefined;
    this.onPlaying(false);
  }
}
