// Mono 24 kHz PCM. Match overlapping waveforms instead of changing sample
// rate, so slowing a voice does not lower the speaker's pitch.
const HOP = 480,
  OVERLAP = 240,
  SEARCH = 144;

export class SpeechTempo {
  private data = new Float32Array(8192);
  private end = 0;
  private next = 0;
  private tail = -1;
  private low?: number;

  append(bytes: Uint8Array) {
    const count = Math.floor(
      (bytes.length + Number(this.low !== undefined)) / 2,
    );
    if (this.end + count > this.data.length) {
      const expanded = new Float32Array(
        Math.max(this.end + count, this.data.length * 2),
      );
      expanded.set(this.data);
      this.data = expanded;
    }
    let i = 0;
    while (i < bytes.length) {
      const low = this.low ?? bytes[i++];
      if (i === bytes.length) {
        this.low = low;
        break;
      }
      this.low = undefined;
      const value = low | (bytes[i++] << 8);
      this.data[this.end++] = (value >= 32768 ? value - 65536 : value) / 32768;
    }
  }

  private match(target: number) {
    // Prefer the predicted position in quiet passages or on equal scores.
    const x = this.data;
    let best = target,
      score = -Infinity;
    for (let p = target - SEARCH; p <= target + SEARCH; p++) {
      let dot = 0,
        energy = 0;
      for (let j = 0; j < OVERLAP; j += 3) {
        const a = x[this.tail + j],
          b = x[p + j];
        dot += a * b;
        energy += a * a + b * b;
      }
      const similarity =
        (2 * dot) / (energy + 1e-10) - (0.015 * Math.abs(target - p)) / SEARCH;
      if (similarity > score) {
        best = p;
        score = similarity;
      }
    }
    return best;
  }

  // Emit up to 100 ms at a time. Only keep a short look-ahead scheduled
  // so changing the speed also affects the current streamed answer.
  read(speed: number, final: boolean) {
    if (speed === 1 && this.tail < 0) {
      if (this.next >= this.end) return;
      const stop = Math.min(this.next + HOP * 5, this.end);
      const samples = this.data.subarray(this.next, stop);
      this.next = stop;
      if (this.next === this.end) this.next = this.end = 0;
      return samples;
    }
    const available = this.end - (this.tail < 0 ? this.next : this.tail);
    if (!available || (!final && this.next + SEARCH + HOP + OVERLAP > this.end))
      return;
    const output = new Float32Array(HOP * 5);
    let used = 0;
    while (
      used < output.length &&
      this.next + SEARCH + HOP + OVERLAP <= this.end
    ) {
      const pos =
        this.tail < 0
          ? this.next
          : this.next === this.tail
            ? this.next
            : this.match(this.next);
      output.set(this.data.subarray(pos, pos + HOP), used);
      if (this.tail >= 0 && pos !== this.tail) {
        for (let i = 0; i < OVERLAP; i++) {
          const blend = i / OVERLAP;
          output[used + i] =
            this.data[this.tail + i] * (1 - blend) + this.data[pos + i] * blend;
        }
      }
      this.tail = pos + HOP;
      this.next += Math.round(HOP * speed);
      used += HOP;
    }
    if (!used && final) {
      const rest = this.data.slice(
        this.tail < 0 ? this.next : this.tail,
        this.end,
      );
      this.clear();
      return rest;
    }
    const discard = Math.min(this.tail, this.next - SEARCH);
    if (discard > 24000) {
      this.data.copyWithin(0, discard, this.end);
      this.tail -= discard;
      this.next -= discard;
      this.end -= discard;
    }
    return output.subarray(0, used);
  }
  clear() {
    this.end = this.next = 0;
    this.tail = -1;
    this.low = undefined;
  }
}
