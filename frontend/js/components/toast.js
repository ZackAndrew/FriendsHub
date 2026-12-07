/**
 * FriendsHub — Minimalist Calm Toast Notification Component
 */
const STYLES = {
    success: { border: 'border-emerald-500', color: 'text-emerald-600', icon: 'check' },
    error: { border: 'border-red-500', color: 'text-red-600', icon: 'alert-triangle' },
    warning: { border: 'border-amber-500', color: 'text-amber-600', icon: 'alert-circle' },
    info: { border: 'border-neutral-400', color: 'text-neutral-600', icon: 'info' }
};

export const toast = {
    show(message, type = 'info', duration = 4000) {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const style = STYLES[type] || STYLES.info;
        const el = document.createElement('div');
        el.setAttribute('role', type === 'error' ? 'alert' : 'status');
        el.className = `pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-lg bg-white border ${style.border} text-neutral-900 shadow-sm text-xs font-medium transition-all transform duration-200 translate-y-1 opacity-0`;
        el.innerHTML = `
            <i data-lucide="${style.icon}" class="w-4 h-4 flex-shrink-0 ${style.color}"></i>
            <span class="flex-1 leading-normal break-words min-w-0"></span>
            <button type="button" aria-label="Закрити" class="text-neutral-400 hover:text-neutral-800 transition text-sm leading-none">&times;</button>
        `;
        // Messages often contain user input, so they are inserted as text
        el.querySelector('span').textContent = message;

        container.appendChild(el);
        if (window.lucide) window.lucide.createIcons();

        requestAnimationFrame(() => el.classList.remove('translate-y-1', 'opacity-0'));

        const close = () => {
            el.classList.add('opacity-0', 'scale-95');
            setTimeout(() => el.remove(), 200);
        };

        el.querySelector('button').addEventListener('click', close);
        if (duration) setTimeout(close, duration);
    },
    success(msg) { this.show(msg, 'success'); },
    error(msg) { this.show(msg, 'error'); },
    warning(msg) { this.show(msg, 'warning'); },
    info(msg) { this.show(msg, 'info'); }
};
