import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import CallHistory from './pages/CallHistory';
import CallDetail from './pages/CallDetail';
import LiveCalls from './pages/LiveCalls';
import TestCall from './pages/TestCall';
import ConfigEditor from './pages/ConfigEditor';
import TokenConsumption from './pages/TokenConsumption';
import Login from './pages/Login';
import { Navigate, Outlet } from 'react-router-dom';
import './index.css';

function ProtectedRoute() {
  const token = localStorage.getItem('voicebot_admin_token');
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content">
        <div className="page-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />

        {/* Protected Dashboard Routes */}
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/calls" element={<CallHistory />} />
          <Route path="/calls/:filename" element={<CallDetail />} />
          <Route path="/live" element={<LiveCalls />} />
          <Route path="/test" element={<TestCall />} />
          <Route path="/config" element={<ConfigEditor />} />
          <Route path="/tokens" element={<TokenConsumption />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
