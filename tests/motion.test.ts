import {describe,expect,it} from "vitest";
import {answerMotion,silence,speechBands} from "../src/student/motion";
describe("mascot feedback",()=>{
  it("uses a single jump for ordinary answers",()=>{
    for(const text of ["A fraction is part of a whole.","Is the answer yes or no?","Nobody knows.","No worries. Let’s try again."])expect(answerMotion(text)).toBe("jump");
  });
  it("recognises explicit English and Kinyarwanda replies",()=>{
    expect(answerMotion("Yes, that’s correct.")).toBe("nod");
    expect(answerMotion("Yego.")).toBe("nod");expect(answerMotion(" No.")).toBe("shake");expect(answerMotion("Oya!")).toBe("shake");
  });
  it("keeps the meter quiet for silence and makes it follow the input spectrum",()=>{
    const samples=new Uint8Array(1024).fill(128),freq=new Uint8Array(512);
    expect(speechBands(samples,freq,48000,silence)).toEqual(silence);
    for(let i=0;i<samples.length;i++)samples[i]=128+(i%2?26:-26);
    freq.fill(255,28,52);
    const level=speechBands(samples,freq,48000,silence);
    expect(level[3]).toBeGreaterThan(level[0]);
    samples.fill(128);let quiet=level;
    for(let i=0;i<18;i++)quiet=speechBands(samples,freq,48000,quiet);
    expect(quiet).toEqual(silence);
  });
});
