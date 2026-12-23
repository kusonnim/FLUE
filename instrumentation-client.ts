import { initBotId } from 'botid/client/core';

if (process.env.NEXT_PUBLIC_FLUE_BOTID === '1') {
  // Next submits Server Actions to the page that rendered the form.
  initBotId({
    protect: ['/signup', '/login', '/forgot-password', '/diseases/*/review/new', '/reviews/*/edit']
      .map((path) => ({ path, method: 'POST', advancedOptions: { checkLevel: 'basic' } })),
  });
}
