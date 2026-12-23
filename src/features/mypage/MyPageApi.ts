import { apiClient } from '@/api/ApiClient';
import type { MyPageResponse } from '@/api/contracts';

/** 백엔드 프로필 수정 요청 필드는 화면 닉네임을 name으로 매핑하고 이메일을 포함합니다. */
export interface UpdateMyPageRequest {
  email: string | null;
  name: string;
  phoneNumber: string;
}

/** 인증된 회원의 서버 프로필을 가져와 마이페이지를 표시합니다. */
export async function getMyPage(): Promise<MyPageResponse> {
  const { data } = await apiClient.get<MyPageResponse>('/api/mypage');
  return data;
}

/** 수정된 이메일·이름·전화번호를 서버에 저장하고 저장된 응답을 반환합니다. */
export async function updateMyPage(request: UpdateMyPageRequest): Promise<MyPageResponse> {
  const { data } = await apiClient.patch<MyPageResponse>('/api/mypage', request);
  return data;
}

/** 기존 비밀번호 확인을 포함해 백엔드 규칙으로 새 비밀번호 변경을 요청합니다. */
export async function changeMyPassword(currentPassword: string, newPassword: string): Promise<void> {
  await apiClient.patch('/api/mypage/password', { currentPassword, newPassword });
}
