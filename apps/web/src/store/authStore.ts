import { create } from 'zustand'

export interface GoogleUser {
  name: string
  email: string
  picture: string
}

interface AuthStore {
  user: GoogleUser | null
  setUser: (user: GoogleUser | null) => void
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
}))