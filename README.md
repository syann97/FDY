# 🌻 FDY — 꽃 탐지 및 정보 제공 서비스

> YOLOv8 커스텀 모델로 꽃을 실시간 탐지하고, 꽃말·관리법·쇼핑 정보를 제공하는 AI 기반 웹 서비스

![메인 화면](assets/main_banner.png)

**2023학년도 한경국립대학교 캡스톤디자인 졸업작품 | Bright Makers Expo 2023 🏆 우수상**

---

## 📌 프로젝트 개요

| 항목 | 내용 |
|---|---|
| 진행 기간 | 2023.03.02 ~ 2023.11.14 |
| 팀 구성 | 백엔드 1명 (이유진), 프론트엔드 + AI 1명 (안세영) |
| 지도교수 | 김삼근 교수 · 한경국립대학교 컴퓨터응용수학부 |
| 수상 | Bright Makers Expo 2023 우수상 |

공원이나 식물원에서 꽃 정보를 알고 싶을 때 팻말이 없거나 파손되어 정보를 찾기 어려운 경험에서 출발했습니다. 스마트폰이나 PC로 꽃을 촬영하면 AI가 즉시 꽃 이름과 정보를 제공하는 서비스를 개발했습니다.

**핵심 기능 3가지**

1. **(AI 식별)** YOLOv8 커스텀 모델로 실시간 꽃 이미지 탐지 — 102종 식별
2. **(정보 제공)** 탐지된 꽃의 이름, 학명, 서식지, 분류 등 상세 정보 제공
3. **(쇼핑 연동)** 네이버 쇼핑 API를 통한 관련 모종·씨앗 상품 검색

---

## 🗂 레포지토리 구조

이 프로젝트는 하나의 서비스(FDY)를 두 환경에 맞게 구현한 **모노레포** 구조입니다.

```
FDY/
├── web/      # PC 브라우저 — 실시간 웹캠 스트림 탐지 + Express 백엔드
└── mobile/   # 모바일 PWA  — 후면 카메라 캡처 탐지 + 오프라인 지원
```

| 항목 | [`web/`](./web) | [`mobile/`](./mobile) |
|---|---|---|
| 대상 환경 | PC 웹 브라우저 | 모바일 스마트폰 |
| 탐지 방식 | `requestAnimationFrame` 실시간 스트림 | react-webcam 캡처 후 단일 추론 |
| PWA | ❌ | ✅ 홈 화면 설치, 오프라인 캐싱 |
| 백엔드 | ✅ Express.js (로컬 포트 5000) | ❌ 외부 Heroku API 호출 |
| 추가 페이지 | `/about`, `/guide` 포함 | 탐지·결과·쇼핑 핵심 3페이지 |

---

## 🎯 프로젝트 목표 (R&D)

단순 기능 구현을 넘어, **당시 최신 객체 탐지 알고리즘인 YOLOv8의 성능 벤치마킹과 기술 검증**을 주목적으로 개발했습니다.

- YOLOv8 모델 커스텀 학습 및 mAP 성능 벤치마킹
- 데이터셋 전처리·증강 파이프라인 구축
- PyTorch 학습 모델 → 브라우저 추론 환경까지의 전체 배포 파이프라인 검증

**꽃 도메인을 선택한 이유**

단순 객체(사람, 자동차)가 아닌, 같은 종 내에서도 품종이 다양하고 종이 다르더라도 색상·형태가 유사한 꽃 도메인을 선택하여, 모델이 세밀한 시각적 차이를 얼마나 잘 구분하는지 검증했습니다.

---

## 🏗 시스템 아키텍처

![시스템 아키텍처](assets/architecture.png)

```
[브라우저 / 모바일 PWA]
  ├── TensorFlow.js (WebGL 백엔드)  → YOLOv8n 추론
  ├── Canvas API                    → 바운딩 박스 렌더링
  └── Axios                         → 꽃 정보 · 쇼핑 API 호출

[Heroku 백엔드 (Express.js)]
  ├── GET /flowers                  → MongoDB Atlas 꽃 정보 조회
  └── GET /naver-shopping           → 네이버 쇼핑 API 프록시 (모종 필터링)

[MongoDB Atlas]
  └── flowers 컬렉션                → flowername, flowername_kr,
                                      habitat, binomialName, classification
```

**모델 변환 파이프라인**

```
YOLOv8 (PyTorch)  →  ONNX  →  TensorFlow SavedModel  →  TensorFlow.js
```

---

## 🛠 기술 스택

**Frontend**

