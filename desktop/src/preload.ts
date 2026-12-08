import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('hunchbench', {
  claudeDesktop: {
    status: () => ipcRenderer.invoke('claude:status'),
    connect: () => ipcRenderer.invoke('claude:connect'),
  },
  database: {
    backUp: () => ipcRenderer.invoke('db:backup'),
    restore: () => ipcRenderer.invoke('db:restore'),
  },
})
