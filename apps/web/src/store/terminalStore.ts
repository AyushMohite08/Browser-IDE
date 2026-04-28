import { create } from 'zustand'
import type { Terminal } from '@xterm/xterm'

interface TerminalStore {
  terminal: Terminal | null
  wcReady: boolean
  setTerminal: (t: Terminal) => void
  setWcReady: (v: boolean) => void
  write: (text: string) => void
}

export const useTerminalStore = create<TerminalStore>((set, get) => ({

  terminal: null,
  wcReady: false,

  setTerminal: (t) => set({ terminal: t }),
  setWcReady: (v) => set({ wcReady: v }),

  write: (text) => {
    get().terminal?.write(text)
  },

}))