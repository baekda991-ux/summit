# Phase 1: Foundation — Compositor & Data Model - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-05-10
**Phase:** 1-Foundation — Compositor & Data Model
**Areas discussed:** 10규격 ID/파일명 컨벤션, 누끼 첫 자동배치, 픽셀 스냅샷 테스트 누끼 샘플

---

## 10규격 ID/파일명 컨벤션

| Option | Description | Selected |
|--------|-------------|----------|
| 위 목록 그대로 사용 (영문 ID) | 10규격 + 영문 ID 그대로. 출력: `1000-no-logo.png` 등 | |
| ID는 영문, 파일명은 한글 | 내부 ID는 영문, 사용자용 파일명은 한글 | |
| 좀 다르게 하고 싶음 | 추가 설명 필요 | ✓ |

**User's choice:** 다르게 — follow-up freeform: "그레이 bg는 `#f7f7f7` 이컬러로 지정해줘. 파일명은 예시로 규격-누끼명-로고있음 이런식으로 진행해줘."

**Notes:**
- 그레이 슬롯 색상은 `#f7f7f7`로 고정 — 이미지 업로드 대신 색상 합성
- 파일명 패턴: `{width}x{height}-{productName}-{logoVariant}.png`
- 로고 변형 라벨은 한글 사용 (`로고있음` / `로고없음` / `그레이`)

---

## 누끼 첫 자동배치 (프리셋 없을 때)

| Option | Description | Selected |
|--------|-------------|----------|
| 자동 중앙 + 가로폭 80% | 편안한 출발점, 이후 사용자가 드래그 조정 | ✓ |
| 자동 중앙 + 가로폭 100% (꽉 채움) | 따로 조정 안해도 꽉 들어차 보이도록 | |
| 빈 상태로 두고 사용자가 수동 배치 | 자동 추측 없이 사용자가 직접 | |

**User's choice:** 자동 중앙 + 가로폭 80%

**Notes:** Default Placement → `{ cx: 0.5, cy: 0.5, scale: 0.8 }`.

---

## 픽셀 스냅샷 테스트 누끼 샘플

| Option | Description | Selected |
|--------|-------------|----------|
| 자동 생성 (도형/단색 합성) | 코드로 생성한 테스트 픽스처 — 외부 파일 의존 없음 | |
| 실제 누끼 샘플 제공하겠음 | 사용자가 실제 상품 누끼 몇 장을 fixtures/에 넣음 | ✓ |

**User's choice:** 실제 누끼 샘플 제공

**Notes:** Plan execution 중에 사용자가 정사각/세로/가로 종횡비 누끼 PNG를 `test/fixtures/cutouts/`에 드롭. 최소 3장 (PITFALLS Pitfall 1 검증용).

---

## Claude's Discretion

- Vite/Vitest 정확한 버전 핀, tsconfig strict 플래그 세트 — 표준 설정
- `src/domain/`, `src/services/` 등 폴더 레이아웃 — ARCHITECTURE.md 제안 따름
- 테스트용 워커 하네스 셋업 방식 (Vitest browser mode vs Node + happy-dom + canvas polyfill)
- `compose()` 내부 헬퍼 함수 시그니처 (decode, place, draw, encode)

## Deferred Ideas

- 제품별 개별 프리셋 오버라이드 → v2 (EDP-02)
- 규격별 출력 포맷 선택 (PNG/JPG) → v2 (EDP-04)
- `pica` Lanczos 다운스케일 → v2 polish (IPP-01)
- EXIF orientation 자동 보정 → v2 (IPP-02)
