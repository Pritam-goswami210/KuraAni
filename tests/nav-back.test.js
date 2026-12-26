import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAndroidBack, isHomePath, isHistoryPath } from '../src/nav-back.js';

test('Back from History always goes to Home, even with history available', () => {
  assert.equal(resolveAndroidBack({ pathname: '/history', canGoBack: true }), 'home');
  assert.equal(resolveAndroidBack({ pathname: '/history', canGoBack: false }), 'home');
  assert.equal(resolveAndroidBack({ pathname: '/history/episodes', canGoBack: true }), 'home');
  assert.equal(isHistoryPath('/history'), true);
  assert.equal(isHistoryPath('/history-old'), false);
});

test('Back from an inner section follows the previous section when it exists', () => {
  assert.equal(resolveAndroidBack({ pathname: '/my-list', canGoBack: true }), 'back');
  assert.equal(resolveAndroidBack({ pathname: '/schedule', canGoBack: true }), 'back');
  assert.equal(resolveAndroidBack({ pathname: '/anime/123', canGoBack: true }), 'back');
  assert.equal(resolveAndroidBack({ pathname: '/profile', canGoBack: true }), 'back');
});

test('Back from an inner section with no previous page goes to Home', () => {
  assert.equal(resolveAndroidBack({ pathname: '/my-list', canGoBack: false }), 'home');
  assert.equal(resolveAndroidBack({ pathname: '/anime/123', canGoBack: false }), 'home');
});

test('Back on Home exits the app normally', () => {
  assert.equal(resolveAndroidBack({ pathname: '/', canGoBack: false }), 'exit');
  assert.equal(resolveAndroidBack({ pathname: '/discover', canGoBack: true }), 'exit');
  assert.equal(isHomePath('/'), true);
  assert.equal(isHomePath('/discover'), true);
  assert.equal(isHomePath('/my-list'), false);
});

test('multiple sections walk back one step at a time, then exit at Home', () => {
  const stack = ['/', '/my-list', '/upcoming', '/schedule'];
  const actions = [];
  while (stack.length > 1) {
    const pathname = stack[stack.length - 1];
    const action = resolveAndroidBack({ pathname, canGoBack: stack.length > 1 });
    actions.push(action);
    if (action === 'back') stack.pop();
    else if (action === 'home') stack.length = 0, stack.push('/');
    else break;
  }
  const finalAction = resolveAndroidBack({ pathname: stack[0], canGoBack: false });
  assert.deepEqual(actions, ['back', 'back', 'back']);
  assert.equal(finalAction, 'exit');
});
