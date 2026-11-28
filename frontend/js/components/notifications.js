import { api, isAuthenticated } from '../api.js?v=7.0';
import { toast } from './toast.js?v=7.0';

let isDropdownOpen = false;
let currentUnreadFilter = false;
let notifications = [];
let currentUnreadCount = 0;

/**
 * Format timestamp into calm human-readable relative time
 */
function formatTimeAgo(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '';

    const now = new Date();
    const diffSeconds = Math.floor((now - date) / 1000);

    if (diffSeconds < 60) return 'Щойно';
    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) return `${diffMinutes} хв тому`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours} год тому`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return 'Вчора';
    if (diffDays < 7) return `${diffDays} дн. тому`;

    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${day}.${month}`;
}

/**
 * Returns the HTML for the bell button and popover dropdown
 */
export function renderNotificationsButton() {
    return `
        <div class="relative" id="notifications-wrapper">
            <button id="notifications-bell-btn" title="Сповіщення" class="relative p-2 rounded-lg text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 transition border border-neutral-200">
                <i data-lucide="bell" class="w-4 h-4"></i>
                <span id="notifications-badge" class="hidden absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-neutral-900 text-white rounded-full text-[10px] font-bold flex items-center justify-center leading-none">
                    0
                </span>
            </button>

            <!-- Dropdown Popover -->
            <div id="notifications-dropdown" class="hidden absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-lg border border-neutral-200 z-50 overflow-hidden">
                <!-- Header -->
                <div class="px-4 py-3 border-b border-neutral-100 flex items-center justify-between bg-neutral-50/50">
                    <div class="flex items-center gap-2">
                        <span class="text-xs font-bold text-neutral-900 tracking-tight">Сповіщення</span>
                        <span id="notif-header-badge" class="hidden text-[10px] bg-neutral-200 text-neutral-800 px-1.5 py-0.5 rounded-full font-semibold">0 нових</span>
                    </div>
                    <div class="flex items-center gap-2">
                        <button id="notif-filter-toggle" class="text-[11px] text-neutral-500 hover:text-neutral-900 transition">
                            Тільки нові
                        </button>
                        <span class="text-neutral-300">•</span>
                        <button id="notif-mark-all-btn" class="text-[11px] font-medium text-neutral-600 hover:text-neutral-900 transition">
                            Прочитати всі
                        </button>
                    </div>
                </div>

                <!-- List Body -->
                <div id="notifications-list" class="max-h-80 overflow-y-auto divide-y divide-neutral-100">
                    <div class="py-8 text-center text-xs text-neutral-400">
                        Завантаження...
                    </div>
                </div>
            </div>
        </div>
    `;
}

/**
 * Update the notification badge in navbar
 */
export function updateNotificationsBadge(count) {
    currentUnreadCount = Math.max(0, count || 0);
    const badge = document.getElementById('notifications-badge');
    const headerBadge = document.getElementById('notif-header-badge');

    if (badge) {
        if (currentUnreadCount > 0) {
            badge.innerText = currentUnreadCount > 99 ? '99+' : currentUnreadCount;
            badge.classList.remove('hidden');
        } else {
            badge.classList.add('hidden');
        }
    }

    if (headerBadge) {
        if (currentUnreadCount > 0) {
            headerBadge.innerText = `${currentUnreadCount} нових`;
            headerBadge.classList.remove('hidden');
        } else {
            headerBadge.classList.add('hidden');
        }
    }
}

/**
 * Fetch and render the list of notifications
 */
