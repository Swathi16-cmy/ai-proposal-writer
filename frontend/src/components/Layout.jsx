import React, { useEffect, useRef, useState } from "react";
import { NavLink, useNavigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Icon from "./Icon";
import ThemeToggle from "./ThemeToggle";
import Avatar from "./Avatar";

const NAV = [
  {
    title: "Workspace",
    items: [
      { to: "/", label: "Dashboard", icon: "dashboard", end: true },
      { to: "/proposals", label: "Proposals", icon: "file", end: true },
      { to: "/proposals/new", label: "Create Proposal", icon: "plus" },
    ],
  },
  {
    title: "Insights",
    items: [
      { to: "/clients", label: "Clients", icon: "users" },
      { to: "/analytics", label: "Analytics", icon: "chart" },
    ],
  },
  {
    title: "Library",
    items: [{ to: "/templates", label: "Templates", icon: "template" }],
  },
  {
    title: "Account",
    items: [{ to: "/settings", label: "Settings", icon: "settings" }],
  },
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawer, setDrawer] = useState(false);
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState("");
  const menuRef = useRef(null);

  // close overlays and scroll to top on navigation
  useEffect(() => {
    setDrawer(false);
    setMenu(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    if (!menu) return undefined;
    const onDoc = (e) => menuRef.current && !menuRef.current.contains(e.target) && setMenu(false);
    const onKey = (e) => e.key === "Escape" && setMenu(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const submitSearch = (e) => {
    e.preventDefault();
    const term = q.trim();
    navigate(term ? `/proposals?q=${encodeURIComponent(term)}` : "/proposals");
    setQ("");
  };

  return (
    <div className="app-shell">
      {drawer && <div className="drawer-scrim" onClick={() => setDrawer(false)} />}
      <aside className={`sidebar${drawer ? " open" : ""}`} aria-label="Main navigation">
        <Link to="/" className="brand">
          <div className="brand-mark">AP</div>
          <div>
            <div className="brand-name">AI Proposal Writer</div>
            <div className="brand-sub">Draft. Review. Send.</div>
          </div>
        </Link>

        <nav className="nav">
          {NAV.map((group) => (
            <div className="nav-group" key={group.title}>
              <div className="nav-title">{group.title}</div>
              <ul className="nav-list">
                {group.items.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
                    >
                      <Icon name={item.icon} size={18} />
                      {item.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <Avatar name={user?.full_name || "?"} size={34} />
            <div className="user-meta">
              <div className="user-name">{user?.full_name}</div>
              <div className="user-sub">{user?.company_name || user?.email}</div>
            </div>
            <button className="sidebar-icon-btn" onClick={handleLogout} title="Sign out" aria-label="Sign out">
              <Icon name="logout" size={17} />
            </button>
          </div>
        </div>
      </aside>

      <div className="content-col">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setDrawer(true)} aria-label="Open navigation">
            <Icon name="menu" size={20} />
          </button>

          <form className="searchbox" onSubmit={submitSearch} role="search">
            <Icon name="search" size={16} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search proposals, clients…"
              aria-label="Search proposals"
            />
          </form>

          <div className="topbar-actions">
            <ThemeToggle />
            <Link to="/proposals/new" className="btn btn-primary btn-sm topbar-new">
              <Icon name="plus" size={15} /> <span>New proposal</span>
            </Link>
            <div className="user-menu" ref={menuRef}>
              <button className="avatar-btn" onClick={() => setMenu((m) => !m)} aria-haspopup="menu" aria-expanded={menu} aria-label="Account menu">
                <Avatar name={user?.full_name || "?"} size={34} />
              </button>
              {menu && (
                <div className="menu-pop" role="menu">
                  <div className="menu-head">
                    <div className="menu-name">{user?.full_name}</div>
                    <div className="menu-email">{user?.email}</div>
                  </div>
                  <Link to="/settings" className="menu-item" role="menuitem"><Icon name="user" size={16} /> Profile &amp; settings</Link>
                  <Link to="/analytics" className="menu-item" role="menuitem"><Icon name="chart" size={16} /> Analytics</Link>
                  <button className="menu-item" role="menuitem" onClick={handleLogout}><Icon name="logout" size={16} /> Sign out</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="main-area">{children}</main>
      </div>
    </div>
  );
}
