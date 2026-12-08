import { app, dialog, Menu, shell, type MenuItemConstructorOptions } from 'electron'
import { windowIcon } from './paths'

export type MenuActions = {
  backUp: () => void
  restore: () => void
  openSettings: () => void
  showDataFolder: () => void
}

const WEBSITE = 'https://hunchbench.com/'
const ISSUES = 'https://github.com/ryosua/hunchbench/issues'

export const showAbout = () => {
  if (process.platform === 'darwin') {
    app.showAboutPanel()
    return
  }
  dialog.showMessageBox({
    type: 'info',
    title: 'About Hunchbench',
    icon: windowIcon(),
    message: `Hunchbench ${app.getVersion()}`,
    detail: `A workbench for startup ideas.\n\nElectron ${process.versions.electron}\nMIT License\n${WEBSITE}`,
  })
}

export const configureAboutPanel = () =>
  app.setAboutPanelOptions({
    applicationName: 'Hunchbench',
    applicationVersion: app.getVersion(),
    version: `Electron ${process.versions.electron}`,
    copyright: 'MIT License',
    website: WEBSITE,
  })

export const buildMenu = (actions: MenuActions) => {
  const isMac = process.platform === 'darwin'
  const settings: MenuItemConstructorOptions = {
    label: isMac ? 'Settings…' : 'Settings',
    accelerator: 'CmdOrCtrl+,',
    click: actions.openSettings,
  }
  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { label: 'About Hunchbench', click: showAbout },
              { type: 'separator' },
              settings,
              { type: 'separator' },
              { role: 'services' },
              { type: 'separator' },
              { role: 'hide' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit' },
            ] satisfies MenuItemConstructorOptions[],
          },
        ]
      : []),
    {
      label: 'File',
      submenu: [
        { label: 'Back Up Database…', click: actions.backUp },
        { label: 'Restore from Backup…', click: actions.restore },
        { label: 'Show Data Folder', click: actions.showDataFolder },
        ...(isMac ? [] : [{ type: 'separator' as const }, settings]),
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    { role: 'editMenu' },
    { role: 'viewMenu' },
    { role: 'windowMenu' },
    {
      role: 'help',
      submenu: [
        ...(isMac ? [] : [{ label: 'About Hunchbench', click: showAbout }]),
        { label: 'Hunchbench Website', click: () => shell.openExternal(WEBSITE) },
        { label: 'Report a Problem', click: () => shell.openExternal(ISSUES) },
      ],
    },
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}
