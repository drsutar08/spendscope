import { Component, type ReactNode } from 'react';
import { Appearance, Pressable, StyleSheet, Text, View } from 'react-native';
import { clear } from '../lib/storage';
import { themes } from '../theme';

interface State {
  error: Error | null;
  attempt: number;
}

/**
 * Catches a crash while rendering (for example a statement layout the analysis did not expect) and shows a way out
 * instead of a blank screen. Saved statements load on start, so a bad one would crash every launch: "Clear saved
 * statements" removes them (theme, budgets and other settings are kept).
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, attempt: 0 };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    // Stays on this device: there is no error reporting service.
    console.error('ClearStatement crashed while rendering', error, info.componentStack);
  }

  private retry = () => this.setState((s) => ({ error: null, attempt: s.attempt + 1 }));

  private clearAndRetry = async () => {
    await clear();
    this.retry();
  };

  render() {
    if (!this.state.error) return <View key={this.state.attempt} style={styles.fill}>{this.props.children}</View>;
    const t = themes[Appearance.getColorScheme() === 'dark' ? 'dark' : 'light'];
    return (
      <View style={[styles.fill, styles.center, { backgroundColor: t.paper }]} accessibilityRole="alert">
        <Text style={[styles.title, { color: t.ink }]}>Something went wrong</Text>
        <Text style={[styles.body, { color: t.muted }]}>
          ClearStatement hit a problem showing this screen. Your files never left this phone. Try again, and if it keeps
          happening, clear the saved statements and add them again.
        </Text>
        <Text style={[styles.detail, { color: t.muted, borderColor: t.rule }]} numberOfLines={4}>
          {this.state.error.message}
        </Text>
        <Pressable onPress={this.retry} accessibilityRole="button" style={[styles.btn, { backgroundColor: t.accent }]}>
          <Text style={[styles.btnText, { color: t.accentInk }]}>Try again</Text>
        </Pressable>
        <Pressable onPress={this.clearAndRetry} accessibilityRole="button" style={[styles.btn, styles.outline, { borderColor: t.ruleStrong }]}>
          <Text style={[styles.btnText, { color: t.out }]}>Clear saved statements</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { justifyContent: 'center', padding: 28 },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 10 },
  body: { fontSize: 15, lineHeight: 22, marginBottom: 14 },
  detail: { fontSize: 12, fontFamily: 'monospace', borderWidth: StyleSheet.hairlineWidth, borderRadius: 8, padding: 10, marginBottom: 20 },
  btn: { borderRadius: 10, paddingVertical: 13, alignItems: 'center', marginBottom: 10 },
  outline: { borderWidth: 1, backgroundColor: 'transparent' },
  btnText: { fontSize: 16, fontWeight: '600' },
});
