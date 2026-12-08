import { api, isAuthenticated, getCurrentUser } from '../api.js';
import { toast } from './toast.js';
import { escapeHtml, formatDay, formatTimeRange, confirmDialog, refreshIcons } from '../utils.js';
import { describeMeeting, sortMeetings } from '../meeting-state.js';

const STATUS_LABELS = {
    ACCEPTED: { text: 'going', className: 'badge-accepted' },
    DECLINED: { text: 'not going', className: 'badge-declined' },
    PENDING: { text: 'pending', className: 'badge-pending' },
    VOTING: { text: '', className: 'bg-neutral-100 border border-neutral-200 text-neutral-700' }
};

const primaryButton = 'flex-1 py-1.5 px-3 rounded-lg bg-neutral-900 hover:bg-neutral-800 disabled:opacity-60 text-white font-medium text-xs transition flex items-center justify-center gap-1.5';
const quietButton = 'ml-auto p-1.5 rounded-md text-neutral-500 hover:text-red-600 hover:bg-neutral-100 disabled:opacity-60 transition text-xs flex items-center gap-1';

function participantChip(p) {
    const status = STATUS_LABELS[p.status] || STATUS_LABELS.VOTING;
    return `
        <span class="px-2 py-0.5 rounded text-xs ${status.className}">
            @${escapeHtml(p.username)}${status.text ? ` · ${status.text}` : ''}
        </span>
    `;
}

function optionRow(meeting, option, view) {
    return `
        <div class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-neutral-50 border border-neutral-200 text-xs">
            <label class="flex items-center gap-2 flex-1 ${view.canVote ? 'cursor-pointer' : ''}">
                ${view.canVote ? `<input type="checkbox" name="vote-opt-${meeting.id}" value="${option.id}" class="rounded border-neutral-300">` : ''}
                <span>
                    <span class="font-medium text-neutral-900">${formatDay(option.startTime, 'short')}</span>,
                    <span class="text-neutral-600">${formatTimeRange(option.startTime, option.endTime)}</span>
                </span>
            </label>
            <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded bg-white border border-neutral-200 text-neutral-600 text-[11px]">Votes: ${option.votesCount}</span>
                ${view.isOrganizer ? `
                    <button type="button" data-action="finalize" data-option="${option.id}" class="px-2.5 py-1 rounded bg-neutral-900 hover:bg-neutral-800 disabled:opacity-60 text-white font-medium text-xs transition">Choose</button>
                ` : ''}
            </div>
        </div>
    `;
}

function actionBar(view) {
    const buttons = [];

    if (view.canVote) {
        buttons.push(`<button type="button" data-action="vote" class="${primaryButton}"><i data-lucide="vote" class="w-3.5 h-3.5"></i><span>Vote</span></button>`);
    }
    if (view.canAccept) {
        buttons.push(`<button type="button" data-action="accept" class="${primaryButton}"><i data-lucide="check" class="w-3.5 h-3.5"></i><span>${view.isDeclined ? 'Join after all' : 'Accept'}</span></button>`);
    }
    if (view.hasVoted) {
        buttons.push('<span class="text-xs text-neutral-500">Your vote is in, waiting for the organizer</span>');
    }
    if (view.isDeclined && !view.canAccept) {
        buttons.push('<span class="text-xs text-neutral-500">You declined</span>');
    }
    if (view.isOrganizer) {
        buttons.push(`<button type="button" data-action="cancel" class="${quietButton}"><i data-lucide="trash-2" class="w-4 h-4"></i><span>Cancel</span></button>`);
    } else if (view.canDecline) {
        buttons.push(`<button type="button" data-action="decline" class="${quietButton}"><i data-lucide="x-circle" class="w-4 h-4"></i><span>Decline</span></button>`);
    }

    return buttons.length
        ? `<div class="pt-3.5 border-t border-neutral-200 flex flex-wrap items-center gap-2.5">${buttons.join('')}</div>`
        : '';
}

