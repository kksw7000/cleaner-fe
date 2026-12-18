/** 다음 우편번호 검색 결과 중 예약 주소 입력에 필요한 항목입니다. */
export interface DaumPostcodeData {
  zonecode: string;
  roadAddress: string;
  jibunAddress: string;
}

/** 다음 우편번호 위젯에서 사용하는 콜백과 생성자 타입입니다. */
interface DaumPostcodeConstructor {
  new (options: {
    oncomplete: (data: DaumPostcodeData) => void;
    onclose: (state: string) => void;
  }): {
    embed: (element: HTMLElement) => void;
  };
}

declare global {
  interface Window {
    daum?: {
      Postcode: DaumPostcodeConstructor;
    };
  }
}

const postcodeScriptUrl = 'https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
let postcodeScriptPromise: Promise<void> | null = null;

/** 공식 스크립트를 한 번만 로드하고, 실패 시 다음 시도에서 다시 불러올 수 있게 합니다. */
function loadPostcodeScript(): Promise<void> {
  if (window.daum?.Postcode) return Promise.resolve();
  if (postcodeScriptPromise) return postcodeScriptPromise;

  postcodeScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = postcodeScriptUrl;
    script.async = true;
    script.onload = () => {
      if (window.daum?.Postcode) {
        resolve();
        return;
      }
      postcodeScriptPromise = null;
      reject(new Error('우편번호 검색 서비스를 초기화하지 못했습니다.'));
    };
    script.onerror = () => {
      postcodeScriptPromise = null;
      script.remove();
      reject(new Error('우편번호 검색 스크립트를 불러오지 못했습니다.'));
    };
    document.head.appendChild(script);
  });

  return postcodeScriptPromise;
}

/** 스크립트를 준비한 뒤 검색 결과와 닫힘 이벤트를 호출 화면에 전달합니다. */
export async function embedDaumPostcode(
  element: HTMLElement,
  onComplete: (data: DaumPostcodeData) => void,
  onClose: () => void,
  isActive: () => boolean,
): Promise<void> {
  await loadPostcodeScript();
  if (!isActive()) return;

  const Postcode = window.daum?.Postcode;
  if (!Postcode) throw new Error('우편번호 검색 서비스를 초기화하지 못했습니다.');
  new Postcode({
    oncomplete: onComplete,
    onclose: () => onClose(),
  }).embed(element);
}
