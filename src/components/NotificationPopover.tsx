import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  FileText,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import type { NotificationCategory, NotificationItem } from '../types/oap';

interface NotificationPopoverProps {
  notifications: NotificationItem[];
  unreadCount: number;
  onMarkAllRead: () => void;
  onSelectNotification: (notification: NotificationItem) => void;
  footerLabel?: string;
  onFooterClick?: () => void;
}

function formatNotifTimestamp(isoStr: string): string {
  if (!isoStr) return '';
  const parsed = new Date(isoStr);
  if (Number.isNaN(parsed.getTime())) return isoStr;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getCategoryBadge(category: NotificationCategory) {
  switch (category) {
    case 'application':
      return {
        icon: UserCheck,
        classes: 'bg-blue-50 text-[#152852]',
      };
    case 'pass_slip':
      return {
        icon: FileText,
        classes: 'bg-[#FFF8EB] text-[#9A6F00]',
      };
    case 'renewal':
      return {
        icon: RefreshCw,
        classes: 'bg-emerald-50 text-emerald-700',
      };
    case 'attendance':
      return {
        icon: AlertTriangle,
        classes: 'bg-rose-50 text-rose-600',
      };
    default:
      return {
        icon: Bell,
        classes: 'bg-slate-100 text-[#152852]',
      };
  }
}

export default function NotificationPopover({
  notifications,
  unreadCount,
  onMarkAllRead,
  onSelectNotification,
  footerLabel,
  onFooterClick,
}: NotificationPopoverProps) {
  const [filterTab, setFilterTab] = useState<'all' | 'unread'>('all');

  const visibleNotifications = useMemo(() => {
    if (filterTab === 'unread') {
      return notifications.filter((n) => !n.is_read);
    }
    return notifications;
  }, [notifications, filterTab]);

  return (
    <div className="fixed left-4 right-4 top-16 z-50 w-auto sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 overflow-hidden rounded-2xl border border-[#EFE6D2] bg-white shadow-xl">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold text-[#152852]">Notifications</h3>
          <span className="rounded-full border border-[#EFE6D2] bg-[#FFF8EB] px-2 py-0.5 text-[11px] font-medium text-[#152852]">
            {unreadCount} unread
          </span>
        </div>

        <button
          type="button"
          onClick={onMarkAllRead}
          disabled={unreadCount === 0}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#152852] hover:underline disabled:cursor-default disabled:opacity-40 disabled:no-underline cursor-pointer"
        >
          <CheckCheck className="h-3.5 w-3.5" />
          <span>Mark all read</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 border-b border-slate-100 bg-slate-50/70 px-4 py-2">
        <button
          type="button"
          onClick={() => setFilterTab('all')}
          className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
            filterTab === 'all'
              ? 'bg-[#152852] text-white shadow-2xs'
              : 'text-slate-600 hover:bg-slate-200/70'
          }`}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => setFilterTab('unread')}
          className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
            filterTab === 'unread'
              ? 'bg-[#152852] text-white shadow-2xs'
              : 'text-slate-600 hover:bg-slate-200/70'
          }`}
        >
          Unread{unreadCount > 0 ? ` (${unreadCount})` : ''}
        </button>
      </div>

      {/* Scrollable List */}
      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
        {visibleNotifications.length > 0 ? (
          visibleNotifications.map((notif) => {
            const { icon: Icon, classes } = getCategoryBadge(notif.category);
            return (
              <button
                key={notif.notification_id}
                type="button"
                onClick={() => onSelectNotification(notif)}
                className={`flex w-full items-start gap-3 px-4 py-3 text-left transition cursor-pointer ${
                  notif.is_read
                    ? 'bg-white hover:bg-slate-50'
                    : 'bg-[#FEF9EE] hover:bg-[#FFF3D6]/70'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${classes}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-bold text-[#152852]">{notif.title}</p>
                    {!notif.is_read && (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full bg-[#152852]"
                        aria-label="Unread notification"
                      />
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                    {notif.message}
                  </p>
                  <p className="mt-1 text-[10px] font-medium text-slate-400">
                    {formatNotifTimestamp(notif.created_at)}
                  </p>
                </div>
              </button>
            );
          })
        ) : (
          <div className="px-4 py-9 text-center">
            <p className="text-xs font-medium text-slate-500">
              You&apos;re all caught up — no unread notifications.
            </p>
          </div>
        )}
      </div>

      {footerLabel && onFooterClick && (
        <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 text-center">
          <button
            type="button"
            onClick={onFooterClick}
            className="text-xs font-semibold text-[#152852] hover:underline cursor-pointer"
          >
            {footerLabel}
          </button>
        </div>
      )}
    </div>
  );
}
