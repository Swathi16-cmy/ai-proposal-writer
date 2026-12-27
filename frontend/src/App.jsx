import React from "react";
import { Routes, Route, Navigate, Link } from "react-router-dom";
import { useAuth } from "./context/AuthContext";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Proposals from "./pages/Proposals";
import CreateProposal from "./pages/CreateProposal";
import ProposalWorkspace from "./pages/ProposalWorkspace";
import Clients from "./pages/Clients";
import ClientDetail from "./pages/ClientDetail";
import Templates from "./pages/Templates";
import TemplateDetail from "./pages/TemplateDetail";
import Analytics from "./pages/Analytics";
import Settings from "./pages/Settings";

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="boot-loading"><div className="spinner" /> Loading…</div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return children;
}

function NotFound() {
  return (
    <div className="boot-loading" style={{ flexDirection: "column", gap: 12 }}>
      <h2>Page not found</h2>
      <Link className="btn btn-primary" to="/">Back to dashboard</Link>
    </div>
  );
}

const P = ({ children }) => <ProtectedRoute>{children}</ProtectedRoute>;

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnlyRoute><Login /></PublicOnlyRoute>} />
      <Route path="/register" element={<PublicOnlyRoute><Register /></PublicOnlyRoute>} />

      <Route path="/" element={<P><Dashboard /></P>} />
      <Route path="/proposals" element={<P><Proposals /></P>} />
      <Route path="/proposals/new" element={<P><CreateProposal /></P>} />
      <Route path="/proposals/:id" element={<P><ProposalWorkspace /></P>} />
      <Route path="/clients" element={<P><Clients /></P>} />
      <Route path="/clients/:key" element={<P><ClientDetail /></P>} />
      <Route path="/templates" element={<P><Templates /></P>} />
      <Route path="/templates/:id" element={<P><TemplateDetail /></P>} />
      <Route path="/analytics" element={<P><Analytics /></P>} />
      <Route path="/settings" element={<P><Settings /></P>} />

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
