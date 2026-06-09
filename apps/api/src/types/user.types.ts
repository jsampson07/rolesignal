export type UserResponse = {
  id: string;
  email: string;
  isAdmin: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateUserRecord = {
  email: string;
  passwordHash: string;
};
