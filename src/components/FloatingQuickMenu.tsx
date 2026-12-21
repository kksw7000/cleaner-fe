import { useState } from 'react';
import { MessageCircleMore, MessageSquareText } from 'lucide-react';

/** 포인터나 키보드 포커스가 메뉴 영역에 머무는 동안 연락처 메뉴를 펼쳐 둡니다. */
export default function FloatingQuickMenu() {
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isTouchOpen, setIsTouchOpen] = useState(false);
  const isOpen = isHovered || isFocused || isTouchOpen;

  return (
    <nav
      aria-label="빠른 상담 메뉴"
      className="fixed bottom-6 right-6 z-[9999]"
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setIsHovered(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') setIsHovered(false);
      }}
      onFocusCapture={(event) => {
        if (event.target instanceof HTMLElement && event.target.matches(':focus-visible')) {
          setIsFocused(true);
        }
      }}
      onBlurCapture={(event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
          setIsFocused(false);
        }
      }}
    >
      <div className="flex flex-col items-end">
        <div
          id="floating-quick-menu-actions"
          aria-hidden={!isOpen}
          className={`flex origin-bottom flex-col gap-3 overflow-hidden transition-[max-height,opacity,transform,margin] duration-200 ${
            isOpen
              ? 'mb-3 max-h-[174px] scale-y-100 opacity-100'
              : 'pointer-events-none mb-0 max-h-0 scale-y-0 opacity-0'
          }`}
        >
          <a
            href="https://blogsms.net/010-2602-0993"
            aria-label="문자 상담"
            title="문자 상담"
            tabIndex={isOpen ? 0 : -1}
            className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-blue-600 text-white shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:h-[50px] sm:w-[50px]"
          >
            <MessageSquareText aria-hidden="true" className="h-4 w-4 sm:h-6 sm:w-6" />
          </a>
          <a
            href="https://open.kakao.com/o/swypp6wc"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="카카오톡 채널 상담 (새 탭)"
            title="카카오톡 채널 상담"
            tabIndex={isOpen ? 0 : -1}
            className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-[#795548] shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#795548] sm:h-[50px] sm:w-[50px]"
          >
            <img src="/images/kakaoicon.svg" alt="" aria-hidden="true" className="h-[18px] w-[18px] sm:h-[26px] sm:w-[26px]" />
          </a>
          <a
            href="https://blog.naver.com/colorous"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="네이버 블로그 (새 탭)"
            title="네이버 블로그"
            tabIndex={isOpen ? 0 : -1}
            className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-[#03C75A] text-white shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#03C75A] sm:h-[50px] sm:w-[50px]"
          >
            <img src="/images/naver.svg" alt="" aria-hidden="true" className="h-4 w-4 brightness-0 invert sm:h-6 sm:w-6" />
          </a>
        </div>
        <button
          type="button"
          aria-label="상담 메뉴"
          aria-expanded={isOpen}
          aria-controls="floating-quick-menu-actions"
          onPointerUp={(event) => {
            // 터치 입력만 별도로 토글해 마우스 호버와 키보드 포커스 동작을 유지합니다.
            if (event.pointerType === 'touch') {
              setIsFocused(false);
              setIsTouchOpen((open) => !open);
            }
          }}
          className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-slate-800 text-white shadow-lg transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-800 sm:h-[50px] sm:w-[50px]"
        >
          <MessageCircleMore aria-hidden="true" className="h-4 w-4 sm:h-6 sm:w-6" />
        </button>
      </div>
    </nav>
  );
}
