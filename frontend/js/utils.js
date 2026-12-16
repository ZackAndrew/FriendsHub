/**
 * Shared helpers: HTML escaping, date handling, plural forms and a confirm dialog.
 */

const HTML_ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escape any user-provided value before putting it into innerHTML (text or attribute). */
export function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ENTITIES[ch]);
}

export function initialOf(value) {
    const first = Array.from(String(value || '').trim())[0];
    return first ? first.toUpperCase() : '?';
}

const pad = (n) => String(n).padStart(2, '0');

/** yyyy-MM-dd in the browser's time zone. */
export function toDateInput(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * yyyy-MM-ddTHH:mm:ss in the browser's time zone. The backend uses LocalDateTime
 * (wall-clock time without a zone), so Date#toISOString (UTC) must not be used.
 */
export function toLocalDateTime(date) {
    return `${toDateInput(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function addDays(date, days) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Round up to the next half hour so suggested slots start at :00 or :30. */
export function nextHalfHour(date) {
    const result = new Date(date);
    result.setSeconds(0, 0);
    const rest = result.getMinutes() % 30;
    result.setMinutes(result.getMinutes() + (30 - rest));
    return result;
}

/**
 * Parse a timestamp that the server generated itself (createdAt, since).
 * The backend container runs in UTC and sends no zone, so one is added here.
 */
export function parseServerTimestamp(value) {
    if (!value) return null;
    const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(value);
    const date = new Date(hasZone ? value : `${value}Z`);
    return Number.isNaN(date.getTime()) ? null : date;
}

/** "Понеділок, 7 грудня": only the first letter is capital (CSS capitalize would raise every word). */
export function formatDay(value, style = 'long') {
    const text = new Date(value).toLocaleDateString('uk-UA', { weekday: style, day: 'numeric', month: style });
    return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatTime(value) {
    return new Date(value).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
}

export function formatTimeRange(start, end) {
    return `${formatTime(start)} — ${formatTime(end)}`;
}

/** Ukrainian plural: plural(2, 'друг', 'друзі', 'друзів') -> "2 друзі". */
export function plural(count, one, few, many) {
    const mod10 = count % 10;
    const mod100 = count % 100;
    let word = many;
    if (mod10 === 1 && mod100 !== 11) word = one;
    else if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) word = few;
    return `${count} ${word}`;
}

export function refreshIcons() {
    if (window.lucide) window.lucide.createIcons();
}

/** In-page replacement for window.confirm. Resolves to true or false. */
export function confirmDialog(message, confirmLabel = 'Підтвердити') {
    return new Promise((resolve) => {
        const backdrop = document.createElement('div');
        backdrop.className = 'fixed inset-0 bg-neutral-900/40 flex items-center justify-center p-4 z-50';
        backdrop.innerHTML = `
            <div role="alertdialog" aria-modal="true" aria-describedby="confirm-message" class="bg-white w-full max-w-sm rounded-2xl p-5 shadow-lg border border-neutral-200">
                <p id="confirm-message" class="text-sm text-neutral-800 leading-relaxed mb-5">${escapeHtml(message)}</p>
                <div class="flex justify-end gap-2">
                    <button type="button" data-confirm="no" class="px-3.5 py-2 rounded-lg bg-white hover:bg-neutral-50 text-neutral-700 border border-neutral-300 font-medium text-xs">Назад</button>
                    <button type="button" data-confirm="yes" class="px-3.5 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white font-medium text-xs">${escapeHtml(confirmLabel)}</button>
                </div>
            </div>
        `;

        const finish = (result) => {
            document.removeEventListener('keydown', onKey);
            backdrop.remove();
            resolve(result);
        };
        const onKey = (e) => {
            if (e.key === 'Escape') finish(false);
        };

        backdrop.addEventListener('click', (e) => {
            const button = e.target.closest('[data-confirm]');
            if (button) finish(button.dataset.confirm === 'yes');
            else if (e.target === backdrop) finish(false);
        });
        document.addEventListener('keydown', onKey);
        document.body.appendChild(backdrop);
        backdrop.querySelector('[data-confirm="no"]').focus();
    });
}
