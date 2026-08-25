const { GoogleGenAI } = require("@google/genai");
const { env, validateAiEnv } = require("../config/env");

const MAX_EMBEDDING_RETRIES = 5;
const INITIAL_RETRY_DELAY_MS = 1000;
const MAX_RETRY_DELAY_MS = 60000;

let geminiClient;
let nextEmbeddingStartTime = 0;

function getClient() {
  validateAiEnv();

  if (!geminiClient) {
    geminiClient = new GoogleGenAI({ apiKey: env.geminiApiKey });
  }

  return geminiClient;
}

function extractEmbedding(response) {
  const embedding =
    response?.embeddings?.[0]?.values ||
    response?.embedding?.values ||
    response?.values;

  if (!Array.isArray(embedding)) {
    throw new Error("Gemini embedding response did not include vector values.");
  }

  return embedding;
}

function extractEmbeddings(response, expectedCount) {
  const embeddings =
    response?.embeddings?.map((embedding) => embedding?.values || embedding) ||
    (response?.embedding ? [response.embedding.values] : null) ||
    (response?.values ? [response.values] : null);

  if (!Array.isArray(embeddings) || embeddings.length !== expectedCount) {
    throw new Error(
      `Gemini embedding response returned ${embeddings?.length || 0} embeddings for ${expectedCount} inputs.`
    );
  }

  embeddings.forEach((embedding) => {
    if (!Array.isArray(embedding)) {
      throw new Error("Gemini embedding response included an invalid vector.");
    }
  });

  return embeddings;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForEmbeddingRateLimit() {
  const now = Date.now();
  const waitMs = Math.max(0, nextEmbeddingStartTime - now);
  nextEmbeddingStartTime =
    Math.max(now, nextEmbeddingStartTime) + env.geminiEmbeddingMinIntervalMs;

  if (waitMs > 0) {
    await sleep(waitMs);
  }
}

function parseRetryDelayValue(value) {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return value > 1000 ? value : value * 1000;
  }

  if (typeof value !== "string") {
    return null;
  }

  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return null;
  }

  const secondsMatch = trimmedValue.match(/^(\d+(?:\.\d+)?)s$/i);

  if (secondsMatch) {
    return Number(secondsMatch[1]) * 1000;
  }

  const numericValue = Number(trimmedValue);

  if (Number.isFinite(numericValue)) {
    return numericValue > 1000 ? numericValue : numericValue * 1000;
  }

  const dateValue = Date.parse(trimmedValue);

  if (Number.isFinite(dateValue)) {
    return Math.max(0, dateValue - Date.now());
  }

  return null;
}

function findRetryDelayInDetails(details) {
  if (!Array.isArray(details)) {
    return null;
  }

  for (const detail of details) {
    const retryDelay = parseRetryDelayValue(detail?.retryDelay || detail?.retry_delay);

    if (retryDelay !== null) {
      return retryDelay;
    }
  }

  return null;
}

function getHeader(headers, name) {
  if (!headers) {
    return null;
  }

  if (typeof headers.get === "function") {
    return headers.get(name);
  }

  return headers[name] || headers[name.toLowerCase()] || null;
}

function firstRetryDelay(...values) {
  return values.find((value) => value !== null && value !== undefined) ?? null;
}

function parseJsonObject(value) {
  if (typeof value !== "string") {
    return null;
  }

  const trimmedValue = value.trim();

  if (!trimmedValue.startsWith("{")) {
    return null;
  }

  try {
    return JSON.parse(trimmedValue);
  } catch (error) {
    return null;
  }
}

function getParsedErrorPayload(error) {
  return parseJsonObject(error?.message);
}

