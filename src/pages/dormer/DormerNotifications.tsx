import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Megaphone } from 'lucide-react';
import { useOap } from '../../context/useOap';

function formatPrettyDate(isoDate: string): string {
  if (!isoDate) return '';
  const parsed = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatTimestamp(isoDate: string): string {
  if (!isoDate) return '';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function DormerNotifications() {
  const navigate = useNavigate();
  const {
    currentUser,
    dormers,
    notifications,
    renewalPeriod,
    markNotificationRead,
    markAllNotificationsRead,
  } = useOap();

  const dormer = useMemo(() => {
    if (!currentUser) return undefined;
    return dormers.find(
      (d) =>
        d.user_id === currentUser.user_id ||
        d.email.toLowerCase() === currentUser.username.toLowerCase()
    );
  }, [currentUser, dormers]);

  const myNotifications = useMemo(() => {
    if (!dormer) return [];
    return notifications
      .filter((n) => n.audience === 'dormer' && n.dormer_id === dormer.dormer_id)
      .sort(
        (a, b) =>
          b.created_at.localeCompare(a.created_at) || b.notification_id - a.notification_id
      );
  }, [dormer, notifications]);

  const unreadCount = useMemo(
    () => myNotifications.filter((n) => !n.is_read).length,
    [myNotifications]
  );

  const dormitoryAnnouncements = useMemo(() => {
    const deadlineText = formatPrettyDate(renewalPeriod.deadline_date);
    return [
      {
        id: 'ann-1',
        day: '06',
        month: 'Dec',
        title: 'Dormitory Schedule for December',
        body: 'Nightly biometric roll call is open from 8:00 PM to 9:00 PM. Quiet study hours begin at 10:00 PM across Dorm A, Dorm B, and Dorm C.',
      },
      {
        id: 'ann-2',
        day: '01',
        month: 'Dec',
        title: 'Pass Slip Reminder',
        body: 'All off-campus or overnight leave requests must be filed through the Pass Slip module and approved by Dormitory Personnel prior to departure.',
      },
      {
        id: 'ann-3',
        day: '28',
        month: 'Nov',
        title: 'Renewal Application is Now Open',
        body: `Dormitory renewal for ${renewalPeriod.academic_term} is open until ${deadlineText}. Submit your Enrollment Certificate in the Renewal tab to retain your bed assignment.`,
      },
    ];
  }, [renewalPeriod]);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#152852]">Notifications</h1>
        <p className="mt-1 text-xs text-slate-500">
          Stay updated with official MSUN Girls Dormitory announcements and your personal alerts.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] text-[#152852]">
              <Bell className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#152852]">
                Announcements &amp; notifications
              </h2>
              <p className="text-xs text-slate-500">
                Official dormitory bulletins and updates linked to your resident account.
              </p>
            </div>
          </div>

          {unreadCount > 0 && dormer && (
            <button
              type="button"
              onClick={() => markAllNotificationsRead('dormer', dormer.dormer_id)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] px-3 py-1.5 text-xs font-semibold text-[#152852] hover:bg-[#FFF3D6] cursor-pointer"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Mark all read ({unreadCount})</span>
            </button>
          )}
        </div>

        {/* Official Dormitory Announcements */}
        <div>
          <div className="mb-3 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#152852] uppercase">
            <Megaphone className="h-3.5 w-3.5 text-[#E2B743]" />
            <span>Dormitory announcements</span>
          </div>
          <div className="space-y-3">
            {dormitoryAnnouncements.map((ann) => (
              <div
                key={ann.id}
                className="flex items-start gap-3.5 rounded-xl border border-[#EFE6D2] bg-[#FEF9EE] p-4"
              >
                <div className="flex w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-[#152852] py-2 text-center text-white">
                  <span className="text-sm font-bold leading-none">{ann.day}</span>
                  <span className="mt-0.5 text-[10px] font-semibold text-[#E2B743] uppercase">
                    {ann.month}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#152852]">{ann.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{ann.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Personal Live Notifications */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[11px] font-bold tracking-wider text-[#152852] uppercase">
              Your personal notifications
            </p>
            <span className="text-[11px] text-slate-400">Click an item to mark read &amp; open</span>
          </div>

          {myNotifications.length > 0 ? (
            <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-100">
              {myNotifications.map((notif) => (
                <button
                  key={notif.notification_id}
                  type="button"
                  onClick={() => {
                    markNotificationRead(notif.notification_id);
                    if (notif.target_route) {
                      navigate(notif.target_route);
                    }
                  }}
                  className={`flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition cursor-pointer ${
                    notif.is_read
                      ? 'bg-white hover:bg-slate-50'
                      : 'bg-[#FEF9EE] hover:bg-[#FFF3D6]/75'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold text-[#152852]">{notif.title}</p>
                      {!notif.is_read && (
                        <span className="rounded-full bg-[#152852] px-2 py-0.5 text-[10px] font-semibold text-[#E2B743]">
                          Unread
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{notif.message}</p>
                    <p className="mt-1 text-[10px] font-medium text-slate-400">
                      {formatTimestamp(notif.created_at)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-xl bg-[#FEF9EE] px-4 py-6 text-center text-xs text-slate-500">
              You have no personal notifications yet.
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="flex justify-end border-t border-slate-100 pt-4">
          <Link
            to="/dormer/dashboard"
            className="inline-flex items-center justify-center rounded-xl bg-[#E2B743] px-5 py-2.5 text-xs font-bold text-[#152852] shadow-2xs transition hover:bg-[#d5a934]"
          >
            Back to dashboard
          </Link>
        </div>
      </section>
    </div>
  );
}
