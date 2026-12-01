import {expect,it} from "vitest";
import {pcmWav} from "../src/student/recordVoice";

it("encodes mono audio with correct WAV lengths, sample rate and clipped PCM samples",()=>{
  const bytes=pcmWav(new Float32Array([-2,-.5,0,.5,2]),16000),v=new DataView(bytes.buffer);
  expect(new TextDecoder().decode(bytes.subarray(0,4))).toBe("RIFF");
  expect(new TextDecoder().decode(bytes.subarray(8,12))).toBe("WAVE");
  expect(v.getUint32(4,true)).toBe(bytes.length-8);
  expect(v.getUint16(22,true)).toBe(1);
  expect(v.getUint32(24,true)).toBe(16000);
  expect(v.getUint32(40,true)).toBe(10);
  expect(Array.from({length:5},(_,i)=>v.getInt16(44+i*2,true))).toEqual([-32768,-16384,0,16384,32767]);
});
