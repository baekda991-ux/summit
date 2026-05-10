# Product Thumbnail Generator

## What This Is

제품 누끼 이미지 한 장을 업로드하면 미리 정의된 10개 규격의 썸네일을 일괄 생성해주는 웹 도구입니다. 각 규격마다 바탕이미지 위에 제품을 배치하고, 선택적으로 엠블럼을 합성하여 ZIP으로 한 번에 내려받게 합니다. 자체 상품 운영자 / 디자이너가 반복 썸네일 작업을 줄이는 것이 목적입니다.

## Core Value

**한 장의 누끼 → 10규격 썸네일 ZIP을, 규격별 위치/크기 프리셋대로 일관되게 자동 생성한다.**

여기서 "일관됨"이 핵심입니다 — 규격마다 제품 크기/위치가 한 번 설정되면 모든 후속 제품에 동일하게 적용되어, 매번 손으로 맞추는 작업이 사라져야 합니다.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] 누끼 이미지(투명 배경 PNG) 업로드 지원
- [ ] 10개 규격의 바탕이미지 템플릿 등록/관리 (1000³종, 700², 550², 686, 640²)
- [ ] 규격별 제품 위치/크기를 웹 UI에서 드래그로 설정하고 프리셋으로 저장
- [ ] 저장된 프리셋대로 누끼를 바탕에 합성하여 10장 일괄 생성
- [ ] 여러 제품을 폴더/다중 업로드로 일괄 처리
- [ ] 결과물을 제품별 폴더 구조의 ZIP 하나로 다운로드
- [ ] 생성 결과 미리보기 (개별 확인용)
- [ ] 엠블럼 이미지를 선택적으로 올려 합성하는 기능 (규격별 위치/크기 프리셋 동일 방식)

### Out of Scope

- 누끼 자동 생성(배경 제거) — 입력 누끼는 사용자가 미리 준비해서 가져온다고 가정
- 로고 별도 합성 — 로고는 이미 바탕이미지에 포함되어 있음 (로고있음/없음은 바탕 템플릿 차이)
- 사용자 계정/권한 시스템 — v1은 단일 사용자 가정
- 모바일 최적화 UI — 데스크톱 작업 도구

## Context

- 현재 동일 작업을 손으로 매번 반복 중 (포토샵 등)
- 규격 10종이 고정되어 있고 자주 바뀌지 않음
- 바탕이미지 템플릿은 사용자가 이미 보유 (로고있음/없음 변형, 그레이 BG 변형 포함)
- 엠블럼은 항상 붙는 것이 아니라 상품/시즌에 따라 선택적으로 부착됨

## Constraints

- **Form Factor**: 웹앱 — 어디서나 접근, 브라우저에서 즉시 작업
- **Output Format**: PNG (투명 채널이 필요 없으면 JPG 옵션 추후 검토)
- **Performance**: 한 제품 10장 생성이 수 초 안에 끝나야 일괄 작업이 쾌적함
- **Image Library**: 서버사이드 이미지 처리 (Sharp/Pillow 등) 또는 클라이언트사이드(Canvas) 중 선택 필요 — 연구 단계에서 결정

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| 웹앱 형태로 구축 | 어디서나 접근 가능, 설치 불필요, 협업/공유 용이 | — Pending |
| 규격별 프리셋 저장 방식 | 한 번 설정 → 이후 모든 제품에 자동 적용으로 일관성 확보 | — Pending |
| 로고는 합성 안 함 (바탕에 포함) | 사용자가 이미 로고 있는/없는 바탕 템플릿을 따로 보유 | — Pending |
| 엠블럼은 선택적 렌더타임 합성 | 항상 붙지 않으며, 프리셋으로 위치 일관성 확보 | — Pending |
| 결과물은 ZIP 일괄 다운로드 | 일괄 작업 흐름에 가장 자연스러움 | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-05-10 after initialization*
