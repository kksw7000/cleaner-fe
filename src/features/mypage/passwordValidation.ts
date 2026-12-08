/** 백엔드와 같은 길이 및 특수문자 규칙을 사전 확인해 불필요한 잘못된 요청을 막습니다. */
export function isNewPasswordValid(password: string): boolean {
  return password.length >= 8 && password.length <= 30 && /[!@#$%^&*(),.?":{}|<>]/.test(password);
}
