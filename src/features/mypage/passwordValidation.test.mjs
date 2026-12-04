import assert from 'node:assert/strict';
import test from 'node:test';
import { isNewPasswordValid } from './passwordValidation.ts';

/** 화면 검증이 백엔드 새 비밀번호의 허용 범위를 그대로 반영하는지 확인합니다. */
test('새 비밀번호는 8~30자이며 백엔드 허용 특수문자를 포함해야 한다', () => {
  assert.equal(isNewPasswordValid('Clean123!'), true);
  assert.equal(isNewPasswordValid('NoSpecial123'), false);
  assert.equal(isNewPasswordValid('Ab1!xyz'), false);
  assert.equal(isNewPasswordValid(`${'a'.repeat(29)}!`), true);
  assert.equal(isNewPasswordValid(`${'a'.repeat(30)}!`), false);
});
