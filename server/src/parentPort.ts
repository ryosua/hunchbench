type ParentPort = {
  postMessage: (message: unknown) => void
  on: (event: 'message', listener: (event: { data: unknown }) => void) => void
}

export const parentPort = (process as unknown as { parentPort?: ParentPort }).parentPort
