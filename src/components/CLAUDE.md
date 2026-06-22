# src/components — 3D / UI 컴포넌트

모든 에셋 경로는 `src/assets.js`의 `asset('/...')`로 R2 CDN을 가리킨다.

## 씬 라우팅
- **Scene.jsx** — `store.mode`로 분기: `walk`→WalkScene, `park`→ParkScene, 그 외(home)→Room+Pet+Bowl+OrbitControls. 공유 조명(hemisphere/ambient/directional×2) + SafeEnvironment + `<color>` 배경. 홈 카메라는 App의 Canvas `camera`([0,4,6.6] fov43) + OrbitControls `target [0,1.6,0]`(autoRotate 꺼짐, 정면 고정).

## 강아지 (리깅 GLB: skin + walk 클립 1개 "Armature|Unreal Take|baselayer")
- **Pet.jsx** (홈) — `useGLTF`로 모델 로드, **걷기 클립은 홈에서 재생 안 함**(idle 클립이 없으므로 rest pose 유지). 그룹 레벨 **프로시저럴 감정**: 호흡, 꼬리흔들기(요잉 위글), 홉, 슬픔 슬럼프(배고픔/저스탯), 먹기(머리 숙여 오물오물→해피), 쓰다듬기 바운스, 목욕 떨기, 과보호 도리도리, 레벨업 스핀. `fit`으로 스케일/접지 + `CENTER_X` 보정. reaction(store)로 트리거.
- **ParkScene.jsx** (공원) — 잔디(canvas 텍스처) 큰 맵(±18), **FollowCamera**(강아지 추적, 고정각), **탭-투-무브**(바닥 raycast), **공 6개**(`BALL_DEFS`, 색별) 물리+강아지 차기, 나무/덤불/벤치/연못/집/울타리. **ParkDog**는 `SkeletonUtils.clone` + `useAnimations`로 **이동 중에만 walk 클립 재생**(멈추면 paused). `dogRef`/`ballsRef`/`targetRef`로 프레임 공유.
- **WalkScene.jsx** (산책 러너) — 스크롤 바닥 + 먹이/웅덩이 스폰·충돌, 30초, `endWalk`. 먹이는 `TREAT_KINDS`/`TreatGeo`로 **5종 랜덤 모양·색**, 픽업 시 메시가 튀어오르며 페이드(`it.collectedAt` 기반) + `store.pushWalkFx(type)`로 App의 화면 플래시/플로팅 텍스트 트리거. **RunnerDog**도 `SkeletonUtils.clone` + walk 클립 상시 재생, `rotation [0,π,0]`. 카메라 체이스뷰.

> 스킨드 메시는 홈(Pet)만 원본 scene 직접 사용, 공원/산책은 clone(동시 마운트 안 됨). 모델 forward = +Z 가정(공원 heading=atan2(dx,dz)); 어색하면 offset 조정.

## 환경/소품
- **Room.jsx** — 바닥(floor.png 타일) + 원형 러그 + 받침대(소프트블루 실린더, top y=0.5).
- **Bowl.jsx** — `feeding`일 때 강아지 앞(z+1.45) 밥그릇.
- **SafeEnvironment.jsx** — `store.bgUrl`(360 equirect)을 `scene.background`+`environment`로. drei `<Environment>` 대신 `useTexture` 직접(과거 크래시 회피). `backgroundBlurriness 0.04`(깨짐 가림).

## UI 오버레이
- **Hud.jsx** — 컴팩트 단일카드: 교감 Lv+칭호+XP바 한 줄 + 4스탯 미니게이지 한 줄. `modelName` 없으면 숨김.
- **Missions.jsx** — 우상단 📋 FAB(받기 가능 배지) + 모달: 일일미션 진행바/받기/올클리어 보너스.
- **ErrorBoundary.jsx** — resetKey 기반 클래스 컴포넌트(모델 로드 실패 폴백).

## 주의
- 새 감정/행동 클립이 생기면 Pet.jsx `pickClip` 키워드 조심 — `'lay'`는 "base**lay**er"에 오매칭됨(제거됨).
