/** 화면 전반에서 공유하는 서비스 분류 키입니다. */
export type ServiceCategory =
  | 'MATTRESS'
  | 'FABRIC'
  | 'MOVE_IN'
  | 'APPLIANCE'
  | 'CONSTRUCTION'
  | 'COMMERCIAL'
  | 'WAX_COATING'
  | 'REGULAR_CLEANING'
  | 'ESTATE_CLEANING';

/** 서비스 분류 키를 사용자가 읽을 한국어 이름으로 변환합니다. */
export const categoryLabels: Record<ServiceCategory, string> = {
  MATTRESS: '매트리스',
  FABRIC: '패브릭 소파 청소',
  MOVE_IN: '입주 청소',
  APPLIANCE: '에어컨·세탁기',
  CONSTRUCTION: '준공 청소',
  COMMERCIAL: '상업 공간 청소',
  WAX_COATING: '왁스 코팅',
  REGULAR_CLEANING: '정기 청소',
  ESTATE_CLEANING: '유품 정리',
};

/** 분류별 메뉴와 카드에 표시할 아이콘입니다. */
export const categoryIcons: Record<ServiceCategory, string> = {
  MATTRESS: '🛏',
  FABRIC: '🧶',
  MOVE_IN: '📦',
  APPLIANCE: '🌀',
  CONSTRUCTION: '🏗',
  COMMERCIAL: '🏢',
  WAX_COATING: '✨',
  REGULAR_CLEANING: '🧹',
  ESTATE_CLEANING: '🗂',
};
