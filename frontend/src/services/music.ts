import { authApi } from './api';
import type { ApiResponse } from '../types/auth';

export interface MusicOption {
  key: string;
  label: string;
  previewUrl?: string;
}

export async function listMusicOptions() {
  const { data } = await authApi.get<ApiResponse<MusicOption[]>>('/music');
  return data.data;
}

export async function getMusicOption(key: string, signal: AbortSignal) {
  const { data } = await authApi.get<ApiResponse<MusicOption>>(`/music/${encodeURIComponent(key)}`, { signal });
  return data.data;
}
