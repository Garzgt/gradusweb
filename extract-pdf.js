const pdfParse = require('pdf-parse/lib/pdf-parse.js');
const fs = require('fs');

(async () => {
  try {
    const dataBuffer = fs.readFileSync('C:\\Users\\Gary\\Downloads\\BSIT 1A.pdf');
    const data = await pdfParse(dataBuffer);
    console.log(data.text);
  } catch (err) {
    console.error(err);
  }
})();
