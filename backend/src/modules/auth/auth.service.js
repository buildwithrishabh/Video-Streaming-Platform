import bcrypt from "bcryptjs";
import crypto from "node:crypto";

import { User } from "./user.model.js";
import { RefreshToken } from "./refreshToken.model.js";
import { AppError } from "../../shared/errors/AppError.js";
import { env } from "../../config/env.js";

import {
  signAccessToken,
  generateOpaqueToken,
  hashToken,
} from "./token.utils.js";

// ========================================
// TOKEN GENERATION
// ========================================

async function issueTokenPair(user, familyId = crypto.randomUUID()) {
  const accessToken = signAccessToken(user);
  const refreshToken = generateOpaqueToken();

  const expiresAt = new Date(
    Date.now() + env.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000
  );

  // Store only the hashed refresh token in database
  await RefreshToken.create({
    userId: user._id,
    tokenHash: hashToken(refreshToken),
    familyId,
    expiresAt,
  });

  return { accessToken, refreshToken };
}

// ========================================
// USER RESPONSE
// ========================================

function formatUser(user) {
  return {
    id: user._id,
    email: user.email,
    username: user.username,
    role: user.role,
  };
}

// ========================================
// REGISTER
// ========================================

export async function registerUser({ email, username, password }) {
  // Check whether email or username already exists
  const existingUser = await User.findOne({
    $or: [{ email }, { username }],
  });

  if (existingUser) {
    throw new AppError(
      "Email or username already in use",
      409,
      "CONFLICT"
    );
  }

  // Hash password before storing
  const passwordHash = await bcrypt.hash(password, 12);

  const user = await User.create({
    email,
    username,
    passwordHash,
  });

  // Generate access and refresh tokens
  const tokens = await issueTokenPair(user);

  return {
    user: formatUser(user),
    ...tokens,
  };
}

// ========================================
// LOGIN
// ========================================

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email });

  if (!user) {
    throw new AppError("Invalid credentials", 401, "UNAUTHORIZED");
  }

  // Compare password with stored hash
  const isPasswordValid = await bcrypt.compare(
    password,
    user.passwordHash
  );

  if (!isPasswordValid) {
    throw new AppError("Invalid credentials", 401, "UNAUTHORIZED");
  }

  // Generate tokens after successful authentication
  const tokens = await issueTokenPair(user);

  return {
    user: formatUser(user),
    ...tokens,
  };
}

// ========================================
// REFRESH TOKEN ROTATION
// ========================================

export async function rotateRefreshToken(rawRefreshToken) {
  const tokenHash = hashToken(rawRefreshToken);

  const existingToken = await RefreshToken.findOne({ tokenHash });

  // Check whether token exists and is expired
  if (
    !existingToken ||
    existingToken.expiresAt < new Date()
  ) {
    throw new AppError(
      "Invalid or expired refresh token",
      401,
      "UNAUTHORIZED"
    );
  }

  // Detect reuse of an already revoked token
  if (existingToken.isRevoked) {
    await RefreshToken.updateMany(
      { familyId: existingToken.familyId },
      { $set: { isRevoked: true } }
    );

    throw new AppError(
      "Token reuse detected. Session revoked.",
      401,
      "TOKEN_REUSE"
    );
  }

  // Revoke the current token
  existingToken.isRevoked = true;
  await existingToken.save();

  // Fetch user associated with the token
  const user = await User.findById(existingToken.userId);

  if (!user) {
    throw new AppError(
      "User no longer exists",
      401,
      "UNAUTHORIZED"
    );
  }

  // Issue new tokens within the same token family
  return issueTokenPair(user, existingToken.familyId);
}

// ========================================
// LOGOUT
// ========================================

export async function logoutUser(rawRefreshToken) {
  const tokenHash = hashToken(rawRefreshToken);

  const token = await RefreshToken.findOne({ tokenHash });

  if (!token) return;

  // Revoke every token belonging to this session family
  await RefreshToken.updateMany(
    { familyId: token.familyId },
    { $set: { isRevoked: true } }
  );
}