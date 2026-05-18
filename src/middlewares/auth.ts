import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { UnauthorizedException, ForbiddenException } from "../utils/customErrors";

const JWT_SECRET = process.env.JWT_SECRET || "super_secret_afrolink_news_jwt_token_key_2026";

export interface UserPayload {
  sub: string;
  role: "author" | "reader";
}

// Extend Express Request interface locally
declare global {
  namespace Express {
    interface Request {
      user?: UserPayload;
    }
  }
}

/**
 * Extracts and verifies JWT if present on the Authorization header.
 * Allows anonymous/guest requests to proceed (req.user remains undefined).
 */
export function optionalAuthenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next();
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as UserPayload;
    req.user = decoded;
    next();
  } catch (err) {
    // If a token is provided but is invalid, we reject the request
    return next(new UnauthorizedException("Invalid or expired authentication token."));
  }
}

/**
 * Strict authentication middleware: Rejects any requests without a valid JWT.
 */
export function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  optionalAuthenticate(req, _res, (err) => {
    if (err) return next(err);
    if (!req.user) {
      return next(new UnauthorizedException("Authentication token is required to access this resource."));
    }
    next();
  });
}

/**
 * Role-Based Access Control middleware: Filters requests by verified JWT role claims.
 */
export function authorizeRoles(...allowedRoles: Array<"author" | "reader">) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new UnauthorizedException("Authentication required."));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ForbiddenException("Forbidden: You do not have permission to perform this action.")
      );
    }

    next();
  };
}
