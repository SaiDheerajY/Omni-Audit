const { Worker } = require("bullmq");
const { connection, enqueuePdfEmbedding } = require("../queues/pdfProcessingQueue");
const {
  generateDocumentEmbeddings,
  parseUploadedDocument,
} = require("../services/pdfProcessingService");
const { env, validateServerEnv } = require("../config/env");

validateServerEnv();

const worker = new Worker(
  "pdf-processing",
  async (job) => {
    console.log(
      `Starting BullMQ job ${job.id} (${job.name}) for document ${job.data.documentId}.`
    );

    if (job.name === "process-uploaded-pdf") {
      await parseUploadedDocument(job.data.documentId, { jobId: job.id });
      await enqueuePdfEmbedding(job.data.documentId);
      return;
    }

    if (job.name === "generate-pdf-embeddings") {
      await generateDocumentEmbeddings(job.data.documentId, { jobId: job.id });
      return;
    }

    throw new Error(`Unknown PDF processing job: ${job.name}`);
  },
  {
    connection,
    concurrency: env.pdfWorkerConcurrency,
  }
);

worker.on("completed", (job) => {
  console.log(
    `PDF processing completed for BullMQ job ${job.id} (${job.name}) for document ${job.data.documentId}.`
  );
});

worker.on("failed", (job, error) => {
  console.error(
    `PDF processing failed for BullMQ job ${job?.id} (${job?.name}) for document ${job?.data?.documentId}:`,
    error
  );
});

console.log(
  `PDF processing worker is running with concurrency ${env.pdfWorkerConcurrency}.`
);
