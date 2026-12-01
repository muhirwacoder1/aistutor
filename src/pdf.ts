export async function readLessonPdf(file: File, firstPage: number) {
  if (file.size > 5 * 1024 * 1024) throw new Error("Choose a PDF smaller than 5 MB.");
  const { getDocumentProxy } = await import("unpdf");
  const doc = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
  try {
    if (doc.numPages > 80) throw new Error("Choose a PDF with 80 pages or fewer.");
    const pages: { page: number; text: string }[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const text = content.items.map(item => "str" in item ? item.str : "").join(" ").trim();
      if (text.length > 8000) throw new Error("A page exceeds 8,000 characters. Import a shorter selection.");
      if (text.length >= 20) pages.push({ page: firstPage + i - 1, text });
      page.cleanup();
    }
    if (!pages.length) throw new Error("This PDF has no selectable lesson text. Paste the text instead.");
    return pages;
  } finally {
    await doc.loadingTask.destroy();
  }
}
