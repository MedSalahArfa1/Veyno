import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Toaster } from "react-hot-toast";
import { RouterProvider } from "react-router-dom";
import { restoreSession } from "@/hooks/useAuth";
import { router } from "@/router";
import "./index.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: true,
      // Do not retry client errors (403, 404...): they will not fix themselves.
      retry: (failures, error) =>
        failures < 2 && !(isAxiosError(error) && error.response && error.response.status < 500),
    },
  },
});

// Restore the session from the refresh cookie once, before routes decide where to go.
void restoreSession();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster
        position="top-right"
        toastOptions={{
          className: "!rounded-xl !border !border-line !text-ink !shadow-lg",
          style: { fontFamily: '"Public Sans", system-ui, sans-serif', maxWidth: 420 },
        }}
      />
    </QueryClientProvider>
  </StrictMode>,
);
