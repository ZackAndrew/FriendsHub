/**
 * Turns backend error responses (English, sometimes generic) into messages for the user.
 */
const KNOWN_ERRORS = [
    [/^Username '(.+)' is already taken$/, 'Username “$1” is already taken'],
    [/^Email '(.+)' is already taken$/, 'Email “$1” is already registered'],
    [/^Invalid username\/email or password$/, 'Wrong login or password'],
    [/^Friendship active or pending/, 'You are already friends or the request is still pending'],
    [/^Your previous request was declined/, 'Your previous request was declined'],
    [/^User cannot send friendship request to himself$/, 'You cannot add yourself as a friend'],
    [/^User not found/, 'User not found'],
    [/^You already voted$/, 'You have already voted'],
    [/already accepted this meeting/, 'You have already accepted this invitation'],
    [/already DECLINED/, 'You have already declined'],
    [/^Voting for this meeting is already finished$/, 'Voting has already finished'],
    [/not friends with|only to friends/i, 'You can only invite friends'],
    [/^Invalid or missing token$|^Token is invalid$/, 'This link is invalid or has already been used'],
    [/^Token (has|is) expired$/, 'This link has expired'],
    [/^Meeting not found$/, 'Meeting not found — it may have been cancelled']
];

export function errorMessage(status, serverMessage) {
    if (serverMessage && serverMessage !== 'Internal server error') {
        for (const [pattern, translation] of KNOWN_ERRORS) {
            const match = serverMessage.match(pattern);
            if (match) return translation.replace('$1', match[1] ?? '');
        }
        return serverMessage;
    }
    if (status === 502 || status === 503 || status === 504) {
        return 'The server is unavailable. Try again in a minute.';
    }
    return `The request failed (error ${status}). Check the data you entered.`;
}
