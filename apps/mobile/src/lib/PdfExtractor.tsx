import { forwardRef, useCallback, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import type { PdfTextItem } from '@bsa/core';
import { PDF_READER_HTML } from './pdfReaderHtml';
import { PDFJS_ASSETS } from './pdfjsAssets.generated';

export class PdfPasswordError extends Error {
  constructor(public incorrect: boolean) {
    super(incorrect ? 'That password did not open the file.' : 'This PDF is password protected.');
  }
}

export interface PdfExtractorHandle {
  extract(base64: string, password?: string): Promise<PdfTextItem[]>;
}

type Waiter = { resolve: (v: PdfTextItem[]) => void; reject: (e: Error) => void };

export const PdfExtractor = forwardRef<PdfExtractorHandle>(function PdfExtractor(_, ref) {
  const web = useRef<WebView>(null);
  const ready = useRef(false);
  const loadFailed = useRef(false);
  const queue = useRef<(() => void)[]>([]);
  const waiters = useRef(new Map<number, Waiter>());
  const nextId = useRef(1);

  useImperativeHandle(ref, () => ({
    extract(base64, password) {
      return new Promise<PdfTextItem[]>((resolve, reject) => {
        if (loadFailed.current) {
          reject(new Error('The PDF reader could not start on this device. Use a CSV or Excel statement instead.'));
          return;
        }
        const id = nextId.current++;
        waiters.current.set(id, { resolve, reject });
        const run = () =>
          web.current?.injectJavaScript(
            `window.extract(${id}, ${JSON.stringify(base64)}, ${JSON.stringify(password ?? '')}); true;`,
          );
        if (ready.current) run();
        else queue.current.push(run);
      });
    },
  }));

  const onMessage = useCallback((e: WebViewMessageEvent) => {
    let msg: any;
    try {
      msg = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (msg.type === 'ready') {
      ready.current = true;
      queue.current.splice(0).forEach((f) => f());
      return;
    }
    if (msg.type === 'asset') {
      // pdf.js wants a character map or standard font: hand over the bundled copy (null -> not found).
      const data = Object.prototype.hasOwnProperty.call(PDFJS_ASSETS, msg.path) ? PDFJS_ASSETS[msg.path] : null;
      web.current?.injectJavaScript(`window.__asset(${Number(msg.id)}, ${JSON.stringify(data)}); true;`);
      return;
    }
    if (msg.type === 'loadError') {
      loadFailed.current = true;
      waiters.current.forEach((w) => w.reject(new Error('The PDF reader could not start on this device. Use a CSV or Excel statement instead.')));
      waiters.current.clear();
      return;
    }
    const w = waiters.current.get(msg.id);
    if (!w) return;
    waiters.current.delete(msg.id);
    if (msg.type === 'result') {
      w.resolve(
        (msg.items as [string, number, number, number, number][]).map(([str, x, y, wd, page]) => ({ str, x, y, w: wd, page })),
      );
    } else if (msg.name === 'PasswordException') {
      w.reject(new PdfPasswordError(msg.code === 2));
    } else {
      w.reject(new Error('This PDF could not be read. It may be damaged or scanned.'));
    }
  }, []);

  return (
    <View style={styles.hidden} pointerEvents="none">
      <WebView
        ref={web}
        originWhitelist={['*']}
        source={{ html: PDF_READER_HTML, baseUrl: 'https://localhost/' }}
        onMessage={onMessage}
        javaScriptEnabled
        cacheEnabled={false}
        onError={() => (loadFailed.current = true)}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0, left: -10, top: -10 },
});