export async function loadNotifications() {
    const listContainer = document.getElementById('notifications-list');
    if (!listContainer) return;

    try {
        notifications = await api.notifications.getAll(currentUnreadFilter);

        if (!notifications || notifications.length === 0) {
            listContainer.innerHTML = `
                <div class="py-10 px-4 text-center text-neutral-400 text-xs">
                    <i data-lucide="bell-off" class="w-6 h-6 mx-auto mb-2 text-neutral-300"></i>
                    <p class="font-medium text-neutral-600">Немає сповіщень</p>
                    <p class="text-[11px] text-neutral-400 mt-0.5">
                        ${currentUnreadFilter ? 'Усі сповіщення прочитані.' : 'Коли друзі запросять на зустріч або надішлють запит, ви побачите це тут.'}
                    </p>
                </div>
            `;
            if (window.lucide) window.lucide.createIcons();
            return;
        }

        listContainer.innerHTML = notifications.map(item => `
            <div class="notif-item p-3 transition flex items-start justify-between gap-3 cursor-pointer ${item.isRead ? 'bg-white hover:bg-neutral-50/80' : 'bg-neutral-50/70 hover:bg-neutral-100/60'}" data-id="${item.id}" data-meeting-id="${item.relatedMeetingId || ''}">
                <div class="flex items-start gap-2.5 flex-1 min-w-0">
                    <span class="w-2 h-2 rounded-full mt-1.5 shrink-0 ${item.isRead ? 'bg-transparent' : 'bg-neutral-900'}"></span>
                    <div class="flex-1 min-w-0">
                        <p class="text-xs ${item.isRead ? 'text-neutral-700 font-normal' : 'text-neutral-900 font-medium'} leading-snug break-words">
                            ${escapeHtml(item.message)}
                        </p>
                        <div class="flex items-center gap-2 mt-1">
                            <span class="text-[10px] text-neutral-400">${formatTimeAgo(item.createdAt)}</span>
                            ${item.relatedMeetingId ? `
                                <span class="text-[10px] text-neutral-600 hover:text-neutral-900 font-semibold underline underline-offset-2">
                                    Переглянути зустріч &rarr;
                                </span>
                            ` : ''}
                        </div>
                    </div>
                </div>
                ${!item.isRead ? `
                    <button class="mark-single-read-btn shrink-0 p-1 text-neutral-400 hover:text-neutral-900 rounded transition" title="Позначити прочитаним" data-id="${item.id}">
                        <i data-lucide="check" class="w-3.5 h-3.5"></i>
                    </button>
                ` : ''}
            </div>
        `).join('');

        if (window.lucide) window.lucide.createIcons();

        // Attach item click handlers
        listContainer.querySelectorAll('.notif-item').forEach(el => {
            el.onclick = async (e) => {
                // If clicked specifically on the check button, don't trigger the whole item action
                if (e.target.closest('.mark-single-read-btn')) return;

                const notifId = Number(el.dataset.id);
                const meetingId = el.dataset.meetingId ? Number(el.dataset.meetingId) : null;
                const notif = notifications.find(n => n.id === notifId);

                if (notif && !notif.isRead) {
                    await markSingleAsRead(notifId);
                }

                if (meetingId) {
                    closeDropdown();
                    if (window.switchTab) window.switchTab('meetings');
                }
            };
        });

        // Attach single mark as read buttons
        listContainer.querySelectorAll('.mark-single-read-btn').forEach(btn => {
            btn.onclick = async (e) => {
                e.stopPropagation();
                const notifId = Number(btn.dataset.id);
                await markSingleAsRead(notifId);
            };
        });

    } catch (err) {
        console.error('Failed to load notifications:', err);
        listContainer.innerHTML = `
            <div class="py-6 text-center text-xs text-neutral-400">
                Не вдалося завантажити сповіщення
            </div>
        `;
    }
}

async function markSingleAsRead(notificationId) {
    try {
        await api.notifications.markAsRead(notificationId);
        const item = notifications.find(n => n.id === notificationId);
        if (item) {
            item.isRead = true;
        }
        updateNotificationsBadge(Math.max(0, currentUnreadCount - 1));
        loadNotifications();
    } catch (err) {
        console.error('Error marking notification as read:', err);
    }
}

async function markAllAsRead() {
    if (currentUnreadCount === 0 && (!notifications || !notifications.some(n => !n.isRead))) {
        toast.info("Всі сповіщення вже прочитані");
        return;
    }
    try {
        await api.notifications.markAllAsRead();
        notifications.forEach(n => n.isRead = true);
        updateNotificationsBadge(0);
        loadNotifications();
        toast.success("Всі сповіщення позначено як прочитані");
    } catch (err) {
        console.error('Error marking all as read:', err);
        toast.error("Не вдалося оновити сповіщення");
    }
}

function toggleDropdown() {
    isDropdownOpen = !isDropdownOpen;
    const dropdown = document.getElementById('notifications-dropdown');
    if (!dropdown) return;

    if (isDropdownOpen) {
        dropdown.classList.remove('hidden');
        loadNotifications();
    } else {
        dropdown.classList.add('hidden');
    }
}

function closeDropdown() {
    isDropdownOpen = false;
    const dropdown = document.getElementById('notifications-dropdown');
    if (dropdown) dropdown.classList.add('hidden');
}

/**
 * Initialize event listeners for bell, click outside, filters
 */
export function initNotifications() {
    const bellBtn = document.getElementById('notifications-bell-btn');
    const markAllBtn = document.getElementById('notif-mark-all-btn');
    const filterToggleBtn = document.getElementById('notif-filter-toggle');

    if (bellBtn) {
        bellBtn.onclick = (e) => {
            e.stopPropagation();
            toggleDropdown();
        };
    }

    if (markAllBtn) {
        markAllBtn.onclick = (e) => {
            e.stopPropagation();
            markAllAsRead();
        };
    }

    if (filterToggleBtn) {
        filterToggleBtn.onclick = (e) => {
            e.stopPropagation();
            currentUnreadFilter = !currentUnreadFilter;
            filterToggleBtn.innerText = currentUnreadFilter ? 'Показати всі' : 'Тільки нові';
            loadNotifications();
        };
    }

    // Close when clicking outside
    document.addEventListener('click', (e) => {
        const wrapper = document.getElementById('notifications-wrapper');
        if (isDropdownOpen && wrapper && !wrapper.contains(e.target)) {
            closeDropdown();
        }
    });

    // Close on Escape
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && isDropdownOpen) {
            closeDropdown();
        }
    });

    // Initial count fetch
    fetchUnreadCount();
}

export async function fetchUnreadCount() {
    if (!isAuthenticated()) return 0;
    try {
        const count = await api.notifications.getUnreadCount();
        updateNotificationsBadge(Number(count) || 0);
        return count;
    } catch {
        return 0;
    }
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.innerText = text;
    return div.innerHTML;
}
