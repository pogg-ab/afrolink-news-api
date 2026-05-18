import { Request, Response, NextFunction } from "express";
import { HttpException } from "../utils/customErrors";
import { createBaseResponse } from "../utils/response";
import { ZodError } from "zod";

export function errorHandler(
  err: any,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  try {
    // Log the error internally
    console.log("ERRORHANDLER CALLED:", err.message || String(err));
    console.error(`[Error] ${req.method} ${req.url}: ${err.stack || err.message || String(err)}`);

    let status = 500;
    let message = "Internal Server Error";
    let errors: string[] = ["An unexpected error occurred."];

    // 1. Handle our custom HttpExceptions
    if (err instanceof HttpException) {
      status = err.status;
      message = err.message;
      errors = err.errors;
    }
    // 2. Handle Zod validation errors
    else if (err instanceof ZodError || err.name === "ZodError" || (err.issues && Array.isArray(err.issues))) {
      status = 400;
      message = "Validation Error";
      const issues = err.issues || err.errors || [];
      errors = issues.map((e: any) => `${e.path && e.path.length > 0 ? e.path.join(".") : "field"}: ${e.message}`);
    }
    // 3. Handle general database/Prisma errors
    else if (err.code && typeof err.code === "string" && err.code.startsWith("P")) {
      // Prisma unique constraint violation (e.g., duplicate email)
      if (err.code === "P2002") {
        status = 409;
        message = "Conflict Error";
        const targetFields = err.meta?.target || [];
        errors = [`A record with this ${targetFields.join(", ")} already exists.`];
      } else {
        status = 400;
        message = "Database Query Error";
        errors = [err.message || "A database constraint was violated."];
      }
    }
    // 4. Handle other native/standard errors
    else if (err instanceof Error) {
      // Only reveal standard error message, never stack trace in production
      message = err.message;
      errors = [err.message];
    }

    // Final structured response matching PascalCase requirements
    res.status(status).json(
      createBaseResponse(false, message, null, errors)
    );
  } catch (catchErr: any) {
    console.log("ERRORHANDLER CRASHED WITH:", catchErr.stack || catchErr);
    res.status(500).json({
      Success: false,
      Message: "Handler Crashed",
      Errors: [catchErr.message],
    });
  }
}
