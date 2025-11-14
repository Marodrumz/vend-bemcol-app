// web/src/lib/api.ts
import axios from 'axios'
import { useAuthStore } from '../state/auth'

const api = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL })

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export async function refreshToken() {
  const refresh = useAuthStore.getState().refreshToken
  if (!refresh) throw new Error('No refresh token')
  const res = await axios.post(`${import.meta.env.VITE_API_BASE_URL}/auth/refresh`, { refreshToken: refresh })
  useAuthStore.getState().setTokens(res.data.accessToken, refresh)
}

api.interceptors.response.use(undefined, async (error) => {
  if (error.response && error.response.status === 401) {
    try {
      await refreshToken()
      error.config.headers.Authorization = `Bearer ${useAuthStore.getState().accessToken}`
      return api.request(error.config)
    } catch (_) {
      useAuthStore.getState().logout()
      window.location.href = '/login'
    }
  }
  return Promise.reject(error)
})

// web/src/lib/api.ts (example)
export async function createOrder(payload: {
  brandCode: 'HEXING' | 'STRON';
  meterNo: string;
  amount: number;
  customer?: { customerName: string; address?: string };
}) {
  const { data } = await api.post('/orders/create', payload);
  return data as { id: string; amount: number; fees: number; charges: number; total: number };
}

export async function creditMeter(orderId: string) {
  const { data } = await api.post('/vending/credit', { orderId });
  return data as { ok: boolean };
}

export default api
