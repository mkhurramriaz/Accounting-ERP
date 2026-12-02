const fs = require('fs/promises');
const path = require('path');
const { createCanvas } = require('@napi-rs/canvas');
const { createWorker } = require('tesseract.js');
const { indexDocument } = require('./vectorIndex');
const { getEmbeddingConfig } = require('./embeddings');

const defaultStorageDir = path.join(__dirname, '../../../private/knowledge-documents');
const storageDir = path.resolve(process.env.AI_KNOWLEDGE_DOCUMENT_DIR || defaultStorageDir);
const jobs = new Map();
let recoveryStarted = false;

function getDocumentModel() {
  return require('mongoose').model('KnowledgeDocument');
}

function cleanText(text) {
  return text
    .replace(/\u0000/g, ' ')
    .replace(/[\t\f\v ]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim();
}

function splitIntoChunks(text, maxLength = 1100, overlap = 160) {
  const chunks = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + maxLength, text.length);
    if (end < text.length) {
      const boundary = text.lastIndexOf(' ', end);
      if (boundary > start + maxLength * 0.65) end = boundary;
    }
    const chunk = text.slice(start, end).trim();
    if (chunk) chunks.push(chunk);
    if (end >= text.length) break;
    const overlapStart = Math.max(end - overlap, start + 1);
    const wordBoundary = text.indexOf(' ', overlapStart);
    start = wordBoundary === -1 ? overlapStart : wordBoundary + 1;
  }
  return chunks;
}

async function createOcrWorker() {
  const language = process.env.AI_KNOWLEDGE_OCR_LANGUAGE || 'eng';
  const cachePath = path.resolve(
    process.env.AI_KNOWLEDGE_OCR_CACHE_DIR || path.join(__dirname, '../../../data/tesseract-cache')
  );
  await fs.mkdir(cachePath, { recursive: true });
  return createWorker(language, 1, { cachePath });
}

async function runOcr(page, worker) {
  const viewport = page.getViewport({ scale: 2 });
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
  const { data } = await worker.recognize(canvas.toBuffer('image/png'));
  return cleanText(data.text || '');
}

async function extractPdf(fileBuffer, onOcrStatus = async () => {}) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(fileBuffer) }).promise;
  let worker;
  try {
    const pages = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      let text = cleanText(content.items.map((item) => item.str || '').join(' '));
      if (text.replace(/\s/g, '').length < 45) {
        await onOcrStatus(pageNumber);
        try {
          if (!worker) worker = await createOcrWorker();
          text = await runOcr(page, worker);
        } catch (error) {
          throw new Error(`OCR failed on page ${pageNumber}: ${error.message}`);
        }
      }
      if (text) pages.push({ page: pageNumber, text });
      await page.cleanup();
    }
    if (!pages.length) {
      throw new Error('No readable text was found. OCR ran on sparse pages but returned no text.');
    }
    return { pages, pageCount: pdf.numPages };
  } finally {
    if (worker) await worker.terminate().catch(() => {});
    if (typeof pdf.destroy === 'function') await pdf.destroy().catch(() => {});
  }
}

function buildChunks(pages, filename) {
  const chunks = [];
  for (const page of pages) {
    const pageChunks = splitIntoChunks(page.text);
    pageChunks.forEach((text) => {
      chunks.push({ filename, page: page.page, chunkIndex: chunks.length, text });
    });
  }
  return chunks;
}

async function executeDocument(documentId) {
  const Document = getDocumentModel();
  let filename = 'unknown';
  let pageCount = 0;
  let chunkCount = 0;
  let extractionSucceeded = false;
  try {
    const document = await Document.findById(documentId);
    if (!document) return;
    filename = document.originalName;
    console.info(`[KnowledgeBase:index] start documentId=${documentId} filename=${JSON.stringify(filename)}`);
    const fullPath = path.join(storageDir, document.storageName);
    const fileBuffer = await fs.readFile(fullPath);
    if (fileBuffer.subarray(0, 5).toString() !== '%PDF-') {
      throw new Error('The uploaded file is not a valid PDF.');
    }

    await Document.updateOne({ _id: documentId }, { status: 'processing', error: '' });
    const { pages, pageCount: extractedPageCount } = await extractPdf(fileBuffer, () =>
      Document.updateOne({ _id: documentId }, { status: 'ocr_processing' })
    );
    pageCount = extractedPageCount;
    extractionSucceeded = true;
    const textCharacters = pages.reduce((total, page) => total + page.text.length, 0);
    console.info(`[KnowledgeBase:index] extracted documentId=${documentId} filename=${JSON.stringify(filename)} success=true pages=${pageCount} textCharacters=${textCharacters}`);
    const chunks = buildChunks(pages, document.originalName);
    chunkCount = chunks.length;
    console.info(`[KnowledgeBase:index] chunks documentId=${documentId} count=${chunkCount}`);
    if (!chunks.length) throw new Error('No text chunks could be created from this document.');
    const stored = await indexDocument(String(documentId), chunks);
    const embedding = getEmbeddingConfig();
    await Document.updateOne(
      { _id: documentId },
      {
        status: 'indexed',
        pageCount,
        indexedChunks: chunks.length,
        embeddingProvider: embedding.provider,
        embeddingModel: embedding.model,
        error: '',
        processedAt: new Date(),
      }
    );
    console.info(`[KnowledgeBase:index] complete documentId=${documentId} filename=${JSON.stringify(filename)} embeddingModel=${embedding.model} provider=${embedding.provider} vectorsGenerated=${chunkCount} vectorsStored=${stored.vectorCount} dimensions=${stored.dimensions} collection=${stored.collection} status=indexed`);
  } catch (error) {
    console.error(`[KnowledgeBase:index] failed documentId=${documentId} filename=${JSON.stringify(filename)} extractionSucceeded=${extractionSucceeded} pages=${pageCount} chunks=${chunkCount} reason=${JSON.stringify(error.message)}`);
    await Document.updateOne(
      { _id: documentId },
      { status: 'failed', error: error.message.slice(0, 1000), processedAt: new Date() }
    ).catch(() => {});
  }
}

function processDocument(documentId) {
  const id = String(documentId);
  if (jobs.has(id)) return jobs.get(id);
  const job = executeDocument(id).finally(() => jobs.delete(id));
  jobs.set(id, job);
  return job;
}

async function waitForDocumentProcessing(documentId) {
  const job = jobs.get(String(documentId));
  if (job) await job;
}

function queueProcessing(documentId) {
  setImmediate(() => processDocument(String(documentId)));
}

async function recoverPendingDocuments() {
  if (recoveryStarted) return;
  recoveryStarted = true;
  try {
    const Document = getDocumentModel();
    const pending = await Document.find({ status: { $in: ['uploaded', 'processing', 'ocr_processing'] } })
      .select('_id')
      .lean();
    pending.forEach(({ _id }) => queueProcessing(_id));
  } catch (error) {
    recoveryStarted = false;
    console.error('Could not resume knowledge document processing:', error.message);
  }
}

module.exports = {
  processDocument,
  queueProcessing,
  recoverPendingDocuments,
  waitForDocumentProcessing,
  storageDir,
  extractPdf,
  splitIntoChunks,
  buildChunks,
};