function meetingCard(meeting, view) {
    const badge = view.isPoll
        ? { text: 'Poll', className: 'badge-pending' }
        : view.isPast
            ? { text: 'Past', className: 'bg-neutral-100 border border-neutral-200 text-neutral-600' }
            : { text: 'Scheduled', className: 'badge-accepted' };

    return `
        <article data-meeting="${meeting.id}" class="bg-white p-5 rounded-xl border border-neutral-200 flex flex-col justify-between ${view.isPast ? 'opacity-70' : ''}">
            <div>
                <div class="flex items-center justify-between gap-2 mb-3">
                    <span class="text-[11px] px-2 py-0.5 rounded font-medium ${badge.className}">${badge.text}</span>
                    <span class="text-xs text-neutral-500 truncate">
                        Organizer: <span class="text-neutral-800 font-medium">${view.isOrganizer ? 'You' : escapeHtml(meeting.organizerName)}</span>
                    </span>
                </div>

                <h3 class="text-base font-semibold text-neutral-900 mb-2 break-words">${escapeHtml(meeting.title)}</h3>

                <div class="mb-4">
                    <span class="text-[11px] font-medium text-neutral-500 uppercase tracking-wider block mb-1">Participants</span>
                    <div class="flex flex-wrap gap-1.5">${(meeting.participants || []).map(participantChip).join('')}</div>
                </div>

                ${meeting.startTime ? `
                    <div class="p-3 rounded-lg bg-neutral-50 border border-neutral-200 text-xs text-neutral-800 mb-4 flex items-center gap-3">
                        <div class="w-8 h-8 rounded-md bg-white border border-neutral-200 text-neutral-700 flex items-center justify-center">
                            <i data-lucide="calendar" class="w-4 h-4"></i>
                        </div>
                        <div>
                            <div class="font-medium text-neutral-900">${formatDay(meeting.startTime)}</div>
                            <div class="text-neutral-500 text-[11px]">${formatTimeRange(meeting.startTime, meeting.endTime)}</div>
                        </div>
                    </div>
                ` : ''}

                ${view.isPoll ? `
                    <div class="space-y-2 mb-4">
                        <span class="text-[11px] font-medium text-neutral-600 uppercase tracking-wider block">${view.canVote ? 'Choose the times that suit you' : 'Time options'}</span>
                        ${[...meeting.options]
                            .sort((a, b) => a.startTime.localeCompare(b.startTime))
                            .map((option) => optionRow(meeting, option, view)).join('')}
                    </div>
                ` : ''}
            </div>
            ${actionBar(view)}
        </article>
    `;
}

const emptyState = `
    <div class="col-span-full bg-white p-8 rounded-xl border border-neutral-200 text-center w-full max-w-sm mx-auto">
        <div class="w-10 h-10 rounded-lg bg-neutral-100 text-neutral-700 flex items-center justify-center mx-auto mb-3">
            <i data-lucide="calendar" class="w-5 h-5"></i>
        </div>
        <h4 class="text-sm font-semibold text-neutral-900 mb-1">No meetings in this category</h4>
        <p class="text-xs text-neutral-500 mb-4">Use “Find time” to create a new poll.</p>
        <button type="button" data-action="find-time" class="px-3.5 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-xs font-medium text-white transition">Find a time</button>
    </div>
`;

/** Runs the server call behind a card button. Returns false if the user backed out. */
async function runAction(action, meetingId, button) {
    switch (action) {
        case 'vote': {
            const ids = Array.from(document.querySelectorAll(`input[name="vote-opt-${meetingId}"]:checked`), (cb) => Number(cb.value));
            if (ids.length === 0) {
                toast.warning('Choose at least one option to vote');
                return false;
            }
            await api.meetings.vote(meetingId, ids);
            toast.success('Your vote is in');
            return true;
        }
        case 'finalize':
            if (!await confirmDialog('Confirm this time? The meeting will be fixed for all participants.', 'Confirm')) return false;
            await api.meetings.finalize(meetingId, Number(button.dataset.option));
            toast.success('Meeting time confirmed');
            return true;
        case 'accept':
            await api.meetings.accept(meetingId);
            toast.success('Attendance confirmed');
            return true;
        case 'decline':
            if (!await confirmDialog('Decline this meeting?', 'Decline')) return false;
            await api.meetings.decline(meetingId);
            toast.info('You declined');
            return true;
        case 'cancel':
            if (!await confirmDialog('Cancel this meeting for everyone?', 'Cancel meeting')) return false;
            await api.meetings.cancel(meetingId);
            toast.info('Meeting cancelled');
            return true;
        default:
            return false;
    }
}