| 분류 | 기술 |
|---|---|
| UI 프레임워크 | React 18, React Router v6 |
| AI 추론 | TensorFlow.js (WebGL 백엔드) |
| UI 컴포넌트 | MUI (Material UI) v5 |
| 카메라 (web) | 네이티브 `getUserMedia` API |
| 카메라 (mobile) | react-webcam (후면 카메라 고정) |
| PWA (mobile) | Workbox (Service Worker, StaleWhileRevalidate) |
| HTTP 클라이언트 | Axios |

**Backend**

| 분류 | 기술 |
|---|---|
| 서버 | Node.js, Express.js |
| 데이터베이스 | MongoDB Atlas (Mongoose ODM) |
| 외부 API | 네이버 쇼핑 Open API |
| 배포 | Heroku (백엔드), Netlify (프론트엔드) |

**AI / ML**

| 분류 | 기술 |
|---|---|
| 모델 | YOLOv8n (커스텀 학습) |
| 학습 환경 | Google Colab, Python, PyTorch |
| 데이터셋 | Oxford 102 Flowers + 국내 크롤링 3,000장 |
| 데이터 도구 | Roboflow (어노테이션, 증강) |
| 모델 변환 | ONNX → TensorFlow.js |

---

## ⚙️ 핵심 구현 및 트러블슈팅

### 1. 모델 변환 파이프라인 구축 (PyTorch → TensorFlow.js)

**문제**

AI 기능을 별도 서버 없이 브라우저에서 직접 실행하려면 TensorFlow.js 모델이 필요했습니다. 그러나 YOLOv8은 공식적으로 `tfjs` 내보내기를 지원하지 않았습니다.

![YOLOv8 tfjs 미지원 오류](assets/tfjs_export_error.png)

**해결**

ONNX를 중간 포맷으로 활용하는 `PyTorch → ONNX → TensorFlow SavedModel → TensorFlow.js` 4단계 변환 파이프라인을 직접 구축했습니다. 각 변환 단계에서 모델 가중치와 구조 손실을 최소화하며 웹 호환 포맷으로 변환했습니다.

![변환 파이프라인 세팅 화면](assets/conversion_pipeline.png)

**성과**

- GPU 서버 없이 AI 모델을 **100% 클라이언트(브라우저)에서 실행** → 서버 비용 절감
- 사용자 이미지가 서버로 전송되지 않으므로 **응답 속도와 개인정보 보안 극대화**

---

### 2. 데이터셋 구축 및 증강으로 모델 정확도 향상

**문제**

초기 Oxford Flower Dataset 원본만으로 학습했을 때 mAP **65.1%** 에 머물렀습니다. 실서비스 적용 기준인 85% 이상에 미달했습니다.

**해결**

3단계 데이터 보강을 수행했습니다.

1. **데이터 확보:** 국내 꽃 이미지 약 3,000장 추가 크롤링 → Kaggle 데이터셋과 병합, 총 **8,000장 이상** 확보
2. **정밀 어노테이션:** Roboflow로 전체 데이터에 **폴리곤 어노테이션** 적용, 복잡한 꽃 형태를 정밀 라벨링
3. **데이터 증강:** 회전·노출 조절·노이즈 추가 옵션으로 학습 데이터를 원본 대비 **2배(약 16,000장)** 로 확장

![데이터셋 개선 전후 Confusion Matrix](assets/dataset_comparison.png)
![mAP50-95 학습 그래프](assets/map_graph.png)
![Roboflow 데이터 증강 화면](assets/data_augmentation.png)

**성과**

mAP **65.1% → 88.2%** 로 **23.1%p 향상**. 견고한 데이터 파이프라인이 모델 실용성 확보에 결정적 역할을 한다는 것을 직접 검증했습니다.

---

### 3. React 컴포넌트 설계 개선을 통한 메모리 누수 해결

**문제**

AI 탐지 페이지에서 다른 페이지로 이동했을 때, **웹캠 LED가 꺼지지 않고 계속 활성화**되는 현상을 발견했습니다. 컴포넌트 unmount 후에도 `MediaStream`이 메모리에서 해제되지 않는 심각한 **메모리 누수(Memory Leak)** 였습니다.

근본 원인은 웹캠 제어 로직이 상위 `Main` 컴포넌트에 직접 구현되어 있어 생명주기 관리가 불가능한 구조였습니다.

![메모리 누수 현상 — 페이지 이동 후에도 웹캠 LED 활성화](assets/memory_leak.png)

**해결**

컴포넌트 아키텍처부터 리팩토링하는 2단계 접근을 택했습니다.

**① 관심사 분리:** 웹캠 제어 로직을 독립 `ButtonHandler` 컴포넌트로 분리. `Main`은 props로 ref만 전달하고, 웹캠의 생성·소멸은 `ButtonHandler`가 전담

