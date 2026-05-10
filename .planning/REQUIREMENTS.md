# Requirements: Product Thumbnail Generator

**Defined:** 2026-05-10
**Core Value:** 한 장의 누끼 → 10규격 썸네일 ZIP을, 규격별 위치/크기 프리셋대로 일관되게 자동 생성한다.

## v1 Requirements

### Foundation (Compositor & Data Model)

- [x] **FND-01**: 시스템은 10개 고정 규격(1000×1000 ×3, 700×700 ×2, 550×550 ×2, 686×412 ×1, 640×320 ×2)을 타입화된 단일 상수로 정의한다
- [x] **FND-02**: 프리셋 좌표는 정규화된 0..1 비율 + 센터 앵커 형식으로 저장한다 (절대 픽셀 사용 금지)
- [x] **FND-03**: 프리셋 문서에 `schemaVersion: 1` 필드가 포함되어 향후 마이그레이션이 가능하다
- [x] **FND-04**: 순수 TypeScript `compose(spec, bg, product, emblem?, placement) → Blob` 함수가 메인 스레드와 워커에서 동일하게 동작한다 (WYSIWYG 보장)
- [x] **FND-05**: 컴포지터는 PNG 출력만 지원하며, `colorSpaceConversion: 'none'` + `premultiplyAlpha: 'none'` 옵션으로 색상/알파 왜곡을 방지한다
- [x] **FND-06**: 다양한 종횡비(정사각/세로/가로)의 누끼로 컴포지터의 픽셀 스냅샷 테스트가 통과한다

### Template Management (바탕이미지)

- [ ] **TPL-01**: 사용자는 10개 규격 각각에 바탕이미지(PNG/JPG)를 업로드할 수 있다
- [x] **TPL-02**: 시스템은 업로드된 바탕이미지의 실제 픽셀 치수가 규격과 일치하는지 검증하고, 불일치 시 명확한 에러를 표시한다
- [x] **TPL-03**: 바탕이미지는 IndexedDB에 Blob으로 영구 저장되어 브라우저 새로고침 후에도 유지된다
- [ ] **TPL-04**: 사용자는 등록된 바탕이미지를 슬롯별로 교체/삭제할 수 있다
- [ ] **TPL-05**: 사용자는 등록된 10개 바탕이미지를 한 화면에서 미리 확인할 수 있다

### Preset Editor (위치/크기 설정)

- [ ] **PRE-01**: 사용자는 누끼 샘플을 업로드한 후 각 규격에서 누끼의 위치를 드래그로 조정할 수 있다
- [ ] **PRE-02**: 사용자는 각 규격에서 누끼의 크기를 모서리 핸들로 조정할 수 있고, 종횡비는 자동으로 잠긴다
- [ ] **PRE-03**: 사용자는 정확한 위치/크기를 숫자 입력으로도 지정할 수 있다 (% 단위)
- [ ] **PRE-04**: 편집 중 라이브 프리뷰가 컴포지터와 동일한 결과를 표시한다
- [ ] **PRE-05**: 사용자는 누끼가 캔버스 가운데에 자동 정렬되는 스냅 기능을 사용할 수 있다
- [ ] **PRE-06**: 사용자는 최소 50단계의 실행취소(undo)를 할 수 있다
- [ ] **PRE-07**: 사용자는 프리셋을 명시적으로 "저장"하여 IndexedDB에 영속화한다 (단일 `'default'` 키)
- [ ] **PRE-08**: 사용자는 현재 프리셋을 JSON으로 내보내기/가져오기 할 수 있다 (브라우저 캐시 wipe 대비 백업)
- [ ] **PRE-09**: 사용자는 10개 규격을 한 화면에 그리드로 동시에 보면서 일관성을 시각적으로 검증할 수 있다 (차별점)

### Single-Product Generation

- [ ] **GEN-01**: 사용자는 누끼 한 장을 업로드하면 저장된 프리셋대로 10규격 썸네일을 생성한 결과를 미리볼 수 있다
- [ ] **GEN-02**: 시스템은 비-PNG 또는 알파 채널이 없는 파일을 업로드 시 명확한 에러를 표시한다
- [ ] **GEN-03**: 사용자는 결과물을 그리드에서 클릭하여 확대 확인할 수 있다
- [ ] **GEN-04**: 사용자는 단일 제품의 결과를 ZIP으로 다운로드할 수 있다 (`{productName}/{spec.id}.png`)
- [ ] **GEN-05**: 출력 ZIP에는 `manifest.json` (사용된 프리셋, 스키마 버전, 생성 시각)이 포함된다

### Batch Processing

