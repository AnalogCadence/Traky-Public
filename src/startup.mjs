// Show the app chrome immediately; never treat partially restored state as an empty account.
export function startupContentReady(storageReady, sessionRestored) {
 return Boolean(storageReady && sessionRestored);
}

// Real rows always take priority over a background fetch. A pending first
// response is deliberately silent: it must not flash a no-shows message.
export function queuePresentation({rowCount,loading,failed,connected,followedCount}) {
 if(rowCount>0)return 'rows';
 if(loading)return 'silent';
 if(failed)return 'retry';
 if(connected)return 'account-empty';
 return followedCount>0?'caught-up':'connect';
}
