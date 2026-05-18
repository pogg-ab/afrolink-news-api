import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { prisma } from "../config/db";
import { signUpSchema, loginSchema } from "../utils/validation";
import { ConflictException, UnauthorizedException } from "../utils/customErrors";
import { Role } from "@prisma/client";

const JWT_SECRET = process.env.JWT_SECRET || "super_secret_afrolink_news_jwt_token_key_2026";

export class AuthService {
  /**
   * Registers a new user.
   */
  async signUp(rawData: any) {
    // Validate request body
    const validatedData = signUpSchema.parse(rawData);

    // Check if email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: validatedData.email },
    });

    if (existingUser) {
      throw new ConflictException("Conflict Error", ["Email address is already in use."]);
    }

    // Salt and hash the password
    const passwordHash = await bcrypt.hash(validatedData.password, 10);

    // Create user in DB
    const user = await prisma.user.create({
      data: {
        name: validatedData.name,
        email: validatedData.email,
        password: passwordHash,
        role: validatedData.role as Role,
      },
    });

    // Exclude password from return payload
    const { password, ...userWithoutPassword } = user;
    return userWithoutPassword;
  }

  /**
   * Log in user and generate JWT.
   */
  async login(rawData: any) {
    // Validate request body
    const validatedData = loginSchema.parse(rawData);

    // Retrieve user by email
    const user = await prisma.user.findUnique({
      where: { email: validatedData.email },
    });

    if (!user) {
      throw new UnauthorizedException("Invalid email or password.");
    }

    // Verify hashed password
    const isPasswordValid = await bcrypt.compare(validatedData.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException("Invalid email or password.");
    }

    // Generate JWT token with sub and role claims
    const token = jwt.sign(
      {
        sub: user.id,
        role: user.role,
      },
      JWT_SECRET,
      { expiresIn: "24h" }
    );

    const { password, ...userWithoutPassword } = user;
    return {
      user: userWithoutPassword,
      token,
    };
  }
}
