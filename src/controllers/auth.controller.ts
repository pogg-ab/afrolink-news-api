import { Request, Response, NextFunction } from "express";
import { AuthService } from "../services/auth.service";
import { createBaseResponse } from "../utils/response";

const authService = new AuthService();

export async function signUpHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await authService.signUp(req.body);
    res.status(201).json(
      createBaseResponse(true, "User registered successfully.", user)
    );
  } catch (err) {
    next(err);
  }
}

export async function loginHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await authService.login(req.body);
    res.status(200).json(
      createBaseResponse(true, "Login successful.", result)
    );
  } catch (err) {
    next(err);
  }
}
