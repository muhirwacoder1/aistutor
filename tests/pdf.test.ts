import { expect, it } from "vitest";
import { readLessonPdf } from "../src/pdf";
function pdfFixture() {
  const text = "BT /F1 14 Tf 10 40 Td (Plants use light to produce sugars.) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 100] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 100] /Resources << /Font << /F1 6 0 R >> >> /Contents 5 0 R >>",
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let file = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = file.length;
    file += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  file += offsets.map(offset => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(file).toString("base64");
}


it("extracts selectable PDF text with the original physical page offset", async () => {
  const data = Uint8Array.from(Buffer.from(pdfFixture(), "base64"));
  const file = new File([data], "plants.pdf", { type: "application/pdf" });
  expect(await readLessonPdf(file, 9)).toEqual([{ page: 10, text: "Plants use light to produce sugars." }]);
});