- [ ] **BAT-01**: 사용자는 여러 누끼 파일을 한 번에 드래그-드롭으로 업로드할 수 있다
- [ ] **BAT-02**: 시스템은 모든 업로드된 누끼에 동일한 저장 프리셋을 자동 적용한다
- [ ] **BAT-03**: 시스템은 컴포지팅을 OffscreenCanvas + Web Worker 풀에서 실행하여 메인 스레드를 차단하지 않는다
- [ ] **BAT-04**: 사용자는 제품별/규격별 진행 상황과 ETA를 확인할 수 있다
- [ ] **BAT-05**: 일괄 작업 결과는 제품별 폴더 구조의 ZIP 하나로 다운로드된다 (`{product}/{spec.id}.png`)
- [ ] **BAT-06**: 한 제품의 실패가 전체 배치를 중단시키지 않으며, ZIP에 `_failures.txt`로 실패 목록이 포함된다
- [ ] **BAT-07**: 시스템은 한 배치당 100개 제품을 상한으로 두고, 초과 시 사용자에게 안내한다 (메모리 보호)

### Emblem Layer (선택적 합성)

- [ ] **EMB-01**: 사용자는 엠블럼 PNG를 업로드할 수 있다
- [ ] **EMB-02**: 사용자는 엠블럼의 위치/크기를 규격별 프리셋으로 설정/저장할 수 있다 (제품 누끼와 동일한 방식)
- [ ] **EMB-03**: 사용자는 배치 실행 시 엠블럼 합성을 ON/OFF 할 수 있다
- [ ] **EMB-04**: 엠블럼이 적용된 출력은 파일명/manifest에서 식별 가능하다 (예: `{product}/with-emblem/{spec.id}.png`)

## v2 Requirements

### Editor Polish

- **EDP-01**: Named preset sets (시즌/캠페인별 다른 프리셋 묶음)
- **EDP-02**: 제품별 개별 오버라이드 (5%의 예외 상품 대응)
- **EDP-03**: Paste-from-clipboard 업로드
- **EDP-04**: 규격별 출력 포맷 선택 (PNG/JPG)
- **EDP-05**: 안전영역(safe-area) 가이드 오버레이
- **EDP-06**: 마지막 배치 입력 캐시 → 새 엠블럼만 바꿔 재생성

### Image Pipeline Polish

- **IPP-01**: `pica` 기반 Lanczos 다운스케일 (대형 누끼 화질 개선)
- **IPP-02**: EXIF orientation 자동 보정
- **IPP-03**: 알파 채널 시각화 (체커보드 미리보기)

### Operations

- **OPS-01**: 클라우드 동기화 (다기기/팀 사용)
- **OPS-02**: 다중 사용자 / 권한
- **OPS-03**: 모바일 최적화 UI

## Out of Scope

| Feature | Reason |
|---------|--------|
| 누끼 자동 생성(배경 제거) | 사용자가 미리 준비된 누끼를 가져온다고 가정 — 별도 도구가 더 적합 |
| 로고 별도 합성 레이어 | 로고는 이미 바탕이미지에 포함됨 (로고있음/없음 = 다른 바탕 템플릿) |
| 자유 회전 | 결정적 프리셋 모델을 깨뜨림. 회전이 필요한 케이스는 사전에 누끼에서 처리 |
| 텍스트/타이포그래피 오버레이 | 도구 범위 폭증, 디자인 도구화 우려 |
| 다중 레이어 시스템 | 안티-피처 — 단순함 유지가 핵심 |
| 제품별 커스텀 바탕이미지 | "한 번 설정 → 영원히 적용" 모델과 충돌 |
| 서버사이드 렌더링 | v1 규모(50제품/배치)에 불필요. 단일 사용자 환경에서 클라이언트 컴포지팅이 더 단순/빠름 |
| 사용자 계정 시스템 | v1은 단일 사용자 가정 |
| 모바일 UI 최적화 | 데스크톱 작업 도구 — 모바일은 v2+ |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| FND-01..03 | Phase 1 | ✅ Complete (Plan 01-02) |
| FND-04, FND-05 | Phase 1 | ✅ Complete (Plan 01-03) |
| FND-06 | Phase 1 | ✅ Complete (Plan 01-04) |
| TPL-01..05 | Phase 2 | Pending |
| PRE-01..09 | Phase 3 | Pending |
| GEN-01..05 | Phase 4 | Pending |
| BAT-01..07 | Phase 5 | Pending |
| EMB-01..04 | Phase 6 | Pending |

**Coverage:**
- v1 requirements: 36 total
- Mapped to phases: 36 (mapping finalized by roadmapper)
- Unmapped: 0 ✓

---
*Requirements defined: 2026-05-10*
*Last updated: 2026-05-10 after initial definition*
