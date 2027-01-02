export function queueSocketEvent(socket, task) {
  const run = socket.data.eventChain.then(task, task);
  socket.data.eventChain = run.catch(() => {});
  return run;
}

export function withHistoryLock(state, task) {
  const run = state.historyChain.then(task, task);
  state.historyChain = run.catch(() => {});
  return run;
}

export function runHistoryTransition(state, task) {
  const run = state.transition.then(task, task);
  state.transition = run.catch(() => {});
  return run;
}
