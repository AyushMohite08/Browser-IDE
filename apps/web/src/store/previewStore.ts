import { create } from 'zustand'

interface PreviewStore {
  url: string | null
  status: 'idle' | 'installing' | 'starting' | 'ready' | 'error'
  setUrl: (url: string) => void
  setStatus: (status: PreviewStore['status']) => void
}

export const usePreviewStore = create<PreviewStore>((set) => ({
  url: null,
  status: 'idle',
  setUrl: (url) => set({ url }),
  setStatus: (status) => set({ status }),
}))