```jsx
// ButtonHandler.jsx — 컴포넌트 언마운트 시 MediaStream 명시적 해제
useEffect(() => {
  const currentCameraRef = cameraRef.current;
  return () => {
    if (streaming === "camera") {
      webcam.close(currentCameraRef); // track.stop() 호출로 스트림 완전 해제
      currentCameraRef.style.display = "none";
    }
  };
}, [streaming, cameraRef, webcam]);
```

```js
// webcam.js — MediaStream 트랙을 명시적으로 stop()
close = (videoRef) => {
  if (videoRef.srcObject) {
    videoRef.srcObject.getTracks().forEach((track) => track.stop());
    videoRef.srcObject = null;
  }
};
```

**② 생명주기 관리:** `useEffect` cleanup 함수에서 활성 `MediaStream`을 명시적으로 `stop()` 처리

![ButtonHandler 컴포넌트 분리 구조](assets/component_refactor.png)

**성과**

- 메모리 누수 완전 해결 → 브라우저 비정상 느려짐·다운 현상 방지
- 컴포넌트 역할 명확화로 코드 **재사용성과 유지보수성** 향상

---

### 4. 유연한 입력 인터페이스 구축

어떤 환경에서도 AI 모델을 사용할 수 있도록 세 가지 입력 방식을 모두 구현했습니다.

| 방식 | 구현 상세 |
|---|---|
| **이미지 업로드** | `<input type="file">` → `URL.createObjectURL()` → `detectFrame()` 단일 추론 |
| **실시간 스트림** | `getUserMedia()` → `<video>` → `requestAnimationFrame` 루프로 `detectVideo()` 반복 |
| **사진 캡처** (mobile) | react-webcam `getScreenshot()` → Base64 이미지 → `detectFrame()` 단일 추론 |

---

### 5. AI 모델 로딩 UX 개선

**문제**

YOLOv8 모델 파일(수십 MB)의 크기로 인해 페이지 진입 시 초기 로딩 지연이 발생했고, 사용자가 화면이 멈춘 것으로 오인하는 문제가 있었습니다.

**해결**

`tf.loadGraphModel()`의 `onProgress` 콜백을 활용해 로딩 진행률을 실시간으로 추적하고, `LinearWithValueLabel` 컴포넌트로 시각적 피드백을 제공했습니다.

```jsx
const yolov8 = await tf.loadGraphModel(modelPath, {
  onProgress: (fractions) => {
    setLoading({ loading: true, progress: fractions }); // 0.0 ~ 1.0
  },
});
```

![모델 로딩 진행률 표시 컴포넌트](assets/loading_component.png)

**성과**

로딩 중 이탈률 감소. 사용자가 시스템 상태를 명확히 인지하도록 개선했습니다.

---

## 📱 서비스 화면

| 메인 (꽃 탐지) | 꽃 정보 제공 | 꽃(모종) 쇼핑 |
|---|---|---|
| ![](assets/screen_main.png) | ![](assets/screen_info.png) | ![](assets/screen_shop.png) |

---

## 🚀 실행 방법

### Web 버전

```bash
cd web
npm install
npm start           # 프론트엔드 (포트 3000)
node server.js      # 백엔드 (포트 5000, 별도 터미널)
```

### Mobile 버전

```bash
cd mobile
npm install
npm start           # 개발 서버 (포트 3000)
```

> 카메라 접근 권한은 HTTPS 또는 localhost 환경에서만 허용됩니다.

---

## 💬 회고

4년간의 학업 공백기 이후, 개발 경험이 전무한 상태에서 단 2명이 도전한 R&D 프로젝트입니다.

안정적인 웹 서비스 대신 당시 최신 AI 알고리즘인 YOLOv8을 선택하여, 딥러닝 모델 학습부터 PyTorch → TensorFlow.js 변환 파이프라인 구축, React 프론트엔드 적용까지 AI 서비스의 A to Z를 직접 책임졌습니다.

특히 65.1%에 불과했던 초기 모델 정확도를 데이터 크롤링과 증강을 통해 88.2%까지 끌어올린 경험은 복잡한 문제를 해결하는 엔지니어로서의 자신감을 만들어준 계기가 되었습니다. 프로젝트 종료 후 담당 교수님께서 본 프로젝트의 R&D 과정을 인공지능 수업 자료로 활용하고 계신다는 소식을 접하며 기술적 성과를 다시 한번 인정받을 수 있었습니다.

---

## 🏆 수상

- **Bright Makers Expo 2023 (제15회 캡스톤디자인 경진대회) 우수상**
