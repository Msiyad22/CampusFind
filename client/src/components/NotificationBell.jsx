import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import useAuth from "../auth/useAuth";
import { getUnreadNotificationCount, listNotifications, markAllNotificationsRead, markNotificationRead } from "../lib/notificationsApi";

function notificationPath(notification) {
  if (notification.type === "ClaimSubmitted") return "/received-claims";
  if (["ClaimApproved", "ClaimRejected", "ClaimReturned"].includes(notification.type)) return "/my-claims";
  return "/my-reports";
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function NotificationBell() {
  const { token } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const containerRef = useRef(null);

  const refresh = useCallback(async (showLoading = false) => {
    if (!token) return;
    try {
      const [notificationResult, countResult] = await Promise.all([listNotifications(token), getUnreadNotificationCount(token)]);
      setNotifications(notificationResult.notifications || []);
      setUnreadCount(countResult.count || 0);
      setError("");
    } catch (requestError) {
      if (showLoading) setError(requestError.message);
    } finally {
      if (showLoading) setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    // The initial notification fetch is intentionally started from the effect.
    // oxlint-disable-next-line react/set-state-in-effect
    refresh(true);
    const interval = window.setInterval(() => refresh(false), 30000);
    return () => window.clearInterval(interval);
  }, [refresh]);

  useEffect(() => {
    function closeOnOutsideClick(event) {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false);
    }
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, []);

  async function openNotification(notification) {
    setIsOpen(false);
    if (!notification.isRead) {
      try { await markNotificationRead(token, notification._id); setUnreadCount((count) => Math.max(0, count - 1)); setNotifications((current) => current.map((entry) => entry._id === notification._id ? { ...entry, isRead: true } : entry)); } catch { /* The destination remains usable if the read update fails. */ }
    }
  }

  async function readAll() {
    try { await markAllNotificationsRead(token); setUnreadCount(0); setNotifications((current) => current.map((notification) => ({ ...notification, isRead: true }))); } catch (requestError) { setError(requestError.message); }
  }

  return (
    <div className="notification-bell" ref={containerRef}>
      <button className="notification-bell-button" type="button" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`} aria-expanded={isOpen} onClick={() => setIsOpen((open) => !open)}>
        <svg aria-hidden="true" viewBox="0 0 24 24" focusable="false"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>{unreadCount > 0 && <b>{unreadCount > 99 ? "99+" : unreadCount}</b>}
      </button>
      {isOpen && <section className="notification-panel" aria-label="Notifications">
        <div className="notification-panel-header"><strong>Notifications</strong><button type="button" onClick={readAll} disabled={!unreadCount}>Mark all read</button></div>
        {isLoading ? <div className="notification-state"><span className="loading-spinner" /><p>Loading…</p></div> : error ? <div className="notification-state notification-error" role="alert">{error}</div> : notifications.length ? <div className="notification-list">{notifications.map((notification) => <Link className={`notification-entry${notification.isRead ? " read" : ""}`} to={notificationPath(notification)} key={notification._id} onClick={() => openNotification(notification)}><span className="notification-dot" aria-hidden="true" /><span><strong>{notification.title}</strong><small>{notification.message}</small><time>{formatDate(notification.createdAt)}</time></span></Link>)}</div> : <div className="notification-state"><p>You’re all caught up.</p></div>}
      </section>}
    </div>
  );
}
