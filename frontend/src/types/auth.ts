export interface User {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  role: 'USER' | 'ADMIN';
  status: 'ACTIVE' | 'DISABLED';
  createdAt: string;
  updatedAt: string;
}

export interface Credentials {
  email: string;
  password: string;
}

export interface Registration extends Credentials {
  fullName: string;
}

export interface AccessResult {
  accessToken: string;
  expiresIn: number;
  user: User;
}

export interface ApiResponse<T> { data: T; }
export interface ApiError { error: { code: string; message: string }; }
