import { privateApi } from './api';
import type { ApiResponse, User } from '../types/auth';

export type AdminUser = Pick<User, 'id' | 'email' | 'fullName' | 'role' | 'status' | 'createdAt'>;

export interface MusicTrack {
  key: string;
  label: string;
  enabled: boolean;
  sizeBytes: number;
  mimeType: string;
  createdAt: string;
  previewUrl?: string;
}

export async function listUsers(search: string, status: string, limit: number, offset: number) {
  const { data } = await privateApi.get<ApiResponse<{ items: AdminUser[]; total: number }>>('/admin/users', {
    params: { search: search || undefined, status: status || undefined, limit, offset },
  });
  return data.data;
}

export async function setUserStatus(id: string, status: AdminUser['status']) {
  const { data } = await privateApi.patch<ApiResponse<AdminUser>>('/admin/users/' + encodeURIComponent(id) + '/status', { status });
  return data.data;
}

export async function listMusic() {
  const { data } = await privateApi.get<ApiResponse<{ items: MusicTrack[]; maxBytes: number }>>('/admin/music');
  return data.data;
}

export async function uploadMusic(label: string, file: File) {
  const form = new FormData();
  form.append('label', label);
  form.append('file', file);
  const { data } = await privateApi.post<ApiResponse<MusicTrack>>('/admin/music', form, { timeout: 35_000 });
  return data.data;
}

export async function updateMusic(key: string, changes: Partial<Pick<MusicTrack, 'label' | 'enabled'>>) {
  const { data } = await privateApi.patch<ApiResponse<MusicTrack>>('/admin/music/' + encodeURIComponent(key), changes);
  return data.data;
}
