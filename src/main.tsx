import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "next-themes";

import "./index.css";
import App from "./App.tsx";
import { Toaster } from "@/components/ui/sonner";
import { trackInputModality } from "@/lib/input-modality";

trackInputModality();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* The inline script next-themes renders never runs in a client-only
        app (index.html sets the class before paint instead), so mark it as
        data to keep React from warning about it. */}
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      scriptProps={{ type: "application/json" }}
    >
      <App />
      {/* Lifted above the phone tab bar so toasts never cover it. */}
      <Toaster position="bottom-right" mobileOffset={{ bottom: 84 }} closeButton />
    </ThemeProvider>
  </StrictMode>,
);
