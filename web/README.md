# 🌻 Flower Detection with YOLOv8 — Web

> 실시간 웹캠 스트림과 이미지 업로드를 지원하는 브라우저 기반 꽃 탐지 웹 서비스

[← 프로젝트 전체 보기 (포트폴리오)](../README.md)

---

## 주요 기능

| 기능 | 설명 |
|---|---|
| **실시간 웹캠 탐지** | `requestAnimationFrame` 루프로 매 프레임 YOLOv8 추론, 바운딩 박스 실시간 렌더링 |
| **이미지 업로드 탐지** | 로컬 이미지 선택 후 단일 추론 실행 |
| **꽃 검색 (자동완성)** | 네비게이션 바 `AutoComplete` 입력으로 꽃 이름 직접 검색 |
| **꽃 상세 정보** | MongoDB에서 이름·학명·서식지·분류 조회 |
| **모종 쇼핑 검색** | 네이버 쇼핑 API로 모종·묘목 상품 필터링, 페이지네이션 제공 |
| **신뢰도 임계값 조절** | 슬라이더로 탐지 임계값(0.5 ~ 0.95) 실시간 조정 |
| **사용 가이드** | GIF·동영상으로 이미지·웹캠 사용법 안내 |

---

## 기술 스택

**Frontend**

| 분류 | 기술 |
|---|---|
| UI 프레임워크 | React 18, React Router v6 |
| AI 추론 | TensorFlow.js (WebGL 백엔드), YOLOv8n |
| UI 컴포넌트 | MUI (Material UI) v5 |
| 카메라 | 네이티브 `getUserMedia` API |
| HTTP | Axios |

**Backend**

| 분류 | 기술 |
|---|---|
| 서버 | Node.js, Express.js |
| 데이터베이스 | MongoDB Atlas (Mongoose ODM) |
| 외부 API | 네이버 쇼핑 Open API |
| 배포 | Heroku (백엔드), Netlify (프론트엔드) |

---

## 시스템 아키텍처

```
[브라우저]
  ├── TensorFlow.js (WebGL)     → YOLOv8n 추론 (매 프레임 / 이미지)
  ├── Canvas API                → 바운딩 박스 렌더링
  └── Axios                     → 꽃 정보·쇼핑 API 호출

[Express.js 백엔드 (포트 5000)]
  ├── GET /flowers              → MongoDB Atlas 꽃 정보 조회
  └── GET /naver-shopping       → 네이버 쇼핑 API 프록시 (카테고리 50001805 필터링)

[MongoDB Atlas]
  └── flowers 컬렉션            → flowername, flowername_kr, habitat,
                                   binomialName, classification
```

---

## 화면 구성

| 경로 | 페이지 |
|---|---|
| `/` | 홈 — 서비스 소개 및 시작하기 |
| `/main` | 탐지 화면 — 실시간 웹캠 / 이미지 업로드 |
| `/about` | YOLOv8 모델 소개 |
| `/guide` | 이미지·웹캠 사용 가이드 (GIF·동영상) |
| `/searchResult` | 꽃 상세 정보 팝업 |
| `/naverShopping/:key` | 모종 쇼핑 검색 결과 |

---

## YOLOv8 추론 파이프라인

### 전처리

```js
// src/Main.jsx — preprocess()
const input = tf.tidy(() => {
  const img = tf.browser.fromPixels(source);
  const [h, w] = img.shape.slice(0, 2);
  const maxSize = Math.max(w, h);

  // 정사각형 패딩 (right/bottom only)
  const imgPadded = img.pad([[0, maxSize - h], [0, maxSize - w], [0, 0]]);

  return tf.image
    .resizeBilinear(imgPadded, [modelWidth, modelHeight])
    .div(255.0)    // 정규화
    .expandDims(0); // batch 차원 추가
});
```

### 추론 및 후처리

```js
const res = model.net.execute(input);
const transRes = tf.tidy(() => res.transpose([0, 2, 1]).squeeze());

// 바운딩 박스 [y1, x1, y2, x2] 추출
const boxes = tf.tidy(() => {
  const w = transRes.slice([0, 2], [-1, 1]);
  const h = transRes.slice([0, 3], [-1, 1]);
  const x1 = tf.sub(transRes.slice([0, 0], [-1, 1]), tf.div(w, 2));
  const y1 = tf.sub(transRes.slice([0, 1], [-1, 1]), tf.div(h, 2));
  return tf.concat([y1, x1, tf.add(y1, h), tf.add(x1, w)], 1).squeeze();
});

// NMS로 중복 박스 제거 (IoU 0.45, score 0.6)
const nms = await tf.image.nonMaxSuppressionAsync(boxes, scores, 500, 0.45, 0.6);
```

### 실시간 루프

```js
// requestAnimationFrame 체인으로 매 프레임 반복
const detect = async () => {
  if (vidSource.videoWidth === 0 && vidSource.srcObject === null) return;
  detectFrame(vidSource, model, canvasRef, () => {
    requestAnimationFrame(detect);
  });
};
```

---

## 컴포넌트 구조

```
src/
├── App.jsx                       # 라우터 설정
├── Main.jsx                      # 탐지 핵심 로직 (모델 로드·추론·루프)
├── components/
│   ├── btn-handler.jsx           # 웹캠·이미지 입력 제어 + 메모리 누수 해결
│   ├── ClassBar.jsx              # 탐지된 꽃 신뢰도 바 표시
│   ├── LinearWithValueLabel.jsx  # 모델 로딩 진행률 바
│   ├── SearchAppBar.jsx          # 상단 검색 바 (자동완성)
│   ├── SearchResult.jsx          # 꽃 상세 정보 팝업
│   ├── NaverShopping.jsx         # 쇼핑 결과 목록
│   ├── Home.jsx                  # 랜딩 페이지
│   ├── About.jsx                 # YOLOv8 모델 소개
│   └── Guide.jsx                 # 사용 가이드
└── utils/
    ├── webcam.js                 # MediaStream 열기·닫기 (track.stop())
    ├── renderBox.js              # Canvas 바운딩 박스·레이블 렌더링
    ├── flowers.js                # 꽃 정보 API 호출
    └── labels.json               # 102종 꽃 레이블 (한국어)
```

---

## 웹캠 메모리 누수 해결

페이지 이동 시 웹캠 LED가 꺼지지 않는 문제를 컴포넌트 아키텍처 개선으로 해결했습니다.

```js
// utils/webcam.js — MediaStream 트랙 명시적 stop()
close = (videoRef) => {
  if (videoRef.srcObject) {
    videoRef.srcObject.getTracks().forEach((track) => track.stop());
    videoRef.srcObject = null;
  }
};
```

```jsx
// components/btn-handler.jsx — useEffect cleanup으로 언마운트 시 자동 해제
useEffect(() => {
  const currentCameraRef = cameraRef.current;
  return () => {
    if (streaming === "camera") {
      webcam.close(currentCameraRef);
      currentCameraRef.style.display = "none";
    }
  };
}, [streaming, cameraRef, webcam]);
```

자세한 내용 → [포트폴리오 트러블슈팅 #3](../README.md#3-react-컴포넌트-설계-개선을-통한-메모리-누수-해결)

---

## 실행 방법

```bash
# 패키지 설치
npm install

# 프론트엔드 개발 서버 (포트 3000)
npm start

# 백엔드 서버 (별도 터미널, 포트 5000)
node server.js
```

> - 모델 파일 위치: `public/yolov8n_web_model/model.json`
> - 카메라 접근 권한: HTTPS 또는 localhost 환경 필요
> - 네이버 API 키, MongoDB URI는 환경 변수로 관리 필요
