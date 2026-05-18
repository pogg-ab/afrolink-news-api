import request from "supertest";
import app from "../src/app";
import { prisma } from "../src/config/db";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "super_secret_afrolink_news_jwt_token_key_2026";

// Mock the Prisma DB Client
jest.mock("../src/config/db", () => ({
  prisma: {
    article: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
  },
}));

// Mock the BullMQ Queue file to bypass Redis connectivity during tests
jest.mock("../src/queues/queue", () => ({
  trackArticleRead: jest.fn().mockResolvedValue(undefined),
  readTrackingQueue: {
    add: jest.fn(),
  },
}));

describe("Article Lifecycle & News Feed Tests", () => {
  let authorToken: string;
  let readerToken: string;

  beforeAll(() => {
    // Generate valid test JWTs
    authorToken = jwt.sign({ sub: "author-uuid-1", role: "author" }, JWT_SECRET);
    readerToken = jwt.sign({ sub: "reader-uuid-2", role: "reader" }, JWT_SECRET);
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("POST /articles", () => {
    it("should successfully create an article when user is an Author and payload is valid", async () => {
      const validPayload = {
        title: "Scaling Distributed Background Aggregations in Node.js",
        content: "Here is more than fifty characters to fulfill the validation schema requirement! Yes, it contains a lot of text.",
        category: "Tech",
        status: "Published",
      };

      (prisma.article.create as jest.Mock).mockResolvedValue({
        id: "article-uuid-100",
        ...validPayload,
        authorId: "author-uuid-1",
        createdAt: new Date().toISOString(),
        deletedAt: null,
      });

      const res = await request(app)
        .post("/articles")
        .set("Authorization", `Bearer ${authorToken}`)
        .send(validPayload);

      expect(res.status).toBe(201);
      expect(res.body.Success).toBe(true);
      expect(res.body.Object).toHaveProperty("id", "article-uuid-100");
      expect(prisma.article.create).toHaveBeenCalled();
    });

    it("should return 403 Forbidden if user role is Reader", async () => {
      const payload = {
        title: "Reader cannot author",
        content: "Content that meets length requirements just in case it ever checks...",
        category: "Opinion",
      };

      const res = await request(app)
        .post("/articles")
        .set("Authorization", `Bearer ${readerToken}`)
        .send(payload);

      expect(res.status).toBe(403);
      expect(res.body.Success).toBe(false);
      expect(res.body.Errors[0]).toContain("Forbidden");
    });
  });

  describe("PUT /articles/:id", () => {
    it("should update article successfully if user is the original Author", async () => {
      const updatePayload = {
        title: "An Updated Article Title",
      };

      // Mock finding the article owned by the author
      (prisma.article.findUnique as jest.Mock).mockResolvedValue({
        id: "article-uuid-100",
        title: "Original Title",
        authorId: "author-uuid-1",
        deletedAt: null,
      });

      (prisma.article.update as jest.Mock).mockResolvedValue({
        id: "article-uuid-100",
        title: "An Updated Article Title",
        authorId: "author-uuid-1",
      });

      const res = await request(app)
        .put("/articles/article-uuid-100")
        .set("Authorization", `Bearer ${authorToken}`)
        .send(updatePayload);

      expect(res.status).toBe(200);
      expect(res.body.Success).toBe(true);
      expect(res.body.Object.title).toBe("An Updated Article Title");
    });

    it("should return 403 Forbidden if user attempts to edit another author's article", async () => {
      // Mock finding an article owned by a DIFFERENT author ("another-author-uuid")
      (prisma.article.findUnique as jest.Mock).mockResolvedValue({
        id: "article-uuid-200",
        title: "Someone else's Article",
        authorId: "another-author-uuid",
        deletedAt: null,
      });

      const res = await request(app)
        .put("/articles/article-uuid-200")
        .set("Authorization", `Bearer ${authorToken}`)
        .send({ title: "Hack Title Attempt" });

      expect(res.status).toBe(403);
      expect(res.body.Success).toBe(false);
      expect(res.body.Errors[0]).toContain("modify another author's work");
    });
  });

  describe("DELETE /articles/:id", () => {
    it("should soft delete article by setting deletedAt if user is the Author", async () => {
      (prisma.article.findUnique as jest.Mock).mockResolvedValue({
        id: "article-uuid-100",
        authorId: "author-uuid-1",
        deletedAt: null,
      });

      (prisma.article.update as jest.Mock).mockResolvedValue({
        id: "article-uuid-100",
        deletedAt: new Date(),
      });

      const res = await request(app)
        .delete("/articles/article-uuid-100")
        .set("Authorization", `Bearer ${authorToken}`);

      expect(res.status).toBe(200);
      expect(res.body.Success).toBe(true);
      expect(res.body.Message).toContain("soft-deleted successfully");
      
      // Verify Prisma update was called to set deletedAt (Soft Delete Logic)
      expect(prisma.article.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "article-uuid-100" },
          data: expect.objectContaining({ deletedAt: expect.any(Date) }),
        })
      );
    });
  });

  describe("GET /articles", () => {
    it("should retrieve a paginated feed of published, non-deleted articles", async () => {
      const mockArticles = [
        { id: "art-1", title: "Tech News", status: "Published", deletedAt: null },
        { id: "art-2", title: "Sports News", status: "Published", deletedAt: null },
      ];

      (prisma.article.findMany as jest.Mock).mockResolvedValue(mockArticles);
      (prisma.article.count as jest.Mock).mockResolvedValue(2);

      const res = await request(app)
        .get("/articles?page=1&size=10");

      expect(res.status).toBe(200);
      expect(res.body.Success).toBe(true);
      expect(res.body.PageNumber).toBe(1);
      expect(res.body.PageSize).toBe(10);
      expect(res.body.TotalSize).toBe(2);
      expect(res.body.Object).toHaveLength(2);
    });
  });

  describe("GET /articles/:id", () => {
    it("should return 404/410 message if the article is soft-deleted", async () => {
      // Mock soft-deleted article
      (prisma.article.findUnique as jest.Mock).mockResolvedValue({
        id: "article-uuid-100",
        title: "Deleted Article",
        deletedAt: new Date(), // Soft deleted!
      });

      const res = await request(app)
        .get("/articles/article-uuid-100");

      expect(res.status).toBe(404);
      expect(res.body.Success).toBe(false);
      expect(res.body.Message).toContain("News article no longer available");
    });
  });
});
