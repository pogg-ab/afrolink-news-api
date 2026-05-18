import { Request, Response, NextFunction } from "express";
import { AnalyticsService } from "../services/analytics.service";
import { createPaginatedResponse } from "../utils/response";

const analyticsService = new AnalyticsService();

export async function getAuthorDashboardHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authorId = req.user!.sub;
    const page = parseInt(req.query.page as string || "1", 10);
    const size = parseInt(req.query.size as string || "10", 10);

    const result = await analyticsService.getAuthorDashboard(authorId, {
      page,
      size,
    });

    res.status(200).json(
      createPaginatedResponse(
        true,
        "Author performance metrics retrieved successfully.",
        result.dashboardItems,
        result.page,
        result.size,
        result.total
      )
    );
  } catch (err) {
    next(err);
  }
}
