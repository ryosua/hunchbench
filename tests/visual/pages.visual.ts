import { screenshotPages } from 'visual-regression-workflow'

screenshotPages([
  { name: 'idea-canvas', path: '/' },
  { name: 'test-cards', path: '/ideas/default-idea/test-cards' },
  { name: 'dashboard', path: '/ideas/default-idea/dashboard' },
  { name: 'validation', path: '/ideas/default-idea/validation' },
  { name: 'settings', path: '/settings' },
])
