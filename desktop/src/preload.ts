import { contextBridge } from 'electron'

contextBridge.exposeInMainWorld('hunchbench', { isDesktop: true })
