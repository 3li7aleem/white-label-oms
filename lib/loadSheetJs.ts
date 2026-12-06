// Keep SheetJS off the initial bundle and load it from the installed dependency
// only when an Excel action is used.
let loadingPromise: Promise<typeof import('xlsx')> | null = null;

export function loadSheetJs(): Promise<typeof import('xlsx')> {
  if (!loadingPromise) {
    loadingPromise = import('xlsx').catch((error) => {
      loadingPromise = null;
      throw error;
    });
  }
  return loadingPromise;
}
