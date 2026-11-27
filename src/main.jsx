// src/main.jsx

import ReactDOM from "react-dom/client"
import { lazy, Suspense } from "react"
import { createBrowserRouter, RouterProvider } from "react-router-dom"

import "./index.css"

import App from "./App.jsx"
import Home from "./pages/Home.jsx"
import Error from "./pages/Error.jsx"
import About from "./pages/About.jsx"
import Contact from "./pages/Contact.jsx"

const ShipLab = import.meta.env.DEV
  ? lazy(() => import("./pages/ShipLab.jsx"))
  : null

const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    errorElement: <Error />,

    children: [
      { index: true, element: <Home /> },
      { path: "about", element: <About /> },
      { path: "contact", element: <Contact /> },

      ...(import.meta.env.DEV
        ? [
          {
            path: "ship-lab",
            element: (
              <Suspense fallback={null}>
                <ShipLab />
              </Suspense>
            ),
          },
        ]
        : []),
    ],
  },
])

ReactDOM.createRoot(document.getElementById("root")).render(
  <RouterProvider router={router} />
)