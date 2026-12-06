---
name: dwg-read-acadsharp
description: 2D 도면(DWG)을 AI 가 읽는 기본 방법 — CAD 프로그램을 띄우지 않고 오픈소스 ACadSharp 로 DWG→DXF 변환, ezdxf 로 좌표·문자·치수 분석과 그림. 원본 보호(복사본·해시 확인), 배관 도면 읽는 순서. DWG 파일을 읽거나 분석해 달라는 요청을 받으면 읽는다.
---

# 2D 도면(DWG) 읽기 — ACadSharp + ezdxf

> 지침 카드 v1.0 · 2026-12-05 · 분류: 도면 · 연결: work-basics, number-check, pdf-to-cad-import-limits

## 1. 왜 CAD 프로그램으로 변환하지 않나
1. [근거] CAD 프로그램을 자동화(COM)로 불러 DXF 로 저장하면, 창 없는 CAD 프로세스가 끝나지 않고 쌓일 수 있다(실제 사례: 38개·메모리 16GB). 그러면 사용자가 CAD 를 열 수 없게 된다.
2. [규칙] DWG 변환에 **CAD 프로그램을 쓰지 않는다.** 오픈소스 라이브러리 ACadSharp(MIT, C#)로 파일을 직접 읽는다.

## 2. 준비물
| 항목 | 내용 |
|---|---|
| ACadSharp | 3.8.x, .NET 8 판 `ACadSharp.dll` (NuGet 패키지 `ACadSharp` 에서 꺼냄) |
| PowerShell | **7 이상.** Windows PowerShell 5.1 은 DWG 읽기만 되고 DXF 저장이 실패한 사례가 있다. PATH 에 없으면 `pwsh.exe` 전체 경로로 실행 |
| 분석 | Python + ezdxf 1.4.x (그림을 PDF·PNG 로 뽑으려면 pymupdf) |

- 변환 스크립트는 직접 짧게 만든다. 뼈대(예시 — 라이브러리 판에 따라 이름이 다를 수 있으니 실행해서 확인):
```powershell
Add-Type -Path "<ACadSharp.dll 경로>"
$doc = [ACadSharp.IO.DwgReader]::Read("<복사본.dwg>")
$w = [ACadSharp.IO.DxfWriter]::new("<출력.dxf>", $doc, $false); $w.Write(); $w.Dispose()
```

## 3. 절차
1. [규칙] **원본 DWG 는 열지 않는다.** 공유 읽기로 복사본을 만들고 SHA256 이 원본과 같은지 확인한다.
2. 복사본을 ACadSharp 로 읽어 DXF 로 저장한다. **엔티티 수**와 경고 목록을 파일로 남긴다.
   - 경고가 있어도 엔티티 수가 정상이면 쓴다. 보고할 때 경고 수를 적는다.
3. 변환 뒤 원본 해시가 그대로인지 다시 확인한다.
4. ezdxf 로 분석한다.
   - 블록은 `ezdxf.disassemble.recursive_decompose` 로 풀어서 본다.
   - 선·원호·원·폴리라인 좌표, 문자, 치수(측정값과 정의점)를 뽑아 JSON 으로 저장한다.
   - 그림은 ezdxf drawing 으로 흰 배경에 그려 눈으로 확인한다.

## 4. 배관 도면을 읽을 때
1. 관 중심선(CL) 레이어가 있으면 그것을 먼저 쓴다.
2. 없으면 표준 관 외경만큼 떨어져 나란히 가는 벽선 두 줄을 짝지어 관 중심선과 관경을 찾는다.
3. 평면·정면·측면 좌표를 짝지어 3D 꺾임점을 만든다. 평면에서 겹쳐 보이는 하강 엘보는 입면도로 높이를 확인한다.
4. [규칙] **2D 치수가 우선이다.** 치수끼리 안 맞으면 IN·OUT 라인, 플랜지↔플랜지 연결, 2D 경로를 먼저 지키고 치수는 나중에 검토한다.
5. P&ID 와 비교할 때는 장비↔장비 연결 단위로 대조한다.
6. 탱크 노즐은 번호보다 형상(위치·방향·크기)으로 찾는다.

## 5. 하지 않는 것
- 원본 DWG 수정·덮어쓰기
- CAD 프로그램 실행·종료, 사용자가 열어 둔 CAD 문서에 접근
- 다른 작업이 만들어 둔 DXF·JSON 을 근거로 쓰기 — 직접 변환해서 쓴다

## 변경 이력
| 날짜 | 변경 |
|---|---|
| 2026-12-05 | 신설 — CAD 자동화 변환 대신 ACadSharp 직접 읽기를 기본으로 |
