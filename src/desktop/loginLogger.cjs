/**
 * Shared authentication audit logger for Desktop (Electron) & Tablet LAN Server.
 * Persists structured login/logout events in SQLite `notifications` with `messageKey: 'auth.login_log'`
 * and `read: true` so it never inflates unread notification counts while syncing seamlessly with Firestore.
 */
function sanitizeIdentifier(method, rawIdentifier) {
  if (method === 'PIN') return 'PIN';
  if (typeof rawIdentifier !== 'string') return '';
  return rawIdentifier.trim().slice(0, 120);
}

function recordLoginLog({
  db,
  platform = 'Desktop',
  method = 'Password',
  status = 'Success',
  user = null,
  identifier = '',
  reason = '',
  win = null,
  broadcastFn = null,
  pushFn = null
}) {
  if (!db || typeof db.create !== 'function') return null;
  try {
    const cleanMethod = method === 'PIN' || method === 'Logout' ? method : 'Password';
    const cleanStatus = status === 'Failed' ? 'Failed' : 'Success';
    const cleanPlatform = platform === 'Tablet' || platform === 'Web' ? platform : 'Desktop';
    const safeIdentifier = user
      ? String(user.email || user.username || '').slice(0, 120)
      : sanitizeIdentifier(cleanMethod, identifier);
    const displayName = user?.name
      || (safeIdentifier ? safeIdentifier.split('@')[0] : '')
      || (cleanMethod === 'PIN' ? 'محاولة برمز PIN' : 'غير معروف');

    const date = new Date().toISOString();
    const record = db.create('notifications', {
      userId: String(user?.id || 'system'),
      messageKey: 'auth.login_log',
      screen: 'users',
      read: true,
      date,
      relatedId: String(user?.id || ''),
      messageParams: {
        userId: String(user?.id || ''),
        userName: String(displayName).slice(0, 120),
        userEmail: safeIdentifier,
        userRole: String(user?.role || ''),
        method: cleanMethod,
        status: cleanStatus,
        platform: cleanPlatform,
        identifier: safeIdentifier,
        reason: reason ? String(reason).slice(0, 200) : '',
        date
      }
    });

    if (win && !win.isDestroyed()) {
      win.webContents.send('oms:changed', 'notifications');
    }
    if (typeof broadcastFn === 'function') {
      broadcastFn(['notifications']);
    }
    if (typeof pushFn === 'function' && record) {
      Promise.resolve(pushFn('notifications', record, db)).catch(() => {});
    }
    return record;
  } catch (err) {
    console.warn('[LoginLogger] Failed to persist login log:', err.message);
    return null;
  }
}

module.exports = { recordLoginLog, sanitizeIdentifier };
