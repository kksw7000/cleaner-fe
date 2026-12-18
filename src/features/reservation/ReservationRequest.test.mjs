import assert from 'node:assert/strict';
import test from 'node:test';
import { toReservationCreateRequest } from './ReservationRequest.ts';

/** 예약 입력을 기존 요청 DTO로만 변환하는지 검증합니다. */
test('상품 카테고리를 보내고 LocalDateTime 문자열을 UTC 변환 없이 구성한다', () => {
  const request = toReservationCreateRequest({
    serviceCategories: ['MATTRESS', 'FABRIC'],
    date: '2026-11-30',
    time: '10:00',
    zonecode: '04524',
    roadAddress: '서울시 중구 세종대로 110',
    jibunAddress: '서울시 중구 태평로1가 31',
    detailAddress: '101동 1001호',
    parkingAvailable: true,
    contactName: ' 홍길동 ',
    contactPhone: '010-1234-5678',
    requestNote: '  ',
  });

  assert.deepEqual(request, {
    serviceCategories: ['MATTRESS', 'FABRIC'],
    scheduledAt: '2026-11-30T10:00:00',
    address: '서울시 중구 세종대로 110 101동 1001호',
    zonecode: '04524',
    roadAddress: '서울시 중구 세종대로 110',
    jibunAddress: '서울시 중구 태평로1가 31',
    detailAddress: '101동 1001호',
    parkingAvailable: true,
    contactName: '홍길동',
    contactPhone: '010-1234-5678',
    requestNote: null,
  });
  assert.equal('serviceId' in request, false);
  assert.equal('email' in request, false);
  assert.equal(request.scheduledAt.endsWith('Z'), false);
});
