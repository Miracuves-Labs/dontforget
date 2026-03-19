export const PERMISSIONS = { ANDROID: { POST_NOTIFICATIONS: 'POST_NOTIFICATIONS' } } as any;
export const RESULTS = { GRANTED: 'granted', DENIED: 'denied', BLOCKED: 'blocked', UNAVAILABLE: 'unavailable' } as any;
export const request = async () => RESULTS.GRANTED;
export const check = async () => RESULTS.GRANTED;
export const openSettings = async () => {};
export default { PERMISSIONS, RESULTS, request, check, openSettings } as any;
