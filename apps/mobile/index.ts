import { createElement } from 'react';
import { registerRootComponent } from 'expo';
import App from './src/App';
import { ErrorBoundary } from './src/components/ErrorBoundary';

registerRootComponent(() => createElement(ErrorBoundary, null, createElement(App)));
