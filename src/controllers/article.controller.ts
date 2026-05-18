import { Request, Response, NextFunction } from "express";
import { ArticleService } from "../services/article.service";
import { createBaseResponse, createPaginatedResponse } from "../utils/response";

const articleService = new ArticleService();

export async function createArticleHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authorId = req.user!.sub;
    const article = await articleService.createArticle(req.body, authorId);
    res.status(201).json(
      createBaseResponse(true, "Article created successfully.", article)
    );
  } catch (err) {
    next(err);
  }
}

export async function updateArticleHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const authorId = req.user!.sub;
    const article = await articleService.updateArticle(id, req.body, authorId);
    res.status(200).json(
      createBaseResponse(true, "Article updated successfully.", article)
    );
  } catch (err) {
    next(err);
  }
}

export async function deleteArticleHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const authorId = req.user!.sub;
    await articleService.deleteArticle(id, authorId);
    res.status(200).json(
      createBaseResponse(true, "Article soft-deleted successfully.", null)
    );
  } catch (err) {
    next(err);
  }
}

export async function getPublicArticlesHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const category = req.query.category as string;
    const author = req.query.author as string;
    const q = req.query.q as string;
    const page = parseInt(req.query.page as string || "1", 10);
    const size = parseInt(req.query.size as string || "10", 10);

    const result = await articleService.getPublicArticles({
      category,
      author,
      q,
      page,
      size,
    });

    res.status(200).json(
      createPaginatedResponse(
        true,
        "Public feed retrieved successfully.",
        result.articles,
        result.page,
        result.size,
        result.total
      )
    );
  } catch (err) {
    next(err);
  }
}

export async function getArticleDetailHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    // Capture optional ReaderId from authenticated JWT if logged in, otherwise guest read (undefined)
    const readerId = req.user?.sub;
    const clientIp = req.ip;

    const article = await articleService.getArticleDetail(id, readerId, clientIp);
    res.status(200).json(
      createBaseResponse(true, "Article retrieved successfully.", article)
    );
  } catch (err) {
    next(err);
  }
}

export async function getAuthorArticlesHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authorId = req.user!.sub;
    const page = parseInt(req.query.page as string || "1", 10);
    const size = parseInt(req.query.size as string || "10", 10);
    const includeDeleted = req.query.includeDeleted === "true";

    const result = await articleService.getAuthorArticles(authorId, {
      page,
      size,
      includeDeleted,
    });

    res.status(200).json(
      createPaginatedResponse(
        true,
        "Author articles retrieved successfully.",
        result.articles,
        result.page,
        result.size,
        result.total
      )
    );
  } catch (err) {
    next(err);
  }
}
