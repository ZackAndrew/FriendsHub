/**
 * FriendsHub application entry point: tabs, badges, links from e-mail and OAuth.
 */
import { renderNavbar, updateNavBadges } from './components/navbar.js';
import { renderDashboard } from './components/dashboard.js';
import { renderCommonSlots } from './components/common-slots.js';
import { renderMeetings } from './components/meetings.js';
import { renderAvailability } from './components/availability.js';
import { renderFriends } from './components/friends.js';
import { api, getCurrentUser, isAuthenticated, setAuth, logout, parseJwt } from './api.js';
import { openAuthModal } from './components/auth-modal.js';
import { toast } from './components/toast.js';
import { fetchUnreadCount } from './components/notifications.js';
import { awaitingReply } from './meeting-state.js';
import { refreshIcons } from './utils.js';

const tabRenderers = {
    'dashboard': renderDashboard,
    'common-slots': renderCommonSlots,
    'meetings': renderMeetings,
    'availability': renderAvailability,
    'friends': renderFriends
};

const tabFromHash = () => {
    const name = window.location.hash.slice(1);
    return tabRenderers[name] ? name : 'dashboard';
};

let activeTab = tabFromHash();

export function switchTab(tabName) {
    if (!tabRenderers[tabName]) return;
    activeTab = tabName;

    if (tabFromHash() !== tabName) {
        window.history.pushState({}, '', tabName === 'dashboard' ? window.location.pathname : `#${tabName}`);
    }

    document.querySelectorAll('.nav-btn, .mobile-nav-btn').forEach((btn) => {
        const matches = btn.dataset.tab === tabName;
        btn.classList.toggle('active', matches);
        btn.setAttribute('aria-current', matches ? 'page' : 'false');
    });

    // Only the active pane keeps content, so element ids never clash between tabs
    document.querySelectorAll('.tab-pane').forEach((pane) => {
        pane.classList.add('hidden');
        pane.innerHTML = '';
    });

    const activePane = document.getElementById(`tab-${tabName}`);
    activePane.classList.remove('hidden');
    tabRenderers[tabName](activePane);
    refreshIcons();
}

window.switchTab = switchTab;

export async function refreshBadges() {
    if (!isAuthenticated()) {
        updateNavBadges(0, 0);
        return;
    }
    const [meetings, friends] = await Promise.all([
        api.meetings.getPending().catch(() => null),
        api.friends.getPendingRequests().catch(() => null),
        fetchUnreadCount()
    ]);
    // Keep the previous numbers if the server did not answer
    if (meetings && friends) updateNavBadges(awaitingReply(meetings).length, friends.length);
}

function initEvents() {
    document.querySelectorAll('.nav-btn, .mobile-nav-btn').forEach((btn) => {
        btn.onclick = () => switchTab(btn.dataset.tab);
    });
    document.getElementById('brand-link').onclick = () => switchTab('dashboard');

    window.addEventListener('popstate', () => switchTab(tabFromHash()));
    window.addEventListener('auth-changed', () => {
        renderNavbar();
        switchTab(activeTab);
        refreshBadges();
    });
    window.addEventListener('data-changed', refreshBadges);
    window.addEventListener('session-expired', () => toast.warning('Сесія завершилася. Увійдіть знову.'));

    // Keep the session in step between browser tabs
    window.addEventListener('storage', (e) => {
        if (e.key === 'fh_token') window.location.reload();
    });
}

async function signInWithToken(token) {
    const username = parseJwt(token)?.sub;
    if (!username) {
        toast.error('Не вдалося увійти через Google');
        return;
    }
    logout();
    setAuth(token, { username, name: username });
    try {
        setAuth(token, await api.users.getByUsername(username));
    } catch (err) {
        logout();
        toast.error(`Не вдалося увійти через Google: ${err.message}`);
        return;
    }
    const user = getCurrentUser();
    toast.success(`Вітаємо, ${user.name || user.username}!`);
    window.dispatchEvent(new CustomEvent('auth-changed'));
}

/** Handles ?token= after Google sign-in and the password reset link from e-mail. */
function handleUrlAuth() {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    const isReset = window.location.pathname.includes('reset-password');
    if (!token && !isReset) return;

    // Remove the token from the address bar and history right away
    window.history.replaceState({}, '', '/');

    if (isReset) {
        openAuthModal(token ? 'set-new-password' : 'reset', token || '');
    } else {
        signInWithToken(token);
    }
}

function bootstrap() {
    handleUrlAuth();
    renderNavbar();
    initEvents();
    switchTab(activeTab);
    refreshBadges();

    setInterval(() => {
        if (!document.hidden) refreshBadges();
    }, 30000);
}

// Module scripts run after the document has been parsed
bootstrap();
