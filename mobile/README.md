# 🌻 FDY Mobile — PWA

> 스마트폰 후면 카메라로 꽃을 촬영하면 AI가 즉시 식별하는 PWA 기반 모바일 꽃 탐지 서비스

[← 프로젝트 전체 보기 (포트폴리오)](../README.md)

---

## Web 버전과의 차이점

| 항목 | Web [`../web`](../web) | Mobile (이 프로젝트) |
|---|---|---|
| 대상 환경 | PC 웹 브라우저 | 모바일 스마트폰 |
| 탐지 방식 | `requestAnimationFrame` 실시간 스트림 | react-webcam `getScreenshot()` 캡처 후 단일 추론 |
| PWA | ❌ | ✅ 홈 화면 설치, 오프라인 캐싱 |
| 로컬 백엔드 | ✅ Express.js (포트 5000) | ❌ 외부 Heroku API 직접 호출 |
| 추가 페이지 | `/about`, `/guide` 포함 | 탐지·결과·쇼핑 핵심 3페이지 |

---

## 주요 기능

| 기능 | 설명 |
|---|---|
| **카메라 캡처 탐지** | 후면 카메라로 촬영한 스크린샷을 AI가 분석, 꽃 종류와 바운딩 박스 표시 |
| **이미지 업로드 탐지** | 갤러리에서 이미지 선택 후 탐지 |
| **꽃 상세 정보** | 탐지 결과 꽃의 학명·서식지·분류 정보 팝업 제공 |
| **모종 쇼핑 검색** | 탐지된 꽃의 모종을 네이버 쇼핑에서 즉시 검색 |
| **신뢰도 임계값 조절** | 슬라이더로 탐지 임계값(0.5 ~ 0.95) 조정 |
| **PWA 설치** | 홈 화면 추가 후 네이티브 앱처럼 실행, 오프라인 캐싱 지원 |

---

## 기술 스택

**Frontend**

| 분류 | 기술 |
|---|---|
| UI 프레임워크 | React 18, React Router v6 |
| AI 추론 | TensorFlow.js (WebGL 백엔드), YOLOv8n |
| UI 컴포넌트 | MUI (Material UI) v5 |
| 카메라 | react-webcam (후면 카메라 고정, `facingMode: "environment"`) |
| PWA | Workbox (Service Worker, StaleWhileRevalidate 캐싱) |
| HTTP | Axios |

**Backend (외부)**

| 역할 | 기술 |
|---|---|
| 꽃 정보 | MongoDB Atlas + Express.js (Heroku 배포) |

---

## 시스템 아키텍처

```
[스마트폰 브라우저 (PWA)]
  ├── react-webcam (후면 카메라)
  │     └── getScreenshot() → Base64 캡처 이미지
  ├── TensorFlow.js (WebGL)   → YOLOv8n 단일 추론
  ├── Canvas API              → 바운딩 박스 렌더링
  └── Axios                   → 꽃 정보 API 호출 (Heroku)

[Service Worker (Workbox)]
  └── 모델 파일·정적 자원 캐싱 → 최초 로드 후 오프라인 실행 가능
```

모델 파일(`yolov8n_web_model`)은 React 빌드 결과물에 포함되어 별도 서버 없이 브라우저에서 직접 로드됩니다.

---

## 화면 구성

| 경로 | 페이지 |
|---|---|
| `/` | 홈 — 서비스 소개 및 시작하기 |
| `/Main` | 탐지 화면 — 후면 카메라 캡처 / 이미지 업로드 |
| `/searchResult` | 꽃 상세 정보 팝업 |
| `/naverShopping/:key` | 모종 쇼핑 검색 결과 |

---

## YOLOv8 추론 파이프라인

Web 버전의 실시간 스트림과 달리, 캡처 이미지 1장에 대해 단일 추론을 실행합니다.

1. **캡처** — react-webcam `getScreenshot()`으로 후면 카메라 스냅샷 (Base64) 획득
2. **전처리** — 캡처 이미지를 정사각형 패딩 후 모델 입력 크기로 리사이즈 및 정규화(÷255)
3. **추론** — `tf.GraphModel.execute()`로 YOLOv8n 단일 실행
4. **후처리** — 출력 텐서 트랜스포즈, 바운딩 박스 좌표 역변환, NMS로 중복 박스 제거
5. **결과 누적** — 캡처마다 탐지된 꽃 목록을 `ClassBar`에 신뢰도와 함께 표시

---

## 컴포넌트 구조

```
src/
├── App.jsx                       # 라우터 설정
├── components/
│   ├── Main.jsx                  # 탐지 핵심 로직 (모델 로드·캡처·추론)
│   ├── ClassBar.jsx              # 탐지된 꽃 신뢰도 바 표시
│   ├── LinearWithValueLabel.jsx  # 모델 로딩 진행률 바
│   ├── SearchAppbar.jsx          # 상단 검색 바
│   ├── SearchResult.jsx          # 꽃 상세 정보 팝업
│   ├── NaverShopping.jsx         # 쇼핑 결과 목록
│   └── Home.jsx                  # 랜딩 페이지
└── utils/
    ├── renderBox.js              # Canvas 바운딩 박스·레이블 렌더링
    ├── flowers.js                # 꽃 정보 API 호출
    └── labels.json               # 102종 꽃 레이블 (한국어)
```

---

## PWA 구성

`src/service-worker.js` (Workbox 기반)으로 다음 리소스를 캐싱합니다.

- 모델 파일 (`yolov8n_web_model/model.json`, `*.bin`)
- 정적 자원 (JS, CSS, 이미지)

최초 로드 이후 오프라인 환경에서도 탐지 기능을 사용할 수 있습니다.

---

## 실행 방법

```bash
# 패키지 설치
npm install

# 개발 서버 시작 (포트 3000)
npm start
```

> - 모델 파일 위치: `public/yolov8n_web_model/model.json`
> - 카메라 접근 권한: HTTPS 또는 localhost 환경 필요
> - 후면 카메라는 실제 모바일 기기에서만 동작합니다 (PC에서는 전면 카메라로 대체)
