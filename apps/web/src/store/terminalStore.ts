import { create } from 'zustand'

interface TerminalStore {
  lines: string[]
  addLine: (line: string) => void
  clear: () => void
}

export const useTerminalStore = create<TerminalStore>((set) => ({
  lines: [],
  addLine: (line) => set((state) => ({ lines: [...state.lines, line] })),
  clear: () => set({ lines: [] }),
}))