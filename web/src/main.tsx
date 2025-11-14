import React from 'react'
import ReactDOM from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './tailwind.css'
import App from './pages/App'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import MeterLookup from './pages/MeterLookup'
import PurchaseSummary from './pages/PurchaseSummary'
import PaymentReturn from './pages/PaymentReturn'
import TokenResult from './pages/TokenResult'
import History from './pages/History'
import Admin from './pages/Admin'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import ErrorFallback from './components/ErrorFallback'
import OrderDetails from './pages/OrderDetails'

const router = createBrowserRouter([
  {
    path: '/', 
    element: <App />,
    errorElement: <ErrorFallback/>, 
    children: [
      { index: true, element: <Login /> },
      { path: 'login', element: <Login /> },
      { path: 'dashboard', element: <Dashboard /> },
      { path: 'register', element: <Register /> },
      { path: 'forgot-password', element: <ForgotPassword /> },
      { path: 'reset-password', element: <ResetPassword /> },
      { path: 'meter-lookup', element: <MeterLookup /> },
      { path: 'purchase-summary', element: <PurchaseSummary /> },
      { path: 'payment-return', element: <PaymentReturn /> },
      { path: 'token-result/:orderId', element: <TokenResult /> },
      { path: 'history', element: <History /> },
      { path: 'admin', element: <Admin /> },
      { path: 'order-details/:orderId', element: <OrderDetails /> }
    ]
  }
])

const qc = new QueryClient()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={qc}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </React.StrictMode>
)
