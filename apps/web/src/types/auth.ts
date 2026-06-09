export type User = {
  id: string;
  email: string;
  isAdmin: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AuthMeResponse = {
  user: User | null;
};

export type AuthUserResponse = {
  user: User;
};

export type AuthErrorResponse = {
  error: string;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type RegisterRequest = {
  email: string;
  password: string;
};
