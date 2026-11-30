import type { PrintStatus } from '../types/medication';

export interface PrintResult {
  status: PrintStatus;
}

export interface PrintService {
  print(options: { labelSize: '58mm' | '80mm' }): Promise<PrintResult>;
}

export class BrowserPrintService implements PrintService {
  async print(options: { labelSize: '58mm' | '80mm' }): Promise<PrintResult> {
    return new Promise<PrintResult>((resolve) => {
      let settled = false;
      // options consumed via dynamic <style> set by App before calling print()
      void options;

      const afterPrint = () => {
        if (!settled) {
          settled = true;
          window.removeEventListener('afterprint', afterPrint);
          clearTimeout(fallbackTimer);
          resolve({ status: 'dialog_closed' });
        }
      };

      window.addEventListener('afterprint', afterPrint);

      // Fallback: afterprint may not fire on all browsers.
      // Resolve after 500 ms if still pending, without claiming the print succeeded.
      const fallbackTimer = setTimeout(() => {
        if (!settled) {
          settled = true;
          window.removeEventListener('afterprint', afterPrint);
          resolve({ status: 'dialog_closed' });
        }
      }, 500);

      window.print();
    });
  }
}

/**
 * EscPosPrintService — documented stub only.
 * Full implementation is planned for a future release.
 * This class is intentionally not reachable from the production UI.
 */
export class EscPosPrintService implements PrintService {
  async print(options: { labelSize: '58mm' | '80mm' }): Promise<PrintResult> {
    console.warn('EscPosPrintService is not yet implemented.', options);
    return { status: 'unavailable' };
  }
}
