import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import { router } from "./app/router";
import { LangProvider } from "./shared/i18n";
import { ThemeProvider } from "./shared/theme";
import { startVersionCheck } from "./shared/versionCheck";
import "./styles.css";

startVersionCheck();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <LangProvider>
        <RouterProvider router={router} />
      </LangProvider>
    </ThemeProvider>
  </StrictMode>,
);
