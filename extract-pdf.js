(async () => {
  try {
    const { default: pdfParse } = await import("pdf-parse/lib/pdf-parse.js");
    const { readFileSync } = await import("node:fs");
    const dataBuffer = readFileSync("C:\\Users\\Gary\\Downloads\\BSIT 1A.pdf");
    const data = await pdfParse(dataBuffer);
    console.log(data.text);
  } catch (err) {
    console.error(err);
  }
})();
