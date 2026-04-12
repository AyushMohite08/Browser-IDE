import { WebContainer } from '@webcontainer/api'

let instance: WebContainer | null = null
let bootPromise: Promise<WebContainer> | null = null

export async function getWebContainer(): Promise<WebContainer> {
  if(instance) return instance

  // If already booting, wait for that same promise — don't boot twice
  if (bootPromise) return bootPromise

  // Otherwise, start the booting process
  bootPromise = WebContainer.boot().then((wc) => {
    instance = wc
    return wc
  })

  return bootPromise
}