import { Worker, Job } from "bullmq";
import { redisConnection } from "./queue";
import { prisma } from "../config/db";

console.log("[Worker] Starting background aggregation worker...");

interface LogReadJobData {
  articleId: string;
  readerId?: string;
  readAt: string;
}

const worker = new Worker(
  "read-tracking",
  async (job: Job<LogReadJobData>) => {
    const { articleId, readerId, readAt } = job.data;
    console.log(`[Worker] Processing job ${job.id} for Article ${articleId}`);

    // Parse readAt and lock date to GMT midnight
    const readDate = new Date(readAt);
    const gmtMidnight = new Date(
      Date.UTC(
        readDate.getUTCFullYear(),
        readDate.getUTCMonth(),
        readDate.getUTCDate()
      )
    );

    // Perform database writes atomically in a transaction
    await prisma.$transaction(async (tx) => {
      // 1. Create a raw ReadLog entry
      await tx.readLog.create({
        data: {
          articleId,
          readerId: readerId || null,
          readAt: readDate,
        },
      });

      // 2. Aggregate count and upsert into DailyAnalytics atomically
      await tx.dailyAnalytics.upsert({
        where: {
          articleId_date: {
            articleId,
            date: gmtMidnight,
          },
        },
        update: {
          viewCount: {
            increment: 1,
          },
        },
        create: {
          articleId,
          date: gmtMidnight,
          viewCount: 1,
        },
      });
    });

    console.log(`[Worker] Successfully completed job ${job.id} for Article ${articleId}`);
  },
  {
    connection: redisConnection,
    concurrency: 5, // Process up to 5 logs concurrently safely
  }
);

worker.on("active", (job) => {
  console.log(`[Worker] Job ${job.id} has started processing.`);
});

worker.on("completed", (job) => {
  console.log(`[Worker] Job ${job.id} completed successfully.`);
});

worker.on("failed", (job, err) => {
  console.error(`[Worker Error] Job ${job?.id} failed with error:`, err);
});

// Support clean container shutdowns
process.on("SIGTERM", async () => {
  console.log("[Worker] SIGTERM received. Shutting down worker gracefully...");
  await worker.close();
  process.exit(0);
});