function isHardQuotaError(error) {
  const parsedErrorPayload = getParsedErrorPayload(error);
  const message = [
    error?.message,
    parsedErrorPayload?.message,
    parsedErrorPayload?.error?.message,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return (
    message.includes("exceeded your current quota") ||
    message.includes("check your plan and billing")
  );
}

function getGeminiRetryDelayMs(error) {
  const parsedErrorPayload = getParsedErrorPayload(error);

  return firstRetryDelay(
    findRetryDelayInDetails(error?.errorDetails),
    findRetryDelayInDetails(error?.details),
    findRetryDelayInDetails(error?.error?.details),
    findRetryDelayInDetails(parsedErrorPayload?.details),
    findRetryDelayInDetails(parsedErrorPayload?.error?.details),
    parseRetryDelayValue(error?.retryDelay),
    parseRetryDelayValue(error?.retryAfter),
    parseRetryDelayValue(getHeader(error?.headers, "retry-after")),
    parseRetryDelayValue(getHeader(error?.response?.headers, "retry-after"))
  );
}

function isRateLimitError(error) {
  return error?.status === 429 || error?.code === 429 || error?.error?.code === 429;
}

function getBackoffDelayMs(attempt) {
  return Math.min(INITIAL_RETRY_DELAY_MS * 2 ** attempt, MAX_RETRY_DELAY_MS);
}

function safeJsonStringify(value) {
  const seen = new WeakSet();

  return JSON.stringify(
    value,
    (key, nestedValue) => {
      if (typeof nestedValue === "bigint") {
        return nestedValue.toString();
      }

      if (nestedValue instanceof Error) {
        return {
          name: nestedValue.name,
          message: nestedValue.message,
          parsedMessage: getParsedErrorPayload(nestedValue),
          stack: nestedValue.stack,
          status: nestedValue.status,
          code: nestedValue.code,
          details: nestedValue.details,
          errorDetails: nestedValue.errorDetails,
          error: nestedValue.error,
          response: nestedValue.response,
        };
      }

      if (nestedValue && typeof nestedValue === "object") {
        if (seen.has(nestedValue)) {
          return "[Circular]";
        }

        seen.add(nestedValue);
      }

      return nestedValue;
    },
    2
  );
}

function extractQuotaDiagnostics(error) {
  const diagnostics = [];
  const seen = new WeakSet();

  function visit(value) {
    if (!value || typeof value !== "object") {
      return;
    }

    if (seen.has(value)) {
      return;
    }

    seen.add(value);

    if (value.quotaMetric || value.quotaId || value.quotaValue) {
      diagnostics.push({
        quotaMetric: value.quotaMetric,
        quotaId: value.quotaId,
        quotaValue: value.quotaValue,
        quotaDimensions: value.quotaDimensions,
      });
    }

    Object.values(value).forEach(visit);
  }

  visit(error);
  visit(getParsedErrorPayload(error));

  return diagnostics;
}

function logRateLimitError(error, options = {}) {
  console.warn(
    `Full Gemini 429 error JSON for BullMQ job ${options.jobId || "n/a"} batch ${options.batchNumber || "n/a"}/${options.totalBatches || "n/a"}: ${safeJsonStringify(error)}`
  );

  const quotaDiagnostics = extractQuotaDiagnostics(error);

  if (quotaDiagnostics.length > 0) {
    console.warn(
      `Gemini 429 quota diagnostics for BullMQ job ${options.jobId || "n/a"} batch ${options.batchNumber || "n/a"}/${options.totalBatches || "n/a"}: ${safeJsonStringify(quotaDiagnostics)}`
    );
  }
}

function createEmbeddingStats() {
  return {
    apiCalls: 0,
    retryCount: 0,
  };
}

async function withEmbeddingRetry(operation, options = {}) {
  let attempt = 0;
  const { jobId, stats } = options;

  while (true) {
    try {
      return await operation();
    } catch (error) {
      if (
        !isRateLimitError(error) ||
        isHardQuotaError(error) ||
        attempt >= MAX_EMBEDDING_RETRIES
      ) {
        if (isHardQuotaError(error)) {
          logRateLimitError(error, options);
          console.error(
            `Gemini quota appears exhausted for BullMQ job ${jobId || "n/a"}; stopping retries until quota resets or billing/limits change.`
          );
        }

        throw error;
      }

      const apiRetryDelayMs = getGeminiRetryDelayMs(error);
      const retryDelayMs =
        apiRetryDelayMs !== null ? apiRetryDelayMs : getBackoffDelayMs(attempt);
      const boundedDelayMs = Math.min(retryDelayMs, MAX_RETRY_DELAY_MS);

      if (stats) {
        stats.retryCount += 1;
      }

      logRateLimitError(error, options);

      console.warn(
        `Gemini embedding rate limit hit for BullMQ job ${jobId || "n/a"} batch ${options.batchNumber || "n/a"}/${options.totalBatches || "n/a"}. Retrying in ${Math.ceil(
          boundedDelayMs / 1000
        )}s (attempt ${attempt + 1}/${MAX_EMBEDDING_RETRIES}).`
      );

      await sleep(boundedDelayMs);
      attempt += 1;
    }
  }
}

async function requestEmbeddings(texts, options = {}) {
  const ai = getClient();
  const response = await withEmbeddingRetry(async () => {
    await waitForEmbeddingRateLimit();

    if (options.stats) {
      options.stats.apiCalls += 1;
    }

    return ai.models.embedContent({
      model: env.geminiEmbeddingModel,
      contents: texts,
      config: {
        outputDimensionality: env.embeddingDimensions,
      },
    });
  }, options);

  return response;
}

async function generateEmbedding(text, options = {}) {
  const response = await requestEmbeddings(text, options);

  return extractEmbedding(response);
}

async function generateEmbeddingBatch(texts, options = {}) {
  const payloadCharacters = texts.reduce((total, text) => total + text.length, 0);

  console.log(
    `Embedding batch ${options.batchNumber || "n/a"}/${options.totalBatches || "n/a"} for BullMQ job ${options.jobId || "n/a"}: ${texts.length} texts, ${payloadCharacters} characters.`
  );

  const response = await requestEmbeddings(texts, options);

  return extractEmbeddings(response, texts.length);
}

function chunkArray(items, size) {
  const chunks = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

async function mapWithConcurrency(items, concurrency, mapper) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      results[currentIndex] = await mapper(items[currentIndex], currentIndex);
    }
  }

  const workerCount = Math.min(concurrency, items.length);
  await Promise.all(Array.from({ length: workerCount }, worker));

  return results;
}

