import request from "supertest";
import app from "../src/app";
import { prisma } from "../src/config/db";
import bcrypt from "bcrypt";

// Mock the Prisma DB Client
jest.mock("../src/config/db", () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  },
}));

describe("Authentication Endpoint Tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("POST /signup", () => {
    it("should successfully register an author user when payload is valid", async () => {
      const mockUserData = {
        name: "Abel Legesse",
        email: "abel@afrolink.com",
        password: "Password123!",
        role: "author",
      };

      // Mock database findUnique (no duplicates) and create
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.user.create as jest.Mock).mockResolvedValue({
        id: "mocked-uuid-1234",
        name: mockUserData.name,
        email: mockUserData.email,
        role: mockUserData.role,
      });

      const res = await request(app)
        .post("/signup")
        .send(mockUserData);

      expect(res.status).toBe(201);
      expect(res.body.Success).toBe(true);
      expect(res.body.Message).toContain("registered successfully");
      expect(res.body.Object).toHaveProperty("id", "mocked-uuid-1234");
      expect(res.body.Object).not.toHaveProperty("password");
      expect(prisma.user.create).toHaveBeenCalled();
    });

    it("should fail registration with 400 Bad Request if name has special characters", async () => {
      const invalidData = {
        name: "Abel123!", // Invalid
        email: "abel@afrolink.com",
        password: "Password123!",
        role: "author",
      };

      const res = await request(app)
        .post("/signup")
        .send(invalidData);

      expect(res.status).toBe(400);
      expect(res.body.Success).toBe(false);
      expect(res.body.Errors).toBeDefined();
      expect(res.body.Errors[0]).toContain("Name must contain only alphabets and spaces");
    });

    it("should fail registration with 400 Bad Request if password is weak", async () => {
      const invalidData = {
        name: "Abel Legesse",
        email: "abel@afrolink.com",
        password: "weakpassword", // Invalid (no numbers, caps, or symbols, length >= 8)
        role: "author",
      };

      const res = await request(app)
        .post("/signup")
        .send(invalidData);

      expect(res.status).toBe(400);
      expect(res.body.Success).toBe(false);
      expect(res.body.Errors[0]).toContain("Password must contain at least one uppercase letter");
    });

    it("should fail registration with 409 Conflict if email is already in use", async () => {
      const duplicateData = {
        name: "Abel Legesse",
        email: "existing@afrolink.com",
        password: "Password123!",
        role: "author",
      };

      // Mock database finding an existing user
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: "existing-uuid",
        email: duplicateData.email,
      });

      const res = await request(app)
        .post("/signup")
        .send(duplicateData);

      expect(res.status).toBe(409);
      expect(res.body.Success).toBe(false);
      expect(res.body.Message).toContain("Conflict Error");
      expect(res.body.Errors[0]).toContain("Email address is already in use");
    });
  });

  describe("POST /login", () => {
    it("should successfully log in and return a JWT when credentials are valid", async () => {
      const credentials = {
        email: "abel@afrolink.com",
        password: "Password123!",
      };

      const hashedPassword = await bcrypt.hash(credentials.password, 10);

      // Mock finding the user with hashed password matching
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: "mocked-uuid-1234",
        name: "Abel Legesse",
        email: credentials.email,
        password: hashedPassword,
        role: "author",
      });

      const res = await request(app)
        .post("/login")
        .send(credentials);

      expect(res.status).toBe(200);
      expect(res.body.Success).toBe(true);
      expect(res.body.Object).toHaveProperty("token");
      expect(res.body.Object.user).toHaveProperty("id", "mocked-uuid-1234");
      expect(res.body.Object.user).not.toHaveProperty("password");
    });

    it("should fail login with 401 Unauthorized if credentials do not match", async () => {
      const credentials = {
        email: "abel@afrolink.com",
        password: "WrongPassword!",
      };

      const realPasswordHash = await bcrypt.hash("Password123!", 10);

      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: "mocked-uuid-1234",
        name: "Abel Legesse",
        email: credentials.email,
        password: realPasswordHash,
        role: "author",
      });

      const res = await request(app)
        .post("/login")
        .send(credentials);

      expect(res.status).toBe(401);
      expect(res.body.Success).toBe(false);
      expect(res.body.Errors[0]).toContain("Invalid email or password");
    });
  });
});
