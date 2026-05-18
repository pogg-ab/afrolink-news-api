import { prisma } from "../config/db";
import { createArticleSchema, updateArticleSchema } from "../utils/validation";
import { NotFoundException, ForbiddenException } from "../utils/customErrors";
import { trackArticleRead } from "../queues/queue";

export class ArticleService {
  /**
   * Author creates a new article.
   */
  async createArticle(rawData: any, authorId: string) {
    const validatedData = createArticleSchema.parse(rawData);

    return prisma.article.create({
      data: {
        title: validatedData.title,
        content: validatedData.content,
        category: validatedData.category,
        status: validatedData.status,
        authorId,
      },
      include: {
        author: {
          select: { id: true, name: true, email: true, role: true },
        },
      },
    });
  }

  /**
   * Author updates an existing owned article.
   */
  async updateArticle(id: string, rawData: any, authorId: string) {
    const validatedData = updateArticleSchema.parse(rawData);

    // Retrieve active article
    const article = await prisma.article.findUnique({
      where: { id },
    });

    if (!article || article.deletedAt) {
      throw new NotFoundException("Article not found.");
    }

    // Ownership check
    if (article.authorId !== authorId) {
      throw new ForbiddenException("Forbidden: You cannot modify another author's work.");
    }

    return prisma.article.update({
      where: { id },
      data: validatedData,
      include: {
        author: {
          select: { id: true, name: true, email: true, role: true },
        },
      },
    });
  }

  /**
   * Author performs a soft delete on an owned article.
   */
  async deleteArticle(id: string, authorId: string) {
    const article = await prisma.article.findUnique({
      where: { id },
    });

    if (!article || article.deletedAt) {
      throw new NotFoundException("Article not found.");
    }

    // Ownership check
    if (article.authorId !== authorId) {
      throw new ForbiddenException("Forbidden: You cannot delete another author's work.");
    }

    // Soft delete: update deletedAt to current timestamp
    await prisma.article.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return true;
  }

  /**
   * Retrieves paginated, filtered public feed of published and non-deleted articles.
   */
  async getPublicArticles(filters: {
    category?: string;
    author?: string;
    q?: string;
    page?: number;
    size?: number;
  }) {
    const page = Math.max(1, filters.page || 1);
    const size = Math.max(1, filters.size || 10);
    const skip = (page - 1) * size;

    // Build Prisma query clauses
    const where: any = {
      status: "Published",
      deletedAt: null, // Globally filter out soft-deleted articles
    };

    if (filters.category) {
      where.category = filters.category;
    }

    if (filters.author) {
      where.author = {
        name: {
          contains: filters.author,
          mode: "insensitive", // Partial author name match
        },
      };
    }

    if (filters.q) {
      where.title = {
        contains: filters.q,
        mode: "insensitive", // Keyword search in title
      };
    }

    const [articles, total] = await Promise.all([
      prisma.article.findMany({
        where,
        skip,
        take: size,
        orderBy: { createdAt: "desc" },
        include: {
          author: {
            select: { id: true, name: true, email: true, role: true },
          },
        },
      }),
      prisma.article.count({ where }),
    ]);

    return {
      articles,
      total,
      page,
      size,
    };
  }

  /**
   * Retrieves single article details and asynchronous tracking events.
   */
  async getArticleDetail(id: string, readerId?: string, clientIp?: string) {
    const article = await prisma.article.findUnique({
      where: { id },
      include: {
        author: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    // Check if article is active and not soft-deleted
    if (!article || article.deletedAt) {
      throw new NotFoundException("News article no longer available");
    }

    // Asynchronously log the read engagement trigger (non-blocking)
    await trackArticleRead(article.id, readerId, clientIp);

    return article;
  }

  /**
   * Retrieve authenticated Author's articles (includes drafts, optionally soft-deleted).
   */
  async getAuthorArticles(
    authorId: string,
    filters: {
      page?: number;
      size?: number;
      includeDeleted?: boolean;
    }
  ) {
    const page = Math.max(1, filters.page || 1);
    const size = Math.max(1, filters.size || 10);
    const skip = (page - 1) * size;

    const where: any = {
      authorId,
    };

    // Filter soft-deleted articles unless explicitly requested
    if (!filters.includeDeleted) {
      where.deletedAt = null;
    }

    const [articles, total] = await Promise.all([
      prisma.article.findMany({
        where,
        skip,
        take: size,
        orderBy: { createdAt: "desc" },
        include: {
          author: {
            select: { id: true, name: true },
          },
        },
      }),
      prisma.article.count({ where }),
    ]);

    // Format output mapping for soft-deleted status if needed
    const formattedArticles = articles.map((art) => ({
      ...art,
      status: art.deletedAt ? "Deleted" : art.status,
    }));

    return {
      articles: formattedArticles,
      total,
      page,
      size,
    };
  }
}
