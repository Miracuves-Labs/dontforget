import { Request } from 'express';

/**
 * JWT payload attached to authenticated requests by {@link JwtAuthGuard}.
 * Mirrors the payload signed in `AuthService.createSession`.
 */
export interface JwtPayload {
  sub: string;
  email: string;
}

/**
 * Express request with the decoded JWT payload attached at `req.user`.
 * Use this in place of `@Request() req: any` on guarded controller methods.
 */
export interface AuthenticatedRequest extends Request {
  user: JwtPayload;
}
