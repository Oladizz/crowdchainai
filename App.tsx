import React, { useState, useEffect, Suspense, lazy } from 'react';
import { HashRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import ErrorBoundary from './components/ErrorBoundary';
import RouteLoader from './components/RouteLoader';

// Lazy-load pages for route-based code splitting
const ExplorePage = lazy(() => import('./pages/ExplorePage'));
const ProjectDetailPage = lazy(() => import('./pages/ProjectDetailPage'));
const DaoPage = lazy(() => import('./pages/DaoPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const CreateProjectPage = lazy(() => import('./pages/CreateProjectPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const WaitlistPage = lazy(() => import('./pages/WaitlistPage'));
const PublicProfilePage = lazy(() => import('./pages/PublicProfilePage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const BugReportPage = lazy(() => import('./pages/BugReportPage'));
const LandingPage = lazy(() => import('./pages/LandingPage'));

// Eager-load critical components (header, layout)
import Header from './components/Header';
import BottomNavBar from './components/BottomNavBar';
import UserGuide from './components/UserGuide';
import GuideButton from './components/GuideButton';
import { guideConfig } from './guideConfig';
import Sidebar from './components/Sidebar';
import ToastContainer from './components/ToastContainer';
import Footer from './components/Footer';
import AdminRoute from './components/AdminRoute';
import LoginModal from './components/LoginModal';
import GetStartedModal from './components/GetStartedModal';
import AiChatbot from './components/AiChatbot';
import LandingRedirect from './components/LandingRedirect';

const MainLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const location = useLocation();
    const [activeGuide, setActiveGuide] = useState<string | null>(null);
    const isDashboardPage = location.pathname === '/dashboard';

    const pathParts = location.pathname.split('/');
    let guideKey = pathParts[1] || 'home';
    if (pathParts[1] === 'project') {
        guideKey = 'project';
    } else if (pathParts[1] === 'home') {
        guideKey = 'home';
    }


    useEffect(() => {
        const hasViewed = localStorage.getItem(`guide_${guideKey}_viewed`);
        if (!hasViewed && guideConfig[guideKey]) {
            const timer = setTimeout(() => setActiveGuide(guideKey), 500);
            return () => clearTimeout(timer);
        }
    }, [guideKey]);

    const startGuide = (key?: string) => {
        const keyToUse = key || guideKey;
        if(guideConfig[keyToUse]){
            localStorage.removeItem(`guide_${keyToUse}_viewed`);
            setActiveGuide(keyToUse);
        }
    }

    const closeGuide = () => {
        setActiveGuide(null);
    }
    
    useEffect(() => {
        const handleStartGuide = (event: CustomEvent) => {
            startGuide(event.detail);
        };
        
        window.addEventListener('start-guide', handleStartGuide as EventListener);
        
        return () => {
            window.removeEventListener('start-guide', handleStartGuide as EventListener);
        }
    }, [guideKey]);


    return (
        <div className="flex min-h-screen font-sans text-gray-800 dark:text-white transition-colors duration-300 relative isolate">
            {/* Background and Glow effect */}
            <div className="absolute inset-0 -z-10 h-full w-full bg-white dark:bg-brand-bg" />
            <div className="fixed top-0 left-0 -z-10 h-screen w-screen bg-transparent bg-[radial-gradient(circle_800px_at_50%_200px,#00bfff10,transparent)] dark:bg-[radial-gradient(circle_800px_at_50%_200px,#00bfff20,transparent)]" />
            
            <Sidebar />
            <div className="flex-1 flex flex-col md:pl-64">
                <main className="flex-grow w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 pb-20 md:pb-6">
                    {children}
                </main>
                {isDashboardPage && <Footer />}
            </div>
            <BottomNavBar />
            <ToastContainer />
            {activeGuide && guideConfig[activeGuide] && (
                <UserGuide 
                    steps={guideConfig[activeGuide]} 
                    guideKey={activeGuide}
                    onClose={closeGuide} 
                />
            )}
            <GuideButton onClick={() => startGuide()} />
            <AiChatbot />
        </div>
    );
};


const App: React.FC = () => {
    return (
        <ErrorBoundary>
            <AppProvider>
                <HashRouter>
                                    <Header />
                                    <Routes>
                                        <Route path="/" element={<LandingRedirect />} />
                                        <Route path="/*" element={
                                            <MainLayout>
                                                <Routes>
                                                    <Route path="/home" element={<Suspense fallback={<RouteLoader />}><ExplorePage /></Suspense>} />
                                                    <Route path="/explore" element={<Suspense fallback={<RouteLoader />}><ExplorePage /></Suspense>} />
                                                    <Route path="/project/:id" element={<Suspense fallback={<RouteLoader />}><ProjectDetailPage /></Suspense>} />
                                                    <Route path="/dao" element={<Suspense fallback={<RouteLoader />}><DaoPage /></Suspense>} />
                                                    <Route path="/dashboard" element={<Suspense fallback={<RouteLoader />}><DashboardPage /></Suspense>} />
                                                    <Route path="/create" element={<Suspense fallback={<RouteLoader />}><CreateProjectPage /></Suspense>} />
                                                    <Route path="/about" element={<Suspense fallback={<RouteLoader />}><AboutPage /></Suspense>} />
                                                    <Route path="/contact" element={<Suspense fallback={<RouteLoader />}><ContactPage /></Suspense>} />
                                                    <Route path="/waitlist" element={<Suspense fallback={<RouteLoader />}><WaitlistPage /></Suspense>} />
                                                    <Route path="/report-bug" element={<Suspense fallback={<RouteLoader />}><BugReportPage /></Suspense>} />
                                                    <Route path="/admin" element={<AdminRoute><Suspense fallback={<RouteLoader />}><AdminPage /></Suspense></AdminRoute>} />
                                                    <Route path="/profile/:walletAddress" element={<Suspense fallback={<RouteLoader />}><PublicProfilePage /></Suspense>} />
                                                </Routes>
                                            </MainLayout>
                                        } />
                                    </Routes>
                    <GetStartedModal />
                    <LoginModal />
                </HashRouter>
            </AppProvider>
        </ErrorBoundary>
    );
};

// FIX: Add default export to resolve "no default export" error in index.tsx.
export default App;