import axios from 'axios';
import type { ApiError } from '../types/auth';

function size(value: string) {
  return Array.from(value).length;
}

export function validateEmail(value: string) {
  if (!value.trim()) return 'Vui lòng nhập email.';
  if (value.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
    return 'Email chưa đúng định dạng.';
  }
  return '';
}

export function validatePassword(value: string) {
  if (!value) return 'Vui lòng nhập mật khẩu.';
  if (size(value) < 8 || size(value) > 1024) return 'Mật khẩu cần từ 8 đến 1024 ký tự.';
  return '';
}

export function validateName(value: string) {
  const length = size(value.trim());
  return length < 2 || length > 100 ? 'Họ và tên cần từ 2 đến 100 ký tự.' : '';
}

export function authError(error: unknown) {
  if (!axios.isAxiosError<ApiError>(error)) return 'Có lỗi xảy ra. Vui lòng thử lại.';
  if (!error.response) return 'Không thể kết nối. Vui lòng kiểm tra mạng và thử lại.';
  return error.response.data?.error?.message || 'Dịch vụ tạm thời không khả dụng. Vui lòng thử lại.';
}
