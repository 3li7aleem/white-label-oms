import React, { useMemo, useState } from 'react';
import { LoginLog, User } from '../../types';
import { useTranslation } from '../../contexts/LanguageContext';
import { StorageImage } from '../StorageImage';
import {
  History,
  CheckCircle2,
  XCircle,
  LogOut,
  KeyRound,
  Lock,
  Monitor,
  Globe,
  Smartphone,
  Search,
  Filter,
  Download,
  RefreshCw,
  Clock,
  ShieldAlert,
  User as UserIcon,
  X
} from 'lucide-react';

interface LoginLogsPanelProps {
  logs: LoginLog[];
  users: User[];
}

const getInitials = (name: string) => {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const LoginLogsPanel: React.FC<LoginLogsPanelProps> = ({ logs, users }) => {
  const { t, language, formatNumber, formatDate, formatTime } = useTranslation();
  const isAr = language === 'ar';

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Success' | 'Failed'>('All');
  const [methodFilter, setMethodFilter] = useState<'All' | 'PIN' | 'Password' | 'Logout'>('All');
  const [platformFilter, setPlatformFilter] = useState<'All' | 'Desktop' | 'Web' | 'Tablet'>('All');
  const [userFilter, setUserFilter] = useState<string>('All');
  const [showAll, setShowAll] = useState(false);

  const userMap = useMemo(() => new Map(users.map(u => [u.id, u])), [users]);

  const stats = useMemo(() => {
    const total = logs.length;
    const success = logs.filter(l => l.status === 'Success' && l.method !== 'Logout').length;
    const failed = logs.filter(l => l.status === 'Failed').length;
    const latestSuccess = logs.find(l => l.status === 'Success' && l.method !== 'Logout') || null;
    return { total, success, failed, latestSuccess };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter(log => {
      if (statusFilter !== 'All' && log.status !== statusFilter) return false;
      if (methodFilter !== 'All' && log.method !== methodFilter) return false;
      if (platformFilter !== 'All' && log.platform !== platformFilter) return false;
      if (userFilter !== 'All' && log.userId !== userFilter) return false;
      if (q) {
        const hay = [
          log.userName,
          log.userEmail,
          log.userRole,
          log.identifier,
          log.reason,
          log.platform,
          log.method
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, searchQuery, statusFilter, methodFilter, platformFilter, userFilter]);

  const visibleLogs = showAll ? filteredLogs : filteredLogs.slice(0, 50);

  const handleExportCSV = () => {
    if (!filteredLogs.length) {
      alert(isAr ? 'لا توجد سجلات للتصدير.' : 'No login logs to export.');
      return;
    }
    const headers = ['Date', 'User Name', 'Email/Identifier', 'Role', 'Method', 'Platform', 'Status', 'Reason'];
    const rows = filteredLogs.map(l => [
      `"${(l.date || '').replace(/"/g, '""')}"`,
      `"${(l.userName || '').replace(/"/g, '""')}"`,
      `"${(l.userEmail || l.identifier || '').replace(/"/g, '""')}"`,
      `"${(l.userRole || '').replace(/"/g, '""')}"`,
      `"${l.method}"`,
      `"${l.platform}"`,
      `"${l.status}"`,
      `"${(l.reason || '').replace(/"/g, '""')}"`
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `login_logs_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('All');
    setMethodFilter('All');
    setPlatformFilter('All');
    setUserFilter('All');
  };

  const hasFilters = Boolean(
    searchQuery || statusFilter !== 'All' || methodFilter !== 'All' || platformFilter !== 'All' || userFilter !== 'All'
  );

  const renderMethodBadge = (method: LoginLog['method']) => {
    if (method === 'PIN') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
          <KeyRound className="w-3.5 h-3.5" />
          <span>{isAr ? 'رمز PIN' : 'PIN'}</span>
        </span>
      );
    }
    if (method === 'Logout') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
          <LogOut className="w-3.5 h-3.5" />
          <span>{isAr ? 'تسجيل خروج' : 'Logout'}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
        <Lock className="w-3.5 h-3.5" />
        <span>{isAr ? 'كلمة المرور' : 'Password'}</span>
      </span>
    );
  };

  const renderPlatformBadge = (platform: LoginLog['platform']) => {
    if (platform === 'Desktop') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
          <Monitor className="w-3.5 h-3.5 text-primary dark:text-amber-400" />
          <span>{isAr ? 'البرنامج (Desktop)' : 'Desktop App'}</span>
        </span>
      );
    }
    if (platform === 'Tablet') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
          <Smartphone className="w-3.5 h-3.5" />
          <span>{isAr ? 'التابلت (LAN)' : 'Tablet PWA'}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
        <Globe className="w-3.5 h-3.5" />
        <span>{isAr ? 'الموقع (Web)' : 'Website'}</span>
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {t('users.login_logs.total_events')}
            </p>
            <h4 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {formatNumber(stats.total)}
            </h4>
            <p className="text-[11px] text-slate-400 mt-1">
              {isAr ? 'دخول وخروج مسجّل' : 'Recorded auth events'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <History className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {t('users.login_logs.successful_logins')}
            </p>
            <h4 className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {formatNumber(stats.success)}
            </h4>
            <p className="text-[11px] text-slate-400 mt-1">
              {isAr ? 'عمليات دخول موثقة' : 'Verified sign-ins'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {t('users.login_logs.failed_attempts')}
            </p>
            <h4 className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
              {formatNumber(stats.failed)}
            </h4>
            <p className="text-[11px] text-slate-400 mt-1">
              {isAr ? 'محاولات غير صحيحة' : 'Rejected attempts'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {t('users.login_logs.latest_login')}
            </p>
            <h4 className="text-sm font-black text-slate-900 dark:text-white mt-1 truncate">
              {stats.latestSuccess ? stats.latestSuccess.userName : (isAr ? 'لا يوجد' : 'None yet')}
            </h4>
            <p className="text-[11px] text-slate-400 mt-1 truncate">
              {stats.latestSuccess?.date
                ? `${formatDate(stats.latestSuccess.date)} • ${formatTime(stats.latestSuccess.date)}`
                : (isAr ? 'بانتظار أول عملية دخول' : 'Waiting for first login')}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Filters & Export Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute top-3.5 start-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={isAr ? 'بحث بالاسم، البريد، المنصة، أو السبب...' : 'Search by name, email, platform, or reason...'}
              className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary p-2.5 ps-9 pe-8 transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute top-3 end-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* User Filter */}
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5">
              <UserIcon className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={userFilter}
                onChange={e => setUserFilter(e.target.value)}
                className="bg-transparent text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="All">{isAr ? 'جميع المستخدمين' : 'All Users'}</option>
                {users.map(u => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>

            {/* Method Filter */}
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5">
              <KeyRound className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={methodFilter}
                onChange={e => setMethodFilter(e.target.value as any)}
                className="bg-transparent text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="All">{isAr ? 'كل الطرق' : 'All Methods'}</option>
                <option value="PIN">{isAr ? 'رمز PIN' : 'PIN'}</option>
                <option value="Password">{isAr ? 'كلمة المرور' : 'Password'}</option>
                <option value="Logout">{isAr ? 'تسجيل الخروج' : 'Logout'}</option>
              </select>
            </div>

            {/* Platform Filter */}
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5">
              <Monitor className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={platformFilter}
                onChange={e => setPlatformFilter(e.target.value as any)}
                className="bg-transparent text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="All">{isAr ? 'كل المنصات' : 'All Platforms'}</option>
                <option value="Desktop">{isAr ? 'سطح المكتب' : 'Desktop'}</option>
                <option value="Web">{isAr ? 'الموقع' : 'Website'}</option>
                <option value="Tablet">{isAr ? 'التابلت' : 'Tablet'}</option>
              </select>
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value as any)}
                className="bg-transparent text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="All">{isAr ? 'كل الحالات' : 'All Statuses'}</option>
                <option value="Success">{isAr ? 'ناجح' : 'Success'}</option>
                <option value="Failed">{isAr ? 'فاشل' : 'Failed'}</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 border border-slate-200 dark:border-slate-700"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>{isAr ? 'تصدير CSV' : 'Export CSV'}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800/80">
          <div>
            {isAr ? 'عرض' : 'Showing'} <span className="font-bold text-slate-700 dark:text-slate-200">{formatNumber(visibleLogs.length)}</span>{' '}
            {isAr ? 'من أصل' : 'of'} <span className="font-bold text-slate-700 dark:text-slate-200">{formatNumber(filteredLogs.length)}</span>{' '}
            {isAr ? 'سجل' : 'records'}
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-primary hover:underline text-xs font-semibold flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{isAr ? 'إعادة ضبط التصفية' : 'Reset filters'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Logs Table */}
      {filteredLogs.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 mx-auto flex items-center justify-center mb-4">
            <History className="w-8 h-8" />
          </div>
          <h4 className="text-lg font-bold text-slate-800 dark:text-slate-200">
            {isAr ? 'لا توجد سجلات تسجيل دخول حتى الآن' : 'No login logs recorded yet'}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1">
            {hasFilters
              ? (isAr ? 'لا توجد نتائج تطابق عوامل التصفية المحددة.' : 'No events match your current filters.')
              : (isAr ? 'سيتم توثيق كل عملية تسجيل دخول أو خروج أو محاولة فاشلة تلقائياً عبر البرنامج والموقع والتابلت.' : 'Every sign-in, sign-out, and failed attempt across Desktop, Web, and Tablet is recorded automatically.')}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-start text-slate-600 dark:text-slate-300">
              <thead className="text-xs uppercase bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th scope="col" className="px-6 py-4 text-start font-semibold">{isAr ? 'التاريخ والوقت' : 'Date & Time'}</th>
                  <th scope="col" className="px-6 py-4 text-start font-semibold">{isAr ? 'المستخدم' : 'User'}</th>
                  <th scope="col" className="px-6 py-4 text-start font-semibold">{isAr ? 'طريقة الدخول' : 'Method'}</th>
                  <th scope="col" className="px-6 py-4 text-start font-semibold">{isAr ? 'المنصة' : 'Platform'}</th>
                  <th scope="col" className="px-6 py-4 text-start font-semibold">{isAr ? 'الحالة والتفاصيل' : 'Status & Details'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleLogs.map(log => {
                  const matchedUser = log.userId ? userMap.get(log.userId) : undefined;
                  const displayName = matchedUser?.name || log.userName || (isAr ? 'مستخدم' : 'User');
                  const displayEmail = log.userEmail || log.identifier || matchedUser?.email || '';
                  const displayRole = log.userRole || matchedUser?.role || '';

                  return (
                    <tr key={log.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-900 dark:text-white text-xs">
                          {formatDate(log.date)}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 font-mono">
                          {formatTime(log.date)}
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {matchedUser?.imageUrl ? (
                            <StorageImage
                              src={matchedUser.imageUrl}
                              alt={displayName}
                              className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                            />
                          ) : (
                            <div className={`w-9 h-9 rounded-full font-bold flex items-center justify-center text-xs text-white ${log.status === 'Failed' ? 'bg-rose-600' : 'bg-primary'}`}>
                              {getInitials(displayName)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900 dark:text-white truncate">{displayName}</span>
                              {displayRole && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                                  {t(`users.roles.${displayRole}`) || displayRole}
                                </span>
                              )}
                            </div>
                            {displayEmail && (
                              <p className="text-[11px] text-slate-400 truncate max-w-[220px]" dir="ltr">
                                {displayEmail}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        {renderMethodBadge(log.method)}
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        {renderPlatformBadge(log.platform)}
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex flex-col items-start gap-1">
                          {log.status === 'Success' ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{isAr ? 'ناجح' : 'Success'}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                              <XCircle className="w-3.5 h-3.5" />
                              <span>{isAr ? 'فاشل' : 'Failed'}</span>
                            </span>
                          )}
                          {log.reason && (
                            <span className="text-[11px] text-rose-600 dark:text-rose-400 max-w-xs truncate" title={log.reason}>
                              {log.reason}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {filteredLogs.length > 50 && !showAll && (
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 text-center bg-slate-50/50 dark:bg-slate-900/50">
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="px-4 py-2 text-xs font-bold text-primary hover:bg-primary/10 rounded-xl transition"
              >
                {isAr
                  ? `عرض كافة السجلات (${formatNumber(filteredLogs.length)})`
                  : `Show all (${formatNumber(filteredLogs.length)}) records`}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default LoginLogsPanel;
