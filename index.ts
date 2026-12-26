// Entry point for the Expo app.
// Connects the root App component to Expo Go, native builds, and web.
import { registerRootComponent } from 'expo';

import App from './App';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App).
// It also sets up the right environment for both Expo Go and native builds.
registerRootComponent(App);
