import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { BrowserRouter } from "react-router-dom";
import { store } from "./app/store";
import AppRoutes from "./routes/AppRoutes";
import AuthInitializer from "./features/auth/components/AuthInitializer";
import "./index.css";
import { MarketplaceLanguageProvider } from "./features/marketplace/theme/locale";
import SiteShell from "./components/common/SiteShell";
import "./components/common/site.css";
import "./theme/tokens.css";
import "./theme/dark.css";
import "./theme/responsive.css";
import ToastViewport from "./components/notifications/ToastViewport";
import ThemeProvider from "./theme/ThemeProvider";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <AuthInitializer>
          <MarketplaceLanguageProvider>
            <ThemeProvider>
              <SiteShell><AppRoutes /></SiteShell>
              <ToastViewport />
            </ThemeProvider>
          </MarketplaceLanguageProvider>
        </AuthInitializer>
      </BrowserRouter>
    </Provider>
  </StrictMode>
);
