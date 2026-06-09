export type UserResponse = {
  id: string;
  email: string;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateUserRecord = {
  email: string;
  passwordHash: string;
};
