import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function NotificationBell() {
  const { user } = useAuth();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const fetchCount = () => {
      api
        .get<{ unreadCount: number }>('/notifications')
        .then(({ data }) => {
          if (active) setUnread(data.unreadCount);
        })
        .catch(() => {});
    };
    fetchCount();
    const id = window.setInterval(fetchCount, 30_000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [user]);

  if (!user) return null;

  return (
    <Link
      to="/notifications"
      aria-label="Notifications"
      className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#D8CCB8] bg-white text-[#1B4332] transition hover:bg-[#F1E9DC]"
    >
      <Bell className="h-4 w-4" />
      {unread > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C97A2B] px-1 text-[10px] font-bold text-white">
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </Link>
  );
}
