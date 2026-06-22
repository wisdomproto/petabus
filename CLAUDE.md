# 펫타버스 (Petaverse)

피칭/시연용 3D 펫 메타버스 케어게임 데모. 내 반려동물(.glb)을 올리거나 기본 강아지를 골라 키우고, 공원에서 돌아다니고, 미션으로 교감.

## 기술 스택
React + Vite · @react-three/fiber + @react-three/drei + three.js + three-stdlib(SkeletonUtils) · zustand

## 커맨드
- `npm run dev` — 개발 서버 (port 5173)
- `npm run build` — 프로덕션 빌드 (`dist/`)

## 구조
- `src/App.jsx` — 메인 UI/오버레이 (Canvas, 햄버거 펫메뉴, 우상단 바=집/공원 토글 + 게임·배경 드롭다운, mood 버블, 케어 독, 산책 UI/픽업 효과, 미션, HUD)
- `src/store.js` — zustand 전역 상태 + 모든 게임 액션
- `src/assets.js` — 에셋 CDN 베이스 (R2) + `asset()` 헬퍼
- `src/styles.css` — 전체 스타일 (모바일 퍼스트)
- `src/components/` — 3D/UI 컴포넌트 → see `src/components/CLAUDE.md`
- `public/dogs/animated/*.glb` (리깅 강아지), `public/dogs/*.png` (썸네일), `public/bg/*` (배경) — **런타임엔 R2에서 로드**, 로컬은 폴백
- `docs/` — 스펙(`superpowers/specs/`), `rigging-animation-notes.md`

## 핵심 기능
- **케어 게임**: 4스탯(배고픔·기분·에너지·청결) 감소 + 과보호 패널티, 교감 레벨/칭호
- **강아지 3종**(golden/shiba/pome) + 내 펫 업로드 — 리깅+걷기 애니+텍스처
- **감정**: 홈=프로시저럴 바디랭귀지 + 머리위 감정 이모지 버블 / 공원·산책=진짜 walk 클립
- **공원 허브**(`mode:park`): 탭-투-무브, 공 여러 개 쫓아가 차기, 따라가는 카메라, 잔디
- **산책 러너**(`mode:walk`): 스크롤 미니게임. 먹이 5종(랜덤 모양/색) 줍기 + 웅덩이 피하기, 픽업 시 화면 플래시 + 플로팅 텍스트 효과. 상단 **게임 드롭다운**에서 시작
- **일일 미션**: 밥/놀기/산책 → 포인트 + 올클리어 보너스
- **모바일 퍼스트** 반응형 + 상단 햄버거 메뉴(펫 선택+업로드)

## 모드
`store.mode`: `home`(케어 뷰어) | `park`(자유 이동) | `walk`(러너). Scene.jsx가 분기.

## 핵심 설계 결정
- **메인 타깃 = 모바일(세로).** 모든 UI/조작/성능 모바일 우선.
- **강아지 애니**: Meshy 웹UI로 리깅(캐릭터 유형 "사족 개과"). **PNG/JPEG로 업로드해야 텍스처/UV 유지**(webp=회색). 결과는 walk 클립 1개. 앱용은 `quantize+webp`로 경량화(3~4MB). 공원/산책 인스턴스는 `SkeletonUtils.clone`. 홈은 idle 클립이 없어 클립 미재생(rest pose)+프로시저럴. (상세 `docs/rigging-animation-notes.md`)
- **에셋 = Cloudflare R2 CDN**: bucket `petabus`, 공개 `pub-…r2.dev`. `src/assets.js`의 `asset()`로 경로 생성, `VITE_CDN`으로 오버라이드. 버킷 CORS는 GET 전체 허용.
- **배포**: GitHub `wisdomproto/petabus` → Cloudflare Workers Builds. `npm run build`로 `dist/` 생성 후 `npx wrangler deploy`가 `wrangler.jsonc`의 정적 에셋(`assets.directory=./dist`, SPA 폴백)으로 배포. main push마다 자동 배포.

## 컨벤션 / 보안
- 사용자와 대화: **한국어**, 코드/커밋: **영어**.
- API 키(Meshy/R2/Cloudflare)는 **호출 시 환경변수로만** 사용, 파일/깃 저장 금지.
- `.gitignore`: `node_modules`/`dist`/`.assetwork`(원본)/`scripts`(운영)/`public/dogs/rig-upload`·`rigged`(중간)/`0. 기존문서들`(**기밀 계약서 — 절대 커밋 금지**).
