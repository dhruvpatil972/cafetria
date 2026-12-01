import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(message: string, statusCode = 400, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.name = 'AppError';
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      details: err.details,
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: err.errors[0]?.message ?? 'Validation failed',
      details: err.errors,
    });
    return;
  }

  if (err && typeof err === 'object' && 'code' in err) {
    const prismaCode = (err as { code?: string }).code;
    if (prismaCode === 'P2002') {
      res.status(409).json({
        error: 'A duplicate record already exists with that unique identifier.',
      });
      return;
    }
    if (prismaCode === 'P2025') {
      res.status(404).json({ error: 'Requested record was not found.' });
      return;
    }
  }

  console.error('Unhandled backend error:', err);
  res.status(500).json({
    error: 'An unexpected server error occurred. Please try again.',
  });
}
