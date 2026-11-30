// Native modules that have no test renderer, replaced for every test.

// react-native-webview looks up its native module on import.
jest.mock('react-native-webview', () => {
  const { View } = jest.requireActual('react-native');
  return { WebView: View, default: View };
});

// expo-audio's player is a native shared object.
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({ replace: jest.fn(), play: jest.fn(), pause: jest.fn() })),
}));
