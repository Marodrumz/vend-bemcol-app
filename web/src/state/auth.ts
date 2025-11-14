import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

type State = {
  accessToken: string | null
  refreshToken: string | null
  userEmail: string | null
}
type Actions = {
  setTokens: (a: string, r: string) => void
  setUserEmail: (e: string | null) => void
  logout: () => void
}
type Store = State & Actions

export const useAuthStore = create<Store>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      userEmail: null,
      setTokens: (a, r) => set({ accessToken: a, refreshToken: r }),
      setUserEmail: (e) => set({ userEmail: e }),
      logout: () => set({ accessToken: null, refreshToken: null, userEmail: null }),
    }),
    {
      name: 'auth', // localStorage key
      storage: createJSONStorage(() => localStorage),
      version: 1,
    },
  ),
)
