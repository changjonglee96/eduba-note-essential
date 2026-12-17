# Eduba Note Essential

[한국어](#한국어) · Obsidian 1.5.0+

Eduba Note Essential helps you prepare handouts in Obsidian. Add a header with the title and date, number headings by level, and choose whether the outline starts collapsed.

Eduba Note Essential works on its own. **We recommend installing both the Eduba Note theme and the Eduba Note Essential plugin.** The theme handles page layout and typography. The plugin adds headers and heading numbers. [Download and install the Eduba Note theme](https://github.com/changjonglee96/eduba-note-Obsidian-Theme#installation).

## Installation

[Install Eduba Note Essential from Obsidian Community](https://community.obsidian.md/plugins/eduba-note-essential). Select **Add to Obsidian** or follow the steps below in the app.

Open **Settings → Community plugins**. Turn on community plugins if prompted. Select **Browse**, search for `Eduba Note Essential`, then select **Install** and **Enable**. Choose header fields and heading levels in the plugin settings.

![A sermon handout showing the header and automatic numbering with the Eduba Note theme](https://raw.githubusercontent.com/changjonglee96/eduba-note-essential/main/screenshots/eduba-sermon-en.png)

## Using Eduba Note Essential

Open **Settings → Eduba Note Essential**.

### Choose a note header

- **Automatic** starts with the creation date, full folder path and note title. To override it for one handout, put `> [!meta] Seminar / Week 3` at the top of that note.
- **Shared text** uses one label across notes, such as a course name. **Manual** leaves the header blank unless you add a `[!meta]` callout.
- **Field order** lets you add, remove and move fields. Choose the creation or modification date, full path, current folder, title or custom text. Empty fields are skipped. Reset replaces your list and custom text with the three defaults.
- Choose **Simple**, **Underline** or **Sand**. Set the separator and date format (`YYYY.MM.DD`, `YYYY-MM-DD` or `DD/MM/YYYY`). For public handouts, remove the folder path if it contains private information.

![Note header settings and field order](https://raw.githubusercontent.com/changjonglee96/eduba-note-essential/main/screenshots/header.png)

### Number headings and control the outline

**Heading numbering** displays numbers on H2 headings (`##`) without writing numbers into the Markdown. An H1 (`#`) starts a new sequence. Enable H3 through H6 separately to include subheadings.

On desktop, **Start outline collapsed** shows only top-level headings when a note opens. Turn it off to expand all levels. This works even with numbering off.

![Heading levels and desktop outline settings](https://raw.githubusercontent.com/changjonglee96/eduba-note-essential/main/screenshots/numbers.png)

### Insert a text callout

Select a passage in the editor and run **Insert [!text] callout** from the command palette or choose **Insert [!text]** from the context menu. The command quotes each selected line and places the cursor in the title. With no selection it inserts an empty block. For example, type the passage reference as the title.

```markdown
> [!text] Luke 24:13–16
> Two travelers talk about everything that has happened.
```

## Research handout

![Research handout](https://raw.githubusercontent.com/changjonglee96/eduba-note-essential/main/screenshots/eduba-research-en.png)

## File explorer and research note

![File explorer and research note](https://raw.githubusercontent.com/changjonglee96/eduba-note-essential/main/screenshots/eduba-explorer.png)

## Manual installation

[Download Eduba Note Essential v3.0.1 (ZIP)](https://github.com/changjonglee96/eduba-note-essential/releases/download/3.0.1/eduba-note-essential-3.0.1.zip)

1. Close Obsidian and extract the ZIP. In your vault, open the hidden `.obsidian` folder.
2. Place the extracted folder at `.obsidian/plugins/eduba-note-essential/`. Create missing parent folders if needed. Check that `manifest.json`, `main.js`, `styles.css` are directly inside it.
3. Restart Obsidian. Open **Settings → Community plugins**, allow community plugins if needed, then enable **Eduba Note Essential**. In its settings, choose the header fields and heading levels. Check for private folder names in the header before sharing.

## Privacy and settings migration

The plugin runs locally, works offline and sends no analytics. Generated headers can show your folder path. Check the header before sharing a handout.

On first use, the plugin can import settings from Cj Lee’s earlier Heading numbering plugin. If numbering or outline preferences are missing, it checks the Eduba options in Style Settings. It reads these files inside the vault and saves preferences under its own plugin ID. Neither plugin is required.

Licensed under [GNU GPL v3.0](https://github.com/changjonglee96/eduba-note-essential/blob/main/LICENSE).

## 한국어

Obsidian 1.5.0 이상

Eduba Note Essential은 Obsidian에서 강목(Hand-out)을 만들 때 사용하는 플러그인입니다. 문서 상단에 제목과 날짜를 표시하고, 제목 단계별로 번호를 매기고, 문서를 열 때 목차를 접을지 선택할 수 있습니다.

Eduba Note Essential은 단독으로 사용할 수 있습니다. **Eduba Note 테마와 Eduba Note Essential 플러그인을 함께 설치하는 것을 권장합니다.** 테마는 지면 구성과 글자 서식을 담당하고, 플러그인은 문서 상단 정보와 제목 번호를 추가합니다. [Eduba Note 테마 다운로드 및 설치 방법](https://github.com/changjonglee96/eduba-note-Obsidian-Theme#한국어).

### 설치 방법

[Eduba Note Essential 공식 설치 페이지](https://community.obsidian.md/plugins/eduba-note-essential)에서 **Add to Obsidian**을 누르거나 앱에서 직접 설치하세요.

**설정 → 커뮤니티 플러그인 → 탐색(Browse)**에서 `Eduba Note Essential`을 검색하세요. 필요한 경우 먼저 커뮤니티 플러그인을 허용하세요. **설치(Install)** 후 **활성화(Enable)**를 누르고 플러그인 설정에서 상단 정보와 제목 번호를 선택하세요.

![상단 정보와 자동 제목 번호를 적용한 설교 강목 · Eduba Note 테마 사용](https://raw.githubusercontent.com/changjonglee96/eduba-note-essential/main/screenshots/eduba-sermon-ko.png)

### Eduba Note Essential 사용법

**설정 → Eduba Note Essential**을 엽니다.

#### 노트 상단 정보 구성하기

- **자동** 모드에서는 기본적으로 생성일, 전체 폴더 경로, 문서 제목을 표시합니다. 특정 강목에만 다른 문구를 쓰려면 노트 맨 위에 `> [!meta] 세미나 / 3주차`를 입력하세요.
- **공통 문구**를 선택하면 강의명처럼 여러 노트에 같은 문구를 표시할 수 있습니다. **수동** 모드에서는 `[!meta]` 콜아웃을 넣은 노트에만 상단 정보가 나타납니다.
- **항목 순서**에서 생성일, 수정일, 전체 폴더 경로, 현재 폴더, 문서 제목, 직접 입력한 문구를 추가하거나 삭제하고 순서를 바꿀 수 있습니다. 빈 항목은 건너뜁니다. 초기화하면 직접 입력한 문구와 항목 구성이 기본 세 항목으로 바뀝니다.
- 디자인은 **기본**, **구분선**, **모래색 배경** 중에서 선택합니다. 구분 기호와 날짜 형식(`YYYY.MM.DD`, `YYYY-MM-DD`, `DD/MM/YYYY`)도 바꿀 수 있습니다. 강목을 공개할 때 폴더 경로에 개인 정보가 있다면 해당 항목을 빼세요.

![노트 상단 정보와 항목 순서 설정](https://raw.githubusercontent.com/changjonglee96/eduba-note-essential/main/screenshots/header.png)

#### 제목 번호와 목차 설정하기

**제목 번호 사용**을 켜면 H2(`##`)에 번호가 표시됩니다. 번호는 마크다운 원문에 기록되지 않습니다. H1(`#`)이 나오면 번호가 다시 시작됩니다. 하위 제목에도 번호를 붙이려면 H3부터 H6까지 필요한 단계만 켜세요.

데스크톱에서 **목차 기본 접기**를 켜면 노트를 열 때 목차에 최상위 제목만 보입니다. 끄면 모든 단계가 펼쳐집니다. 제목 번호를 꺼도 이 설정은 작동합니다.

![제목 단계별 번호와 데스크톱 목차 설정](https://raw.githubusercontent.com/changjonglee96/eduba-note-essential/main/screenshots/numbers.png)

#### 텍스트 콜아웃 삽입하기

편집기에서 본문을 선택하고 명령어 팔레트의 **텍스트 콜아웃 삽입**을 실행하거나 우클릭 메뉴에서 **텍스트 콜아웃 삽입**을 선택하세요. 선택한 각 줄이 인용문으로 바뀌고 커서가 제목 위치로 이동합니다. 선택한 글이 없으면 빈 블록이 생깁니다. 아래처럼 제목에 성경 본문 범위를 적을 수 있습니다.

```markdown
> [!text] 누가복음 24:13–16
> 두 나그네가 그동안 일어난 일을 이야기합니다.
```

### 연구 강목

![연구 강목](https://raw.githubusercontent.com/changjonglee96/eduba-note-essential/main/screenshots/eduba-research-ko.png)

### 파일 탐색기와 연구 노트

![파일 탐색기와 연구 노트](https://raw.githubusercontent.com/changjonglee96/eduba-note-essential/main/screenshots/eduba-explorer.png)

### 수동 설치

[Eduba Note Essential v3.0.1 다운로드(ZIP)](https://github.com/changjonglee96/eduba-note-essential/releases/download/3.0.1/eduba-note-essential-3.0.1.zip)

1. Obsidian을 종료하고 ZIP 파일의 압축을 풉니다. 보관함에서 숨김 폴더인 `.obsidian`을 엽니다.
2. 압축을 푼 폴더를 `.obsidian/plugins/eduba-note-essential/` 경로에 놓습니다. 상위 폴더가 없으면 새로 만듭니다. 이 폴더 바로 아래에 `manifest.json`, `main.js`, `styles.css` 파일이 있는지 확인합니다.
3. Obsidian을 다시 실행합니다. **설정 → 커뮤니티 플러그인**에서 필요한 경우 커뮤니티 플러그인을 허용한 뒤 **Eduba Note Essential**을 켭니다. 플러그인 설정에서 상단 정보 항목과 번호를 매길 제목 단계를 선택합니다. 공유하기 전에 상단에 개인 폴더명이 표시되는지 확인하세요.

### 개인정보 보호와 설정 이전

이 플러그인은 인터넷 연결 없이 기기 안에서 작동하며 사용 통계를 전송하지 않습니다. 자동 상단 정보에 폴더 경로가 표시될 수 있으니 강목을 공유하기 전에 확인하세요.

처음 실행할 때 Cj Lee의 이전 Heading numbering 플러그인에서 설정을 가져올 수 있습니다. 제목 번호나 목차 설정이 없으면 Style Settings의 Eduba 설정을 확인합니다. 보관함 안의 설정 파일을 읽고 Eduba Note Essential 전용 폴더에 설정을 저장합니다. 두 플러그인을 따로 설치할 필요는 없습니다.

[GNU GPL v3.0](https://github.com/changjonglee96/eduba-note-essential/blob/main/LICENSE) 라이선스를 적용합니다.
