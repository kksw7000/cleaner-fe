import type { ServiceCategory } from '@/data/serviceCatalog';

/** 카테고리 화면에서 작업 사진을 페이지 단위로 보여주는 이미지 경로 목록입니다. */
export const categoryPhotos: Record<ServiceCategory, string[]> = {
  MATTRESS: [
    '/images/services/mattress/매트4.jpg',
    '/images/services/mattress/매트5.jpg',
  ],
  FABRIC: [
    '/images/services/fabric/소파1.jpg',
    '/images/services/fabric/소파2.jpg',
    '/images/services/fabric/소파8.jpg',
    '/images/services/fabric/소파9.jpg',
  ],
  MOVE_IN: [
    '/images/services/movein/쓰레기집 청소1.jpg',
    '/images/services/movein/쓰레기집 청소2.jpg',
  ],
  APPLIANCE: [
    '/images/services/appliance/에어컨 청소1.jpg',
    '/images/services/appliance/에어컨 청소2.jpg',
    '/images/services/appliance/에어컨 청소 3.jpg',
    '/images/services/appliance/에어컨 청소4.jpg',
  ],
  CONSTRUCTION: [
    '/images/services/construction/준공청소1.jpg',
    '/images/services/construction/준공청소2.jpg',
  ],
  COMMERCIAL: [
    '/images/services/commercial/상가청소1.jpg',
    '/images/services/commercial/상가청소2.jpg',
    '/images/services/commercial/상가청소3.jpg',
    '/images/services/commercial/상가청소4.jpg',
    '/images/services/commercial/상가청소5.jpg',
    '/images/services/commercial/상가청소6.jpg',
    '/images/services/commercial/상가청소7.jpg',
    '/images/services/commercial/상가청소8.jpg',
  ],
  WAX_COATING: [
    '/images/services/coating/광택1.jpg',
    '/images/services/coating/광택2.jpg',
    '/images/services/coating/광택3.jpg',
    '/images/services/coating/광택4.jpg',
    '/images/services/coating/광택5.jpg',
    '/images/services/coating/광택6.jpg',
    '/images/services/coating/광택7.jpg',
  ],
  REGULAR_CLEANING: [
    '/images/services/regularcleaning/정기청소1.jpg',
    '/images/services/regularcleaning/정기청소2.jpg',
  ],
  ESTATE_CLEANING: [
    '/images/services/estatecleaning/유품정리1.jpg',
    '/images/services/estatecleaning/유품정리2.jpg',
    '/images/services/estatecleaning/유품정리3.jpg',
    '/images/services/estatecleaning/유품정리4.jpg',
  ],
};
