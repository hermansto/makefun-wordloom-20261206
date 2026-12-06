// Input only: the keyboard and the mouse become the small set of actions the game acts on.
// Typing edits the word; Enter rings it up; Space starts or advances a screen; H asks for a hint.
export const ACTION_NONE = 0;
export const ACTION_CONFIRM = 1;
export const ACTION_BACK = 2;
export const ACTION_HINT = 4;

const LETTER = /^[a-zA-Z]$/;

export function createInput(onLetter) {
  const actions = { pending: ACTION_NONE };

  function press(action) {
    actions.pending |= action;
  }

  window.addEventListener('keydown', (event) => {
    if (LETTER.test(event.key)) {
      onLetter(event.key.toLowerCase());
      event.preventDefault();
      return;
    }
    if (event.key === 'Backspace' || event.key === 'Delete') {
      press(ACTION_BACK);
      event.preventDefault();
    } else if (event.key === 'Enter') {
      press(ACTION_CONFIRM);
      event.preventDefault();
    } else if (event.key === ' ' || event.key === 'Spacebar') {
      press(ACTION_CONFIRM);
      event.preventDefault();
    } else if (event.key === 'h' || event.key === 'H') {
      press(ACTION_HINT);
      event.preventDefault();
    }
  });

  return {
    press,
    take() {
      const taken = actions.pending;
      actions.pending = ACTION_NONE;
      return taken;
    },
  };
}
