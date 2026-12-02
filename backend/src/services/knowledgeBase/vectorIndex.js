const path = require('path');
const fs = require('fs/promises');
const { LocalIndex } = require('vectra');
const { embedTexts, getEmbeddingConfig } = require('./embeddings');

const defaultIndexPath = path.join(__dirname, '../../../data/knowledge-index');
const indexPath = path.resolve(process.env.AI_KNOWLEDGE_VECTOR_DIR || defaultIndexPath);
const configPath = path.join(indexPath, 'embedding-config.json');
const collectionName = path.basename(indexPath);
let indexPromise;
let writeQueue = Promise.resolve();

function serializeWrites(operation) {
  const result = writeQueue.then(operation);
  writeQueue = result.catch(() => {});
  return result;
}

async function getIndex() {
  if (!indexPromise) {
    indexPromise = (async () => {
      await fs.mkdir(indexPath, { recursive: true });
      const index = new LocalIndex(indexPath);
      if (!(await index.isIndexCreated())) {
        await index.createIndex({ version: 1, metadata_config: { indexed: ['documentId'] } });
      }

      const config = getEmbeddingConfig();
      let writeConfig = false;
      try {
        const savedConfig = JSON.parse(await fs.readFile(configPath, 'utf8'));
        if (JSON.stringify(savedConfig) !== JSON.stringify(config)) {
          const items = await index.listItems();
          if (items.length) {
            throw new Error(
              `Embedding configuration changed from ${savedConfig.provider}/${savedConfig.model} to ${config.provider}/${config.model}. Reprocess the knowledge documents after clearing the old vector index.`
            );
          }
          writeConfig = true;
        }
      } catch (error) {
        if (error.code === 'ENOENT') writeConfig = true;
        else throw error;
      }
      if (writeConfig) await fs.writeFile(configPath, JSON.stringify(config, null, 2));
      return index;
    })().catch((error) => {
      indexPromise = null;
      throw error;
    });
  }
  return indexPromise;
}

async function indexDocument(documentId, chunks) {
  return serializeWrites(async () => {
    const index = await getIndex();
    const existing = await index.listItemsByMetadata({ documentId: { $eq: documentId } });
    const vectors = await embedTexts(chunks.map((chunk) => chunk.text));
    if (vectors.length !== chunks.length) throw new Error('Embedding count did not match chunk count.');
    const dimensions = new Set(vectors.map((vector) => vector.length));
    if (dimensions.size !== 1 || !vectors[0]?.length) throw new Error('Embedding dimensions are empty or inconsistent.');

    await index.beginUpdate();
    try {
      await index.deleteItems(existing.map((item) => item.id));
      for (let i = 0; i < chunks.length; i += 1) {
        const chunk = chunks[i];
        await index.upsertItem({
          id: `${documentId}:${chunk.chunkIndex}`,
          vector: vectors[i],
          metadata: {
            documentId,
            filename: chunk.filename,
            page: chunk.page,
            chunkIndex: chunk.chunkIndex,
            text: chunk.text,
          },
        });
      }
      await index.endUpdate();
      const stored = await index.listItemsByMetadata({ documentId: { $eq: documentId } });
      if (stored.length !== chunks.length) {
        throw new Error(`Stored vector count ${stored.length} did not match chunk count ${chunks.length}.`);
      }
      return { vectorCount: stored.length, dimensions: vectors[0].length, collection: collectionName };
    } catch (error) {
      index.cancelUpdate();
      throw error;
    }
  });
}

async function removeDocument(documentId) {
  return serializeWrites(async () => {
    const index = await getIndex();
    const existing = await index.listItemsByMetadata({ documentId: { $eq: documentId } });
    if (!existing.length) return;
    await index.beginUpdate();
    try {
      await index.deleteItems(existing.map((item) => item.id));
      await index.endUpdate();
    } catch (error) {
      index.cancelUpdate();
      throw error;
    }
  });
}

async function search(query, limit, documentIds = []) {
  const index = await getIndex();
  const config = getEmbeddingConfig();
  const [vector] = await embedTexts([query]);
  const matches = documentIds.length
    ? await index.queryItems(vector, query, limit, { documentId: { $in: documentIds } })
    : [];
  Object.defineProperties(matches, {
    matches: { value: matches },
    embedding: { value: config },
    collection: { value: collectionName },
    dimensions: { value: vector?.length || 0 },
  });
  return matches;
}

module.exports = { indexDocument, removeDocument, search };