async function generateEmbeddings(texts, options = {}) {
  const stats = options.stats || createEmbeddingStats();

  if (texts.length === 0) {
    return { embeddings: [], stats };
  }

  console.log(
    `Generating Gemini embeddings for BullMQ job ${options.jobId || "n/a"} with batch size ${env.geminiEmbeddingBatchSize}, concurrency ${env.geminiEmbeddingConcurrency}, and minimum ${env.geminiEmbeddingMinIntervalMs}ms between request starts.`
  );

  const batches = chunkArray(texts, env.geminiEmbeddingBatchSize);
  console.log(
    `Embedding batch plan for BullMQ job ${options.jobId || "n/a"}: ${texts.length} texts across ${batches.length} embedContent requests.`
  );

  const batchEmbeddings = await mapWithConcurrency(
    batches,
    env.geminiEmbeddingConcurrency,
    async (batch, index) => {
      const embeddings = await generateEmbeddingBatch(batch, {
        ...options,
        batchNumber: index + 1,
        stats,
        totalBatches: batches.length,
      });

      if (options.onBatchComplete) {
        await options.onBatchComplete({
          batchIndex: index,
          embeddings,
          startIndex: index * env.geminiEmbeddingBatchSize,
        });
      }

      return embeddings;
    }
  );
  const embeddings = batchEmbeddings.flat();

  return { embeddings, stats };
}

async function generateAnswer({ context, question }) {
  const ai = getClient();
  const prompt = [
    "Context:",
    context,
    "",
    "Question:",
    question,
  ].join("\n");

  const response = await ai.models.generateContent({
    model: env.geminiChatModel,
    contents: prompt,
    config: {
      systemInstruction:
        "You are a compliance assistant. Answer only using the provided policy context. If the information is not present, say you do not know.",
    },
  });

  return response.text || "I do not know based on the provided policy context.";
}

module.exports = {
  createEmbeddingStats,
  generateAnswer,
  generateEmbedding,
  generateEmbeddings,
};
