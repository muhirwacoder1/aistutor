import {expect,it} from "vitest";
import {validateFile,readAttachment,fileHint} from "../src/student/attachments";
it("finds the requested topic later in an uploaded document and cites its filename",async()=>{
  const text="Equal parts form a whole. ".repeat(300)+"\nOsmosis moves water across a selectively permeable membrane.";
  const file=new File([text],"lesson.txt");const passage=await readAttachment(file,"What is osmosis?");
  const hint=fileHint(passage,"What is osmosis?","en");expect(hint.source).toBe("lesson.txt · p. 1");expect(hint.text).toContain("Osmosis moves water");
});
it("explains empty or unsupported selections",()=>{
  expect(()=>validateFile(new File([],"notes.txt"))).toThrow("nonempty");
  expect(()=>validateFile(new File(["sample"],"notes.exe"))).toThrow("Choose a PDF");
});
