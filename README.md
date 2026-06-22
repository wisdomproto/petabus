# 펫타버스 데모 (Petaverse demo)

내가 만든 3D 펫(GLB)을 올리면, 아늑한 방에서 만나 교감하고 MEE 감정 게이지가 오르는 피칭용 웹 데모.

## 실행

```bash
npm install
npm run dev
```

브라우저에서 안내되는 로컬 주소(보통 http://localhost:5173)를 엽니다.

## 사용법

1. `내 펫 올리기` 또는 화면에 `.glb` 파일을 끌어다 놓기
2. `쓰다듬기` / `먹이주기` / `한 바퀴` 로 교감 → 감정 게이지 상승
3. 마우스 드래그로 시점 회전

## 3D 모델(에셋) 규격

- 포맷: **GLB 권장** (단일 파일, 메시·텍스처·재질·애니메이션 포함)
- `.gltf`는 임베디드(자체포함) 형태만 지원 (분리된 `.bin`/텍스처 ✗)
- 애니메이션: 클립 이름에 `idle`, `happy`/`wag`, `eat` 가 들어가면 자동 인식·재생
  - 최소 권장: `idle` 1개 + `happy`(또는 `wag`) 1개
  - 애니메이션이 없어도 코드가 통통 튀기·기울임 등으로 대체
- 압축(Draco/Meshopt)·KTX2 텍스처: 초기 데모에서는 비압축 권장

## 기술 스택

React + Vite + @react-three/fiber + @react-three/drei + zustand

## 범위 밖 (후속)

회원/DB/백엔드, NFT·P2E, 커머스, 커뮤니티, 추모공간, 사진→3D 자동생성, 멀티 공간 탐험.
자세한 설계는 `docs/superpowers/specs/2026-06-21-petaverse-demo-design.md` 참고.

## 크레딧 (샘플 에셋)

- 기본 펫 `public/husky.glb` — "Husky" by Quaternius (Poly Pizza), **CC0** — 리깅 + 애니메이션(Idle/Walk/Jump/Eating 등). 로그인 없이 받음.
- (대체) `public/pet.glb` — Meshy 생성 강아지(정적, 사용자 제공), CC0. OBJ+텍스처를 obj2gltf로 변환.
- 대체 샘플: `public/shiba/` ("Shiba" by zixisun02, **CC-BY 4.0**), `public/sample-pet.glb` ("Fox" by PixelMannen, **CC0**).
- 배경 `public/bg/backdrop.jpg` — 사용자 제공 equirectangular 360 파노라마(밝은 거실). 교체: 같은 경로에 다른 equirectangular 이미지/HDRI를 넣으면 됨 (무료 CC0 소스: polyhaven.com).
