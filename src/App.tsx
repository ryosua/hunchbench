import { Box, CssBaseline } from '@mui/material'
import { ThemeProvider } from '@mui/material/styles'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import IdeaPage from './components/IdeaPage'
import { ideaPath } from './routing/paths'
import theme from './theme/theme'

const LegacyCanvasRedirect = () => {
  const { canvasId = '', '*': rest = '' } = useParams()
  const { search } = useLocation()
  const tabPath = rest ? `/${rest}` : ''
  return <Navigate to={`${ideaPath(canvasId)}${tabPath}${search}`} replace />
}

const App = () => (
  <ThemeProvider theme={theme}>
    <CssBaseline />
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Routes>
        <Route path="/ideas/:ideaId/*" element={<IdeaPage />} />
        <Route path="/canvases/:canvasId/*" element={<LegacyCanvasRedirect />} />
        <Route path="*" element={<IdeaPage />} />
      </Routes>
    </Box>
  </ThemeProvider>
)

export default App
