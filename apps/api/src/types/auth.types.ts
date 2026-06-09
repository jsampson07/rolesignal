import type { UserResponse } from "./user.types.js";

export type RegisterInput = {
  email: string;
  password: string;
};

export type LoginInput = {
  email: string;
  password: string;
};

export type AuthMeResponse = {
  user: UserResponse | null;
};
