import { api, isAuthenticated } from '../api.js';
import { toast } from './toast.js';
import { escapeHtml, parseServerTimestamp, plural, refreshIcons } from '../utils.js';

let unreadOnly = false;
let notifications = [];
let unreadCount = 0;
let globalListenersReady = false;

const dropdown = () => document.getElementById('notifications-dropdown');
const isOpen = () => Boolean(dropdown() && !dropdown().classList.contains('hidden'));

function formatTimeAgo(value) {
    const date = parseServerTimestamp(value);
    if (!date) return '';

    const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
    if (minutes < 1) return 'Щойно';
    if (minutes < 60) return `${minutes} хв тому`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} год тому`;
    const days = Math.floor(hours / 24);
    if (days === 1) return 'Вчора';
    if (days < 7) return `${days} дн. тому`;
    return date.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' });
}

export function renderNotificationsButton() {
    return `
        <div class="relative" id="notifications-wrapper">
            <button type="button" id="notifications-bell-btn" title="Сповіщення" aria-label="Сповіщення" aria-expanded="false" class="relative p-2 rounded-lg text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 transition border border-neutral-200">
                <i data-lucide="bell" class="w-4 h-4"></i>
                <span id="notifications-badge" class="hidden absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-neutral-900 text-white rounded-full text-[10px] font-bold flex items-center justify-center leading-none">0</span>
            </button>

            <div id="notifications-dropdown" class="hidden fixed left-3 right-3 top-16 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96 bg-white rounded-xl shadow-lg border border-neutral-200 z-50 overflow-hidden">
                <div class="px-4 py-3 border-b border-neutral-100 flex items-center justify-between bg-neutral-50/50">
                    <div class="flex items-center gap-2">
                        <span class="text-xs font-bold text-neutral-900 tracking-tight">Сповіщення</span>
                        <span id="notif-header-badge" class="hidden text-[10px] bg-neutral-200 text-neutral-800 px-1.5 py-0.5 rounded-full font-semibold"></span>
                    </div>
                    <div class="flex items-center gap-2">
                        <button type="button" id="notif-filter-toggle" class="text-[11px] text-neutral-500 hover:text-neutral-900 transition">
                            ${unreadOnly ? 'Показати всі' : 'Тільки нові'}
                        </button>
                        <span class="text-neutral-300">•</span>
                        <button type="button" id="notif-mark-all-btn" class="text-[11px] font-medium text-neutral-600 hover:text-neutral-900 transition">
                            Прочитати всі
                        </button>
                    </div>
                </div>

                <div id="notifications-list" class="max-h-80 overflow-y-auto divide-y divide-neutral-100">
                    <div class="py-8 text-center text-xs text-neutral-400">Завантаження...</div>
                </div>
            </div>
        </div>
    `;
}

function updateNotificationsBadge(count) {
    unreadCount = Math.max(0, count || 0);
    const badge = document.getElementById('notifications-badge');
    const headerBadge = document.getElementById('notif-header-badge');

    if (badge) {
        badge.textContent = unreadCount > 99 ? '99+' : unreadCount;
        badge.classList.toggle('hidden', unreadCount === 0);
    }
    if (headerBadge) {
        headerBadge.textContent = plural(unreadCount, 'нове', 'нові', 'нових');
        headerBadge.classList.toggle('hidden', unreadCount === 0);
    }
}

async function loadNotifications() {
    const list = document.getElementById('notifications-list');
    if (!list) return;

    try {
        notifications = await api.notifications.getAll(unreadOnly);
    } catch {
        list.innerHTML = '<div class="py-6 text-center text-xs text-neutral-400">Не вдалося завантажити сповіщення</div>';
        return;
    }

    if (notifications.length === 0) {
        list.innerHTML = `
            <div class="py-10 px-4 text-center text-neutral-400 text-xs">
                <i data-lucide="bell-off" class="w-6 h-6 mx-auto mb-2 text-neutral-300"></i>
                <p class="font-medium text-neutral-600">Немає сповіщень</p>
                <p class="text-[11px] text-neutral-400 mt-0.5">
                    ${unreadOnly ? 'Усі сповіщення прочитані.' : 'Коли друзі запросять на зустріч або надішлють запит, ви побачите це тут.'}
                </p>
            </div>
        `;
        refreshIcons();
        return;
    }

    list.innerHTML = notifications.map((item) => {
        const isFriendship = /^Friendship/i.test(item.message);
        const target = item.relatedMeetingId ? 'meetings' : isFriendship ? 'friends' : '';
        const linkText = target === 'meetings' ? 'Переглянути зустрічі' : 'Перейти до друзів';

        return `
            <div class="p-3 transition flex items-start justify-between gap-3 ${item.isRead ? 'bg-white' : 'bg-neutral-50/70'}">
                <button type="button" class="notif-item flex items-start gap-2.5 flex-1 min-w-0 text-left" data-id="${item.id}" data-target="${target}">
                    <span class="w-2 h-2 rounded-full mt-1.5 shrink-0 ${item.isRead ? 'bg-transparent' : 'bg-neutral-900'}"></span>
                    <span class="flex-1 min-w-0">
                        <span class="block text-xs ${item.isRead ? 'text-neutral-700' : 'text-neutral-900 font-medium'} leading-snug break-words">${escapeHtml(item.message)}</span>
                        <span class="flex items-center gap-2 mt-1">
                            <span class="text-[10px] text-neutral-400">${formatTimeAgo(item.createdAt)}</span>
                            ${target ? `<span class="text-[10px] text-neutral-600 font-semibold underline underline-offset-2">${linkText} &rarr;</span>` : ''}
                        </span>
                    </span>
                </button>
                ${item.isRead ? '' : `
                    <button type="button" class="mark-single-read-btn shrink-0 p-1 text-neutral-400 hover:text-neutral-900 rounded transition" title="Позначити прочитаним" aria-label="Позначити прочитаним" data-id="${item.id}">
                        <i data-lucide="check" class="w-3.5 h-3.5"></i>
                    </button>
                `}
            </div>
        `;
    }).join('');

    refreshIcons();
}

async function markSingleAsRead(id) {
    const item = notifications.find((n) => n.id === id);
    if (!item || item.isRead) return;
    try {
        await api.notifications.markAsRead(id);
        item.isRead = true;
        updateNotificationsBadge(unreadCount - 1);
        loadNotifications();
    } catch (err) {
        toast.error(err.message);
    }
}

async function markAllAsRead() {
    if (unreadCount === 0 && !notifications.some((n) => !n.isRead)) {
        toast.info('Всі сповіщення вже прочитані');
        return;
    }
    try {
        await api.notifications.markAllAsRead();
        updateNotificationsBadge(0);
        loadNotifications();
        toast.success('Всі сповіщення позначено як прочитані');
    } catch (err) {
        toast.error(err.message);
    }
}

function setOpen(open) {
    dropdown()?.classList.toggle('hidden', !open);
    document.getElementById('notifications-bell-btn')?.setAttribute('aria-expanded', String(open));
    if (open) loadNotifications();
}

function onDropdownClick(e) {
    if (e.target.closest('#notif-mark-all-btn')) {
        markAllAsRead();
    } else if (e.target.closest('#notif-filter-toggle')) {
        unreadOnly = !unreadOnly;
        e.target.closest('#notif-filter-toggle').textContent = unreadOnly ? 'Показати всі' : 'Тільки нові';
        loadNotifications();
    } else if (e.target.closest('.mark-single-read-btn')) {
        markSingleAsRead(Number(e.target.closest('.mark-single-read-btn').dataset.id));
    } else if (e.target.closest('.notif-item')) {
        const { id, target } = e.target.closest('.notif-item').dataset;
        markSingleAsRead(Number(id));
        if (target) {
            setOpen(false);
            window.switchTab(target);
        }
    }
}

/** Called after every navbar render; document listeners are attached only once. */
export function initNotifications() {
    document.getElementById('notifications-bell-btn').onclick = () => setOpen(!isOpen());
    dropdown().onclick = onDropdownClick;
    notifications = [];

    if (!globalListenersReady) {
        globalListenersReady = true;
        document.addEventListener('click', (e) => {
            // The path is captured at click time, even if the clicked node was re-rendered
            const inside = e.composedPath().some((node) => node.id === 'notifications-wrapper');
            if (isOpen() && !inside) setOpen(false);
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && isOpen()) setOpen(false);
        });
    }
}

export async function fetchUnreadCount() {
    if (!isAuthenticated()) return;
    try {
        updateNotificationsBadge(Number(await api.notifications.getUnreadCount()) || 0);
    } catch {
        // Keep the previous number; the next poll will retry
    }
}
