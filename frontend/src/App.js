import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth }     from './contexts/AuthContext';
import { DatasetProvider }            from './contexts/DatasetContext';

import LoginPage           from './pages/LoginPage';
import SignupPage          from './pages/SignupPage';
import DashboardPage       from './pages/DashboardPage';
import UploadPage          from './pages/UploadPage';
import SentimentPage       from './pages/SentimentPage';
import TopicsPage          from './pages/TopicsPage';
import CsiPage             from './pages/CsiPage';
import ChurnPage           from './pages/ChurnPage';
import RecommendationsPage from './pages/RecommendationsPage';
import AdminPage           from './pages/AdminPage';

function Guard({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return (
    <div className="min-h-screen flex items-center justify-center bg-surface-muted">
      <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"/>
    </div>
  );
  return user ? children : <Navigate to="/login" replace/>;
}

function Public({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return null;
  return user ? <Navigate to="/dashboard" replace/> : children;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <DatasetProvider>
          <Toaster position="top-right" toastOptions={{
            style: { fontFamily:'DM Sans,sans-serif', fontSize:'13px', borderRadius:'12px', border:'1px solid #E8E6FF' },
            success: { iconTheme:{ primary:'#22C55E', secondary:'#fff' } },
            error:   { iconTheme:{ primary:'#EF4444', secondary:'#fff' } },
          }}/>
          <Routes>
            <Route path="/login"  element={<Public><LoginPage/></Public>}/>
            <Route path="/signup" element={<Public><SignupPage/></Public>}/>
            <Route path="/dashboard"       element={<Guard><DashboardPage/></Guard>}/>
            <Route path="/upload"          element={<Guard><UploadPage/></Guard>}/>
            <Route path="/sentiment"       element={<Guard><SentimentPage/></Guard>}/>
            <Route path="/topics"          element={<Guard><TopicsPage/></Guard>}/>
            <Route path="/csi"             element={<Guard><CsiPage/></Guard>}/>
            <Route path="/churn"           element={<Guard><ChurnPage/></Guard>}/>
            <Route path="/recommendations" element={<Guard><RecommendationsPage/></Guard>}/>
            <Route path="/admin"           element={<Guard><AdminPage/></Guard>}/>
            <Route path="*"                element={<Navigate to="/dashboard" replace/>}/>
          </Routes>
        </DatasetProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
