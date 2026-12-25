declare namespace kintone {
  namespace app {
    namespace record {
      function getSideBarDisplayState(): globalThis.Promise<
        'OPEN' | 'CLOSED' | 'HISTORY' | 'COMMENTS'
      >;
      function showSideBar(
        state: 'OPEN' | 'CLOSED' | 'HISTORY' | 'COMMENTS'
      ): globalThis.Promise<void>;
    }
  }
}
