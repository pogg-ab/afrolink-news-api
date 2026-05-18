import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
});

// Graceful shutdown support
process.on("beforeExit", async () => {
  await prisma.$disconnect();
});
