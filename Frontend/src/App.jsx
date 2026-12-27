import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext.jsx";
import { ThemeProvider } from "./context/ThemeContext.jsx";
import { BootProvider } from "./context/BootContext.jsx";
import { ErrorBoundary } from "./components/ErrorBoundary.jsx";
import { BootIntro } from "./components/BootIntro.jsx";
import { Navbar } from "./components/Navbar.jsx";
import { HomePage } from "./pages/HomePage.jsx";
import { MatchCentrePage } from "./pages/MatchCentrePage.jsx";
import { LoginPage } from "./pages/LoginPage.jsx";
import { SignupPage } from "./pages/SignupPage.jsx";
import { ProfilePage } from "./pages/ProfilePage.jsx";

function App() {
    return (
        <ErrorBoundary>
            <ThemeProvider>
                <BootProvider>
                    <BrowserRouter>
                        <AuthProvider>
                            <div className="min-h-screen bg-kb-canvas text-kb-ink transition-colors duration-200">
                                <BootIntro />
                                <Navbar />
                                <Routes>
                                    <Route path="/" element={<HomePage />} />
                                    <Route
                                        path="/matches/:id"
                                        element={<MatchCentrePage />}
                                    />
                                    <Route path="/login" element={<LoginPage />} />
                                    <Route path="/signup" element={<SignupPage />} />
                                    <Route path="/profile" element={<ProfilePage />} />
                                    <Route path="*" element={<Navigate to="/" replace />} />
                                </Routes>
                            </div>
                        </AuthProvider>
                    </BrowserRouter>
                </BootProvider>
            </ThemeProvider>
        </ErrorBoundary>
    );
}

export default App;
