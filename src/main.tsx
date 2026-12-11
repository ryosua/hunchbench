import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { RouterProvider, createBrowserRouter } from 'react-router-dom'
import { ApolloClient, InMemoryCache } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { store } from './redux/store'
import App from './App.tsx'
import { createHttpLink } from './graphql/link'
import '@fontsource-variable/figtree'
import './index.css'

const apiUrl = import.meta.env.VITE_API_URL || '/graphql'

const client = new ApolloClient({
  link: createHttpLink(apiUrl),
  cache: new InMemoryCache(),
  defaultOptions: {
    watchQuery: { notifyOnNetworkStatusChange: false },
  },
})

const router = createBrowserRouter([{ path: '*', element: <App /> }])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ApolloProvider client={client}>
      <Provider store={store}>
        <RouterProvider router={router} />
      </Provider>
    </ApolloProvider>
  </StrictMode>
)
