import {
  Outlet,
  RouterProvider,
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { UnitListPage } from './routes/index'
import { UnitEditorPage } from './routes/unit.$unitId'
import { UnitPrintPage } from './routes/unit.$unitId.print'

const rootRoute = createRootRoute({
  component: () => <Outlet />,
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: UnitListPage,
})

const unitRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/unit/$unitId',
  component: UnitEditorPage,
})

const unitPrintRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/unit/$unitId/print',
  component: UnitPrintPage,
})

const printAllRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/print',
  component: UnitPrintPage,
})

const routeTree = rootRoute.addChildren([indexRoute, unitRoute, unitPrintRoute, printAllRoute])

const router = createRouter({ routeTree, history: createHashHistory() })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
