import { env } from '../../config/env.js';
import { AppError } from '../../shared/errors/AppError.js';
import { registerSchema, loginSchema } from './auth.schema.js';
import * as authService from './auth.service.js';

const REFRESH_COOKIE_NAME = 'refreshToken';

function getRefreshCookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: env.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000,
  };
}

export async function register(req, res) {
  const body = registerSchema.parse(req.body);
  const { user, accessToken, refreshToken } = await authService.registerUser(body);

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());
  res.status(201).json({ success: true, data: { user, accessToken } });
}

export async function login(req, res) {
  const body = loginSchema.parse(req.body);
  const { user, accessToken, refreshToken } = await authService.loginUser(body);

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());
  res.status(200).json({ success: true, data: { user, accessToken } });
}

export async function refresh(req, res) {
  const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
  if (!rawRefreshToken) {
    throw new AppError('Refresh token missing', 401, 'UNAUTHORIZED');
  }

  const { accessToken, refreshToken } = await authService.rotateRefreshToken(rawRefreshToken);

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());
  res.status(200).json({ success: true, data: { accessToken } });
}

export async function logout(req, res) {
  const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
  if (rawRefreshToken) {
    await authService.logoutUser(rawRefreshToken);
  }

  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
  });
  res.status(200).json({ success: true, message: 'Logged out' });
}
