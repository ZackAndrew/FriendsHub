/**
 * FriendsHub API client and session state.
 *
 * Every module must import this file by the same URL (no ?v= suffixes):
 * a different URL creates a second module instance with its own session.
 */
import { demoUser, handleDemoRequest } from './demo.js';
import { errorMessage } from './errors.js';

const TOKEN_KEY = 'fh_token';
const USER_KEY = 'fh_user';
const DEMO_KEY = 'fh_demo_mode';

function readStoredUser() {
    try {
        return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch {
        return null;
    }
}

let authToken = localStorage.getItem(TOKEN_KEY);
let currentUser = readStoredUser();
let demoMode = localStorage.getItem(DEMO_KEY) === 'true';

export function parseJwt(token) {
    try {
        const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        return JSON.parse(new TextDecoder().decode(bytes));
    } catch {
        return null;
    }
}

const isExpired = (token) => {
    const exp = parseJwt(token)?.exp;
    return !exp || exp * 1000 <= Date.now();
};

export function setAuth(token, user) {
    authToken = token;
    currentUser = user;
    if (token) {
        localStorage.setItem(TOKEN_KEY, token);
        localStorage.setItem(USER_KEY, JSON.stringify(user));
    } else {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
    }
}

function setDemoMode(value) {
    demoMode = value;
    localStorage.setItem(DEMO_KEY, String(value));
}

export function getDemoMode() {
    return demoMode;
}

const notifyAuthChanged = () => window.dispatchEvent(new CustomEvent('auth-changed'));

export function loginDemoUser() {
    setDemoMode(true);
    setAuth('demo-token', demoUser);
    notifyAuthChanged();
}

export function logout() {
    setDemoMode(false);
    setAuth(null, null);
    notifyAuthChanged();
}

export function getCurrentUser() {
    return currentUser;
}

export function isAuthenticated() {
    return Boolean(authToken && currentUser);
}

// Drop a stored session that can no longer work (expired, leftover demo token or no profile)
if (!demoMode && authToken && (isExpired(authToken) || !currentUser?.id)) {
    setAuth(null, null);
}

async function request(endpoint, options = {}) {
    const isPublic = endpoint.startsWith('/api/auth/');
    if (demoMode && !isPublic) {
        return handleDemoRequest(endpoint, options);
    }

    const token = isPublic ? null : authToken;
    const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers
    };

    let response;
    try {
        response = await fetch(endpoint, { ...options, headers });
    } catch {
        throw new Error('Cannot reach the server. Check your connection and try again.');
    }

    if (response.status === 401 && token) {
        // Several requests may fail at once; only the first one ends the session
        if (token === authToken) {
            logout();
            window.dispatchEvent(new CustomEvent('session-expired'));
        }
        throw new Error('Your session has expired. Please log in again.');
    }

    const text = await response.text();
    const isJson = (response.headers.get('content-type') || '').includes('application/json');
    const data = isJson && text ? JSON.parse(text) : null;

    if (!response.ok) {
        const error = new Error(errorMessage(response.status, data?.error));
        error.status = response.status;
        throw error;
    }

    return data ?? (text || null);
}

const send = (method, endpoint, body) =>
    request(endpoint, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

async function signIn(endpoint, body) {
    const result = await send('POST', endpoint, body);
    setDemoMode(false);
    setAuth(result.token, result.user);
    return result;
}

export const api = {
    auth: {
        login: (credentials) => signIn('/api/auth/login', credentials),
        register: (userData) => signIn('/api/auth/register', userData),
        requestPasswordReset: (data) => send('POST', '/api/auth/password-reset/request', data),
        confirmPasswordReset: (data) => send('POST', '/api/auth/password-reset/confirm', data)
    },
    routines: {
        get: () => request('/api/routines'),
        save: (list) => send('PUT', '/api/routines', list)
    },
    availability: {
        calculate: (params) => send('POST', '/api/availability/calculate', params)
    },
    meetings: {
        getAll: () => request('/api/meeting/my'),
        getPending: () => request('/api/meeting/pending'),
        createDirect: (meeting) => send('POST', '/api/meeting', meeting),
        propose: (proposal) => send('POST', '/api/meeting/propose', proposal),
        vote: (id, optionIds) => send('POST', `/api/meeting/${id}/vote`, { selectedOptionIds: optionIds }),
        finalize: (id, optionId) => send('POST', `/api/meeting/${id}/finalize?winningOptionId=${optionId}`),
        accept: (id) => send('PATCH', `/api/meeting/${id}/accept`),
        decline: (id) => send('PATCH', `/api/meeting/${id}/decline`),
        cancel: (id) => send('DELETE', `/api/meeting/${id}/cancel`)
    },
    friends: {
        getAll: () => request('/api/friends'),
        getPendingRequests: () => request('/api/friends/pending'),
        sendRequest: (userId) => send('POST', `/api/friends/request/${userId}`),
        acceptRequest: (id) => send('PATCH', `/api/friends/requests/${id}/accept`),
        declineRequest: (id) => send('PATCH', `/api/friends/requests/${id}/decline`),
        removeFriend: (id) => send('PATCH', `/api/friends/request/${id}/removeFriend`)
    },
    users: {
        getByUsername: (username) => request(`/api/users/by-username/${encodeURIComponent(username)}`)
    },
    notifications: {
        getAll: (unreadOnly = false) => request(`/api/notifications?unreadOnly=${unreadOnly}`),
        getUnreadCount: () => request('/api/notifications/unread-count'),
        markAsRead: (id) => send('PATCH', `/api/notifications/${id}/read`),
        markAllAsRead: () => send('PATCH', '/api/notifications/read-all')
    }
};
