import { prisma } from "../config/db";

export class AnalyticsService {
  /**
   * Retrieves the Author's performance dashboard (excluding soft-deleted articles).
   * Sums all historical view count stats from the DailyAnalytics table.
   */
  async getAuthorDashboard(
    authorId: string,
    filters: { page?: number; size?: number }
  ) {
    const page = Math.max(1, filters.page || 1);
    const size = Math.max(1, filters.size || 10);
    const skip = (page - 1) * size;

    const where = {
      authorId,
      deletedAt: null, // Strictly exclude soft-deleted articles
    };

    // Single join query fetching active articles and aggregated view analytics
    const [articles, total] = await Promise.all([
      prisma.article.findMany({
        where,
        skip,
        take: size,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          createdAt: true,
          dailyAnalytics: {
            select: {
              viewCount: true,
            },
          },
        },
      }),
      prisma.article.count({ where }),
    ]);

    // Map through results to sum daily views into a single TotalViews property
    const dashboardItems = articles.map((art) => {
      const totalViews = art.dailyAnalytics.reduce(
        (sum, entry) => sum + entry.viewCount,
        0
      );

      return {
        id: art.id,
        Title: art.title,
        CreatedAt: art.createdAt,
        TotalViews: totalViews,
      };
    });

    return {
      dashboardItems,
      total,
      page,
      size,
    };
  }
}
