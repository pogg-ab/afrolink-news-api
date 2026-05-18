import { z } from "zod";

// Name regex: must contain only alphabets and spaces
const nameRegex = /^[a-zA-Z\s]+$/;

// Strong password regex: min 8 characters, at least 1 uppercase, 1 lowercase, 1 digit, 1 special character
const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^()_\-+=\[\]{}|\\:;'"<>,.?/~`])[A-Za-z\d@$!%*?&#^()_\-+=\[\]{}|\\:;'"<>,.?/~`]{8,}$/;

export const signUpSchema = z.object({
  name: z.string()
    .min(1, "Name is required")
    .regex(nameRegex, "Name must contain only alphabets and spaces"),
  email: z.string()
    .min(1, "Email is required")
    .email("Invalid email format"),
  password: z.string()
    .min(8, "Password must be at least 8 characters long")
    .regex(
      passwordRegex,
      "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character"
    ),
  role: z.enum(["author", "reader"], {
    errorMap: () => ({ message: "Role is mandatory and must be strictly validated as 'author' or 'reader'" }),
  }),
});

export const loginSchema = z.object({
  email: z.string()
    .min(1, "Email is required")
    .email("Invalid email format"),
  password: z.string()
    .min(1, "Password is required"),
});

export const createArticleSchema = z.object({
  title: z.string()
    .min(1, "Title is required")
    .max(150, "Title must be between 1 and 150 characters"),
  content: z.string()
    .min(50, "Content must be at least 50 characters long"),
  category: z.string()
    .min(1, "Category is required"),
  status: z.enum(["Draft", "Published"]).default("Draft"),
});

export const updateArticleSchema = z.object({
  title: z.string()
    .min(1, "Title is required")
    .max(150, "Title must be between 1 and 150 characters")
    .optional(),
  content: z.string()
    .min(50, "Content must be at least 50 characters long")
    .optional(),
  category: z.string()
    .min(1, "Category is required")
    .optional(),
  status: z.enum(["Draft", "Published"]).optional(),
});