export async function renderMeetings(container) {
    if (!isAuthenticated()) {
        container.innerHTML = '<div class="py-12 text-center text-neutral-500 text-sm">Please log in to see your meetings.</div>';
        return;
    }

    const subtabs = [
        { id: 'all', label: 'All', icon: 'calendar' },
        { id: 'polls', label: 'Polls', icon: 'vote' },
        { id: 'finalized', label: 'Scheduled', icon: 'check-circle-2' }
    ];

    container.innerHTML = `
        <div class="space-y-6">
            <div class="bg-white p-6 rounded-xl border border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 class="text-xl font-bold text-neutral-900 tracking-tight">Meetings and polls</h2>
                    <p class="text-xs text-neutral-500 mt-1">Vote for the proposed times or check what is already scheduled.</p>
                </div>
                <button type="button" data-action="find-time" class="px-3.5 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white font-medium text-xs transition flex items-center gap-1.5 self-start sm:self-auto">
                    <i data-lucide="clock" class="w-3.5 h-3.5"></i>
                    <span>Find a time</span>
                </button>
            </div>

            <div class="flex border-b border-neutral-200 space-x-6 text-xs font-medium overflow-x-auto">
                ${subtabs.map((t) => `
                    <button type="button" data-subtab="${t.id}" class="pb-2.5 border-b-2 flex items-center gap-1.5 whitespace-nowrap">
                        <i data-lucide="${t.icon}" class="w-3.5 h-3.5"></i>
                        <span>${t.label}</span>
                    </button>
                `).join('')}
            </div>

            <div id="meetings-list-container" class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div class="col-span-full py-12 text-center text-neutral-400 text-xs">Loading meetings...</div>
            </div>
        </div>
    `;

    const list = container.querySelector('#meetings-list-container');
    let activeSubtab = 'all';
    let meetings = [];
    let pendingIds = new Set();

    const draw = () => {
        container.querySelectorAll('[data-subtab]').forEach((button) => {
            const isActive = button.dataset.subtab === activeSubtab;
            button.classList.toggle('border-neutral-900', isActive);
            button.classList.toggle('text-neutral-900', isActive);
            button.classList.toggle('font-semibold', isActive);
            button.classList.toggle('border-transparent', !isActive);
            button.classList.toggle('text-neutral-500', !isActive);
        });

        const visible = sortMeetings(meetings).filter((m) =>
            activeSubtab === 'all' || (activeSubtab === 'polls' ? !m.startTime : Boolean(m.startTime)));
        const user = getCurrentUser();

        list.innerHTML = visible.length
            ? visible.map((m) => meetingCard(m, describeMeeting(m, user, pendingIds))).join('')
            : emptyState;
        refreshIcons();
    };

    const load = async () => {
        try {
            const [all, pending] = await Promise.all([api.meetings.getAll(), api.meetings.getPending()]);
            meetings = all;
            pendingIds = new Set(pending.map((m) => m.id));
            draw();
        } catch (err) {
            list.innerHTML = `
                <div class="col-span-full text-center py-6">
                    <p class="text-red-600 text-xs mb-3">${escapeHtml(err.message)}</p>
                    <button type="button" data-action="retry" class="px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-medium">Try again</button>
                </div>
            `;
        }
    };

    // The container outlives re-renders, so the handler is assigned, not added
    container.onclick = async (e) => {
        const subtab = e.target.closest('[data-subtab]');
        if (subtab) {
            activeSubtab = subtab.dataset.subtab;
            draw();
            return;
        }

        const button = e.target.closest('[data-action]');
        if (!button) return;
        const { action } = button.dataset;
        if (action === 'find-time') return window.switchTab('common-slots');
        if (action === 'retry') return load();

        const meetingId = Number(button.closest('[data-meeting]').dataset.meeting);
        button.disabled = true;
        try {
            if (await runAction(action, meetingId, button)) {
                window.dispatchEvent(new CustomEvent('data-changed'));
                await load();
            }
        } catch (err) {
            toast.error(err.message);
            await load();
        } finally {
            button.disabled = false;
        }
    };

    refreshIcons();
    await load();
}
