const OpenAI = require('openai');

let localPipelinePromise;

function getEmbeddingConfig() {
  const provider = (process.env.EMBEDDING_PROVIDER || 'local').toLowerCase();
  const model = process.env.EMBEDDING_MODEL ||
    (provider === 'openai' ? 'text-embedding-3-small' : 'onnx-community/all-MiniLM-L6-v2-ONNX');
  const dtype = provider === 'local' ? (process.env.EMBEDDING_DTYPE || 'q4') : undefined;
  return { provider, model, ...(dtype ? { dtype } : {}) };
}

async function embedTexts(texts) {
  const { provider, model } = getEmbeddingConfig();
  if (!Array.isArray(texts) || texts.length === 0) return [];

  if (provider === 'openai') {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('EMBEDDING_PROVIDER=openai requires OPENAI_API_KEY.');
    }
    const client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      ...(process.env.EMBEDDING_BASE_URL ? { baseURL: process.env.EMBEDDING_BASE_URL } : {}),
    });
    const result = await client.embeddings.create({ model, input: texts });
    return result.data.sort((a, b) => a.index - b.index).map(({ embedding }) => embedding);
  }

  if (provider !== 'local') {
    throw new Error(`Unsupported EMBEDDING_PROVIDER "${provider}". Use "local" or "openai".`);
  }

  if (!localPipelinePromise) {
    localPipelinePromise = import('@huggingface/transformers').then(({ pipeline }) =>
      pipeline('feature-extraction', model, { dtype: getEmbeddingConfig().dtype })
    ).catch((error) => {
      localPipelinePromise = null;
      throw error;
    });
  }
  const extractor = await localPipelinePromise;
  const output = await extractor(texts, { pooling: 'mean', normalize: true });
  const dimension = output.dims[output.dims.length - 1];
  return texts.map((_, index) =>
    Array.from(output.data.slice(index * dimension, (index + 1) * dimension))
  );
}

module.exports = { embedTexts, getEmbeddingConfig };
