import { Queue } from "bullmq";
import IORedis from "ioredis";

const REDIS_HOST = process.env.REDIS_HOST || "localhost";
const REDIS_PORT = parseInt(process.env.REDIS_PORT || "6379", 10);

// Set up stable Redis connection
export const redisConnection = new IORedis({
  host: REDIS_HOST,
  port: REDIS_PORT,
  maxRetriesPerRequest: null,
  // Fallback behavior if Redis goes offline
  reconnectOnError: (err) => {
    console.warn("[Redis] Reconnect warning:", err);
    return true;
  },
});

redisConnection.on("error", (err) => {
  console.error("[Redis] Connection error:", err);
});

// Define BullMQ Queue for high-frequency read tracking
export const readTrackingQueue = new Queue("read-tracking", {
  connection: redisConnection,
  defaultJobOptions: {
    removeOnComplete: true, // Clean completed jobs automatically
    removeOnFail: 1000,     // Retain failed logs for auditing
    attempts: 3,            // Robust retry settings
    backoff: {
      type: "exponential",
      delay: 1000,
    },
  },
});

/**
 * Pushes read engagement logs asynchronously without blocking request loops.
 * Implements high-performance Redis lock deduplication (Bonus) to prevent spamming
 * (e.g. 100 refreshes in 10 seconds from the same user).
 */
export async function trackArticleRead(
  articleId: string,
  readerId?: string,
  clientIp?: string
): Promise<void> {
  try {
    const identifier = readerId || clientIp || "anonymous";
    const dedupKey = `read-dedup:${articleId}:${identifier}`;

    // Attempt to set a deduplication lock in Redis for 10 seconds.
    // 'NX' means set-if-not-exists, 'EX 10' sets TTL to 10s.
    // If it exists, this returns null, which means we skip recording this read log.
    const isNewRead = await redisConnection.set(dedupKey, "1", "EX", 10, "NX");

    if (!isNewRead) {
      console.log(`[Queue Deduplicator] Blocked duplicate read for Article ${articleId} by ${identifier} within 10s window.`);
      return;
    }

    await readTrackingQueue.add("log-read", {
      articleId,
      readerId,
      readAt: new Date().toISOString(),
    });
  } catch (err) {
    // Gracefully capture queue and Redis failures to ensure API endpoints don't crash
    console.error(`[Queue Error] Failed to record read event for article ${articleId}:`, err);
  }
}
