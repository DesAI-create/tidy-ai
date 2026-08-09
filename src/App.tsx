import { Suspense, lazy } from "react";
import { Loader2 } from "lucide-react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { BottomNav } from "./components/BottomNav";

// Route-level code splitting: each page is only downloaded when a user
// actually navigates to it, instead of one ~940KB bundle shipped upfront
// regardless of which page (if any beyond the landing one) gets visited.
const Index = lazy(() => import("./pages/Index"));
const Auth = lazy(() => import("./pages/Auth"));
const SearchResults = lazy(() => import("./pages/SearchResults"));
const Chat = lazy(() => import("./pages/Chat"));
const QueryExcel = lazy(() => import("./pages/QueryExcel"));
const Documents = lazy(() => import("./pages/Documents"));
const Sources = lazy(() => import("./pages/Sources"));
const SettingsPage = lazy(() => import("./pages/Settings"));
const Guide = lazy(() => import("./pages/Guide"));
const Graph = lazy(() => import("./pages/Graph"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient();

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <Loader2 className="animate-spin text-muted-foreground" size={28} />
    </div>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        {/*
          v7_startTransition wraps route-change state updates in
          React.startTransition. Without it, navigating to (or away from) a
          React.lazy() page while its chunk is still loading can race with
          the Suspense boundary's retry/commit and crash with "Failed to
          execute 'removeChild' on 'Node'" - only surfaced once routes
          started being code-split. This is React Router's own documented
          fix, not a workaround (v7 does this by default).
        */}
        <BrowserRouter future={{ v7_startTransition: true }}>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/auth" element={<Auth />} />
              <Route path="/" element={<ProtectedRoute><Index /></ProtectedRoute>} />
              <Route path="/search" element={<ProtectedRoute><SearchResults /></ProtectedRoute>} />
              <Route path="/chat" element={<ProtectedRoute><Chat /></ProtectedRoute>} />
              <Route path="/chat/:threadId" element={<ProtectedRoute><Chat /></ProtectedRoute>} />
              <Route path="/query-excel" element={<ProtectedRoute><QueryExcel /></ProtectedRoute>} />
              <Route path="/query-excel/:sessionId" element={<ProtectedRoute><QueryExcel /></ProtectedRoute>} />
              <Route path="/documents" element={<ProtectedRoute><Documents /></ProtectedRoute>} />
              <Route path="/sources" element={<ProtectedRoute><Sources /></ProtectedRoute>} />
              <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
              <Route path="/guide" element={<Guide />} />
              <Route path="/graph" element={<ProtectedRoute><Graph /></ProtectedRoute>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          <BottomNav />
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
