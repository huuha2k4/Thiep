import { privateApi } from './api';
import type { ApiResponse, User } from '../types/auth';

export interface UpdateProfileInput {
  fullName?: string;
  email?: string;
  currentPassword?: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export async function updateProfile(input: UpdateProfileInput): Promise<User> {
  const { data } = await privateApi.patch<ApiResponse<User>>('/users/me', input);
  return data.data;
}

export async function uploadAvatar(file: File): Promise<User> {
  const form = new FormData();
  form.append('file', file);
  const { data } = await privateApi.post<ApiResponse<User>>('/users/me/avatar', form);
  return data.data;
}

export async function changePassword(input: ChangePasswordInput): Promise<{ reauthenticate: boolean }> {
  const { data } = await privateApi.patch<ApiResponse<{ reauthenticate: boolean }>>('/users/me/password', input);
  return data.data;
}
