import { isAuthenticated, getCurrentUser, getDemoMode, logout } from '../api.js';
import { openAuthModal } from './auth-modal.js';
import { toast } from './toast.js';
import { renderNotificationsButton, initNotifications } from './notifications.js';
import { escapeHtml, initialOf, refreshIcons } from '../utils.js';

export function renderNavbar() {
    const authContainer = document.getElementById('auth-actions');
    const demoBadge = document.getElementById('demo-badge');
    const user = getCurrentUser();

    demoBadge.classList.toggle('hidden', !getDemoMode());
    demoBadge.onclick = () => {
        logout();
        toast.info('Демо-режим вимкнено');
    };

    if (isAuthenticated()) {
        const displayName = user.name || user.username || 'Користувач';

        authContainer.innerHTML = `
            <div class="flex items-center gap-2">
                ${renderNotificationsButton()}
                <div class="hidden sm:block h-4 w-px bg-neutral-200 mx-0.5"></div>
                <div class="hidden sm:flex flex-col text-right leading-tight max-w-[10rem]">
                    <span class="text-xs font-semibold text-neutral-900 truncate">${escapeHtml(displayName)}</span>
                    ${user.username ? `<span class="text-[11px] text-neutral-500 truncate">@${escapeHtml(user.username)}</span>` : ''}
                </div>
                <div class="w-8 h-8 shrink-0 rounded-full bg-neutral-100 text-neutral-800 border border-neutral-300 flex items-center justify-center font-semibold text-xs" aria-hidden="true">
                    ${escapeHtml(initialOf(displayName))}
                </div>
                <button type="button" id="logout-btn" title="Вийти з акаунту" aria-label="Вийти з акаунту" class="p-1.5 rounded-md text-neutral-500 hover:text-red-600 hover:bg-neutral-100 transition">
                    <i data-lucide="log-out" class="w-4 h-4"></i>
                </button>
            </div>
        `;

        initNotifications();

        document.getElementById('logout-btn').onclick = () => {
            logout();
            toast.info('Ви вийшли з акаунту');
        };
    } else {
        authContainer.innerHTML = `
            <button type="button" id="nav-login-btn" class="px-3 py-1.5 rounded-md text-xs font-medium text-neutral-700 hover:bg-neutral-100 border border-neutral-300 transition">
                Увійти
            </button>
            <button type="button" id="nav-register-btn" class="px-3 py-1.5 rounded-md text-xs font-medium text-white bg-neutral-900 hover:bg-neutral-800 transition">
                Реєстрація
            </button>
        `;

        document.getElementById('nav-login-btn').onclick = () => openAuthModal('login');
        document.getElementById('nav-register-btn').onclick = () => openAuthModal('register');
    }

    refreshIcons();
}

export function updateNavBadges(pendingMeetings = 0, friendRequests = 0) {
    const counts = { meetings: pendingMeetings, friends: friendRequests };
    document.querySelectorAll('[data-badge]').forEach((badge) => {
        const count = counts[badge.dataset.badge];
        badge.textContent = count;
        badge.classList.toggle('hidden', count === 0);
    });
}
