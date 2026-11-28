export type Role = "admin" | "manager";

export interface User {
  id: number;
  username: string;
  role: Role;
}

export interface Session {
  accessToken: string;
  user: User;
}

export interface LoginResponse extends Session {
  tokenType: "Bearer";
  expiresIn: string;
}
