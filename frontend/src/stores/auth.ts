import axios from 'axios';
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { authApi, privateApi } from '../services/api';
import type { AccessResult, ApiResponse, Credentials, Registration, User } from '../types/auth';

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null);
  const accessToken = ref<string | null>(null);
  const ready = ref(false);
  const restoreFailed = ref(false);
  const authenticated = computed(() => Boolean(user.value && accessToken.value));
  let refreshTask: Promise<string | null> | null = null;
  let signOutPending = false;

  function setSession(session: AccessResult) {
    accessToken.value = session.accessToken;
    user.value = session.user;
    restoreFailed.value = false;
    return session.accessToken;
  }

  function clearSession() {
    accessToken.value = null;
    user.value = null;
  }

  async function requestRefresh() {
    const { data } = await authApi.post<ApiResponse<AccessResult>>('/auth/refresh');
    return setSession(data.data);
  }

  function refresh() {
    if (signOutPending) return Promise.resolve(null);
    refreshTask ??= Promise.resolve().then(async () => {
      if (typeof navigator !== 'undefined' && navigator.locks) {
        return await navigator.locks.request('thiep-auth-cookie', requestRefresh);
      }
      return requestRefresh();
    }).catch((error: unknown) => {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        clearSession();
        return null;
      }
      throw error;
    }).finally(() => { refreshTask = null; });
    return refreshTask;
  }

  async function restore() {
    if (ready.value) return;
    try {
      await refresh();
    } catch {
      restoreFailed.value = true;
    } finally {
      ready.value = true;
    }
  }

  async function login(input: Credentials) {
    const { data } = await authApi.post<ApiResponse<AccessResult>>('/auth/login', input);
    setSession(data.data);
  }

  async function register(input: Registration) {
    await authApi.post<ApiResponse<User>>('/auth/register', input);
  }

  async function loadProfile() {
    const { data } = await privateApi.get<ApiResponse<User>>('/users/me');
    user.value = data.data;
  }

  async function logout() {
    signOutPending = true;
    try {
      await refreshTask?.catch(() => undefined);
      const revoke = () => authApi.post('/auth/logout');
      if (typeof navigator !== 'undefined' && navigator.locks) {
        await navigator.locks.request('thiep-auth-cookie', revoke);
      } else {
        await revoke();
      }
      clearSession();
    } finally {
      signOutPending = false;
    }
  }

  return { user, accessToken, ready, restoreFailed, authenticated, login, register, refresh, restore, loadProfile, logout };
});
