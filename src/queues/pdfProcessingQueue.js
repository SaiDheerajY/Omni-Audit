const { Queue } = require("bullmq");
const IORedis = require("ioredis");
const { env } = require("../config/env");

const connection = new IORedis(env.redisUrl, {
  lazyConnect: true,
  maxRetriesPerRequest: null,
  retryStrategy(times) {
    return Math.min(times * 1000, 10000);
  },
});

const pdfProcessingQueue = new Queue("pdf-processing", {
  connection,
});

const defaultJobOptions = {
  attempts: 3,
  backoff: {
    type: "exponential",
    delay: 5000,
  },
  removeOnComplete: true,
  removeOnFail: 50,
};

async function enqueuePdfProcessing(documentId) {
  await pdfProcessingQueue.add(
    "process-uploaded-pdf",
    { documentId },
    defaultJobOptions
  );
}

async function enqueuePdfEmbedding(documentId) {
  await pdfProcessingQueue.add(
    "generate-pdf-embeddings",
    { documentId },
    {
      ...defaultJobOptions,
      attempts: 1,
    }
  );
}

async function removeQueuedPdfJobs(documentId) {
  const jobs = await pdfProcessingQueue.getJobs(
    ["waiting", "delayed", "prioritized", "paused"],
    0,
    -1
  );

  await Promise.all(
    jobs
      .filter((job) => String(job.data?.documentId) === String(documentId))
      .map((job) => job.remove())
  );
}

module.exports = {
  connection,
  enqueuePdfEmbedding,
  enqueuePdfProcessing,
  pdfProcessingQueue,
  removeQueuedPdfJobs,
};
