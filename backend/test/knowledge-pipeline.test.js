const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { createCanvas } = require('@napi-rs/canvas');
const { LocalIndex } = require('vectra');

const testRoot = path.join(os.tmpdir(), `erp-knowledge-test-${process.pid}`);
process.env.AI_KNOWLEDGE_VECTOR_DIR = path.join(testRoot, 'vectors');
const { extractPdf, splitIntoChunks, buildChunks } = require('../src/services/knowledgeBase/ingestion');
const { embedTexts } = require('../src/services/knowledgeBase/embeddings');
const vectorIndex = require('../src/services/knowledgeBase/vectorIndex');

function makePdf(objects) {
  const parts = [Buffer.from('%PDF-1.4\n')];
  const offsets = [0];
  let position = parts[0].length;
  objects.forEach((body, index) => {
    offsets.push(position);
    const part = Buffer.concat([
      Buffer.from(`${index + 1} 0 obj\n`),
      Buffer.isBuffer(body) ? body : Buffer.from(body),
      Buffer.from('\nendobj\n'),
    ]);
    parts.push(part);
    position += part.length;
  });
  const xrefOffset = position;
  const xref = [`xref\n0 ${objects.length + 1}\n`, '0000000000 65535 f \n'];
  offsets.slice(1).forEach((offset) => xref.push(`${String(offset).padStart(10, '0')} 00000 n \n`));
  xref.push(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);
  parts.push(Buffer.from(xref.join('')));
  return Buffer.concat(parts);
}

function textPdf(text) {
  const escaped = text.replace(/[\\()]/g, '\\$&');
  const content = `BT /F1 12 Tf 50 730 Td (${escaped}) Tj ET`;
  return makePdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
  ]);
}

function scannedPdf(text) {
  const canvas = createCanvas(1200, 300);
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, 1200, 300);
  context.fillStyle = '#000000';
  context.font = 'bold 48px Arial';
  context.fillText(text, 35, 165);
  const image = canvas.toBuffer('image/jpeg');
  const content = 'q 500 0 0 125 50 600 cm /Im0 Do Q';
  const imageObject = Buffer.concat([
    Buffer.from(`<< /Type /XObject /Subtype /Image /Width 1200 /Height 300 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n`),
    image,
    Buffer.from('\nendstream'),
  ]);
  return makePdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Im0 6 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
    imageObject,
  ]);
}

test('extracts page-numbered text from a searchable PDF', async () => {
  const { pages, pageCount } = await extractPdf(textPdf('Annual leave policy: full-time employees receive twenty annual leave days each calendar year.'));
  assert.equal(pageCount, 1);
  assert.equal(pages[0].page, 1);
  assert.match(pages[0].text, /twenty annual leave days/i);
});

test('OCR extracts text from a scanned PDF page', async () => {
  const { pages, pageCount } = await extractPdf(scannedPdf('SCANNED POLICY ALLOWS TWENTY DAYS LEAVE'));
  assert.equal(pageCount, 1);
  assert.equal(pages[0].page, 1);
  assert.match(pages[0].text, /TWENTY DAYS LEAVE/i);
});

test('embeds, persists, retrieves, and deletes document chunks', async (t) => {
  await fs.mkdir(testRoot, { recursive: true });
  t.after(async () => fs.rm(testRoot, { recursive: true, force: true }));
  const sourceText = 'The company annual leave policy gives employees twenty days of paid leave per year. Requests are submitted to the employee manager.';
  const chunks = buildChunks([{ page: 4, text: sourceText }], 'Leave Policy.pdf');
  const vector = await embedTexts([chunks[0].text]);
  assert.equal(vector[0].length, 384);

  await vectorIndex.indexDocument('test-policy', chunks);
  const results = await vectorIndex.search('How many paid annual leave days do employees receive?', 3, ['test-policy']);
  assert.ok(results.length > 0);
  assert.equal(results[0].item.metadata.page, 4);
  assert.equal(results[0].item.metadata.filename, 'Leave Policy.pdf');

  const reopened = new LocalIndex(path.join(testRoot, 'vectors'));
  const [queryVector] = await embedTexts(['annual leave days employees receive']);
  const persisted = await reopened.queryItems(queryVector, '', 3, { documentId: { $in: ['test-policy'] } });
  assert.ok(persisted.length > 0);

  await vectorIndex.removeDocument('test-policy');
  assert.deepEqual(await vectorIndex.search('annual leave', 3, ['test-policy']), []);
});

test('chunks long page text with overlap and without empty chunks', () => {
  const chunks = splitIntoChunks('policy words '.repeat(400));
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((chunk) => chunk.length > 0));
  assert.ok(chunks[0].slice(-50).split(' ').some((word) => chunks[1].startsWith(word)));
});
