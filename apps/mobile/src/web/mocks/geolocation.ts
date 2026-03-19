export default {
  getCurrentPosition: (success: Function) => success({ coords: { latitude: 0, longitude: 0 } }),
  watchPosition: (success: Function) => { const id = 1; success({ coords: { latitude: 0, longitude: 0 } }); return id; },
  clearWatch: () => {},
} as any;
