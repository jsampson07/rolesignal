import jwt, { type SignOptions } from "jsonwebtoken";

const DEFAULT_EXPIRES_IN = "7d";

export type AuthTokenPayload = {
  sub: string;
};

function readJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();

  if (secret === undefined || secret.length === 0) {
    throw new Error(
      "JWT_SECRET is required for auth token signing and verification",
    );
  }

  return secret;
}

function readExpiresIn(): string {
  const expiresIn = process.env.JWT_EXPIRES_IN?.trim();
  return expiresIn !== undefined && expiresIn.length > 0
    ? expiresIn
    : DEFAULT_EXPIRES_IN;
}

export function signAuthToken(userId: string): string {
  const options: SignOptions = {
    expiresIn: readExpiresIn() as SignOptions["expiresIn"],
  };

  return jwt.sign({ sub: userId }, readJwtSecret(), options);
}

export function verifyAuthToken(token: string): AuthTokenPayload | null {
  try {
    const payload = jwt.verify(token, readJwtSecret());

    if (payload === null || typeof payload !== "object") {
      return null;
    }

    const subject = (payload as { sub?: unknown }).sub;
    if (typeof subject !== "string" || subject.length === 0) {
      return null;
    }

    return { sub: subject };
  } catch {
    return null;
  }
}
