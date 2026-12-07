import { api, isAuthenticated, getCurrentUser } from '../api.js';
import { toast } from './toast.js';
import { planMeetingWith } from './common-slots.js';
import { escapeHtml, initialOf, plural, parseServerTimestamp, confirmDialog, refreshIcons } from '../utils.js';

export async function renderFriends(container) {
    if (!isAuthenticated()) {
        container.innerHTML = `
            <div class="py-12 text-center text-neutral-500 text-sm">
                <p>Будь ласка, увійдіть, щоб переглядати друзів.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <div class="space-y-6">
            <!-- Header Banner -->
            <div class="bg-white p-6 rounded-xl border border-neutral-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 class="text-xl font-bold text-neutral-900 tracking-tight">Друзі</h2>
                    <p class="text-xs text-neutral-500 mt-1">Додавайте друзів за юзернеймом або ID для пошуку спільного вільного часу.</p>
                </div>

                <!-- Add Friend by ID / Username Form -->
                <form id="add-friend-form" class="flex items-center gap-2 w-full md:w-auto">
                    <input type="text" id="friend-search-input" required aria-label="Юзернейм або ID" placeholder="Юзернейм або ID..." class="px-3 py-1.5 rounded-lg bg-white border border-neutral-300 text-neutral-900 placeholder-neutral-400 text-xs focus:outline-none focus:border-neutral-900 transition flex-1 min-w-0 md:w-56">
                    <button type="submit" class="px-3.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white font-medium text-xs transition flex items-center gap-1.5 whitespace-nowrap">
                        <i data-lucide="user-plus" class="w-3.5 h-3.5"></i>
                        <span>Додати</span>
                    </button>
                </form>
            </div>

            <!-- Incoming Friend Requests (if any) -->
            <div id="incoming-requests-section" class="hidden bg-white p-5 rounded-xl border border-neutral-200">
                <div class="flex items-center gap-2 mb-3">
                    <i data-lucide="bell" class="w-4 h-4 text-neutral-700"></i>
                    <h3 class="text-xs font-semibold text-neutral-900 uppercase tracking-wider">Вхідні запити на дружбу</h3>
                </div>
                <div id="incoming-requests-list" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3"></div>
            </div>

            <!-- Friends Grid -->
            <div>
                <div class="flex items-center justify-between mb-4">
                    <h3 class="text-sm font-semibold text-neutral-900 flex items-center gap-2">
                        <i data-lucide="users" class="w-4 h-4 text-neutral-600"></i>
                        <span>Список друзів</span>
                    </h3>
                    <span id="friends-count-badge" class="text-xs bg-neutral-100 text-neutral-700 px-2 py-0.5 rounded font-medium">...</span>
                </div>
                <div id="friends-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div class="col-span-full py-12 text-center text-neutral-400 text-xs">
                        Завантаження списку друзів...
                    </div>
                </div>
            </div>
        </div>
    `;

    refreshIcons();

    const loadFriendsData = async () => {
        try {
            const [friends, pendingRequests] = await Promise.all([
                api.friends.getAll(),
                api.friends.getPendingRequests()
            ]);

            // Badge count
            const countBadge = document.getElementById('friends-count-badge');
            if (countBadge) countBadge.innerText = plural(friends.length, 'друг', 'друзі', 'друзів');

            // Pending requests
            const reqSection = document.getElementById('incoming-requests-section');
            const reqList = document.getElementById('incoming-requests-list');
            if (!reqSection) return;

            if (pendingRequests && pendingRequests.length > 0) {
                reqSection.classList.remove('hidden');
                reqList.innerHTML = pendingRequests.map(r => `
                    <div class="flex items-center justify-between p-3 rounded-lg bg-neutral-50 border border-neutral-200">
                        <div class="flex items-center gap-2.5">
                            <div class="w-8 h-8 rounded-full bg-neutral-200 text-neutral-800 flex items-center justify-center font-medium text-xs">
                                ${escapeHtml(initialOf(r.requesterName || r.requesterUsername))}
                            </div>
                            <div>
                                <div class="text-xs font-semibold text-neutral-900">${escapeHtml(r.requesterName || r.requesterUsername)}</div>
                                <div class="text-[11px] text-neutral-500">@${escapeHtml(r.requesterUsername)}</div>
                            </div>
                        </div>
                        <div class="flex items-center gap-1.5">
                            <button type="button" data-action="accept" data-id="${r.id}" aria-label="Прийняти" class="p-1.5 rounded-md bg-neutral-900 hover:bg-neutral-800 text-white transition" title="Прийняти">
                                <i data-lucide="check" class="w-3.5 h-3.5"></i>
                            </button>
                            <button type="button" data-action="decline" data-id="${r.id}" aria-label="Відхилити" class="p-1.5 rounded-md text-neutral-500 hover:text-red-600 hover:bg-neutral-100 transition" title="Відхилити">
                                <i data-lucide="x" class="w-3.5 h-3.5"></i>
                            </button>
                        </div>
                    </div>
                `).join('');
            } else {
                reqSection.classList.add('hidden');
            }

            // Friends Grid
            const friendsGrid = document.getElementById('friends-grid');
            if (!friendsGrid) return;

            if (friends.length === 0) {
                friendsGrid.innerHTML = `
                    <div class="col-span-full bg-white p-8 rounded-xl border border-neutral-200 text-center max-w-sm mx-auto">
                        <div class="w-10 h-10 rounded-lg bg-neutral-100 text-neutral-700 flex items-center justify-center mx-auto mb-3">
                            <i data-lucide="users" class="w-5 h-5"></i>
                        </div>
                        <h4 class="text-sm font-semibold text-neutral-900 mb-1">У вас ще немає доданих друзів</h4>
                        <p class="text-xs text-neutral-500">Введіть юзернейм або ID вище, щоб надіслати запит на дружбу.</p>
                    </div>
                `;
            } else {
                friendsGrid.innerHTML = friends.map(f => `
                    <div class="bg-white p-5 rounded-xl border border-neutral-200 flex flex-col justify-between hover:border-neutral-300 transition">
                        <div>
                            <div class="flex items-center justify-between mb-4">
                                <div class="flex items-center gap-3">
                                    <div class="w-10 h-10 rounded-full bg-neutral-100 border border-neutral-200 flex items-center justify-center text-neutral-900 font-semibold text-sm">
                                        ${escapeHtml(initialOf(f.name || f.username))}
                                    </div>
                                    <div>
                                        <h4 class="text-sm font-semibold text-neutral-900">${escapeHtml(f.name || f.username)}</h4>
                                        <span class="text-xs text-neutral-500">@${escapeHtml(f.username)}</span>
                                    </div>
                                </div>
                                <button type="button" data-action="remove" data-id="${f.friendshipId}" aria-label="Видалити з друзів" class="text-neutral-400 hover:text-red-600 transition p-1" title="Видалити з друзів">
                                    <i data-lucide="user-minus" class="w-4 h-4"></i>
                                </button>
                            </div>

                            <div class="text-[11px] text-neutral-500 bg-neutral-50 p-2 rounded-lg border border-neutral-200 mb-4 flex items-center justify-between">
                                <span>У друзях з:</span>
                                <span class="text-neutral-700 font-medium">${parseServerTimestamp(f.since)?.toLocaleDateString('uk-UA') ?? '—'}</span>
                            </div>
                        </div>

                        <!-- Actions -->
                        <div class="flex items-center gap-2 pt-3 border-t border-neutral-200">
                            <button type="button" data-action="meet" data-username="${escapeHtml(f.username)}" class="flex-1 py-1.5 px-3 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white font-medium text-xs transition flex items-center justify-center gap-1.5">
                                <i data-lucide="calendar" class="w-3.5 h-3.5"></i>
                                <span>Зустрітися</span>
                            </button>
                        </div>
                    </div>
                `).join('');
            }

            refreshIcons();
        } catch (err) {
            const grid = document.getElementById('friends-grid');
            if (grid) grid.innerHTML = `<div class="col-span-full py-8 text-center text-red-600 text-xs">${escapeHtml(err.message)}</div>`;
        }
    };

    // The container outlives re-renders, so the handler is assigned, not added
    container.onclick = async (e) => {
        const button = e.target.closest('[data-action]');
        if (!button) return;
        const { action, username } = button.dataset;
        const id = Number(button.dataset.id);

        if (action === 'meet') return planMeetingWith([username]);
        if (action === 'remove' && !await confirmDialog('Видалити цього користувача з друзів?', 'Видалити')) return;

        button.disabled = true;
        try {
            if (action === 'accept') {
                await api.friends.acceptRequest(id);
                toast.success('Запит на дружбу прийнято');
            } else if (action === 'decline') {
                await api.friends.declineRequest(id);
                toast.info('Запит відхилено');
            } else {
                await api.friends.removeFriend(id);
                toast.info('Користувача видалено з друзів');
            }
            window.dispatchEvent(new CustomEvent('data-changed'));
        } catch (err) {
            toast.error(err.message);
        }
        await loadFriendsData();
    };

    document.getElementById('add-friend-form').onsubmit = async (e) => {
        e.preventDefault();
        const input = document.getElementById('friend-search-input');
        const query = input.value.trim().replace(/^@/, '');
        if (!query) return;
        const me = getCurrentUser();
        if (query === me.username || query === String(me.id)) {
            toast.warning('Не можна додати в друзі себе');
            return;
        }
        const submit = e.target.querySelector('button[type="submit"]');
        submit.disabled = true;

        try {
            let targetUserId;
            try {
                targetUserId = (await api.users.getByUsername(query)).id;
            } catch (err) {
                if (err.status !== 404 || !/^\d+$/.test(query)) throw err;
                targetUserId = Number(query);
            }

            await api.friends.sendRequest(targetUserId);
            toast.success(`Запит на дружбу надіслано користувачу "${query}"`);
            input.value = '';
            loadFriendsData();
        } catch (err) {
            toast.error(err.message);
        } finally {
            submit.disabled = false;
        }
    };

    loadFriendsData();
}
