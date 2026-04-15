/**
 * ============================================================
 * ナンバープレース（数独）ゲーム - メインロジック
 * ============================================================
 * 概要:
 *   9×9 のマスに 1〜9 の数字を重複なく配置するパズルゲーム。
 *   サーバー不要の完全クライアントサイド実装。
 *
 * 主な処理の流れ:
 *   1. buildBoardDOM()  → HTML の <table> に 81 個の <td> を生成
 *   2. newGame()        → パズルを生成して盤面を初期化
 *   3. renderBoard()    → 状態（state）を元に DOM を更新
 *   4. イベントリスナー → クリック・タッチ・キーボード入力を受付
 *
 * アルゴリズム概要:
 *   パズル生成:
 *     ① generateSolvedBoard(): バックトラッキングで完成盤面を生成
 *     ② generatePuzzle(): 完成盤面からセルをランダムに消去し、
 *        countSolutions() で一意解（解が 1 つだけ）を保証する
 *
 * 状態管理:
 *   グローバルオブジェクト state にゲームの全状態を保持する。
 *   履歴（history）をスタックとして持ち、undo() で 1 手ずつ戻せる。
 *
 * ファイル依存:
 *   - index.html（DOM 構造）
 *   - css/style.css（スタイル）
 *   - manifest.json / sw.js（PWA）
 * ============================================================
 */
'use strict';

/* ============================================================
   パズル生成・解法ロジック
   ============================================================ */

/**
 * 完成済みの 9×9 盤面をランダムに生成する。
 *
 * アルゴリズム: バックトラッキング（深さ優先探索）
 *   セルを左上（0,0）から右下（8,8）へ順番に埋めていく。
 *   各セルで 1〜9 をシャッフルした順序で試し、
 *   配置できれば次のセルへ進む。行き詰まったら前のセルに戻る。
 *   シャッフルにより毎回異なるパズルが生成される。
 *
 * @returns {number[][]} 9×9 の完成盤面（全セルに 1〜9 が重複なく配置済み）
 */
function generateSolvedBoard() {
  // 9×9 のゼロ埋め配列を初期化（0 は空白を意味する）
  const board = Array.from({ length: 9 }, () => Array(9).fill(0));

  /**
   * バックトラッキングで盤面を再帰的に埋める
   * @param {number} pos - 現在処理中のセル位置（0〜80 の連番、左上から右下へ）
   * @returns {boolean} 配置成功（全 81 セルが埋まった）かどうか
   */
  function fill(pos) {
    // ベースケース: pos === 81 は全セルを埋め終えた状態
    if (pos === 81) return true;

    // 連番位置から行・列インデックスを計算
    const row = Math.floor(pos / 9);
    const col = pos % 9;

    // 1〜9 をランダム順にシャッフルして試す（毎回異なるパズルになる）
    const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const n of nums) {
      if (isValidPlacement(board, row, col, n)) {
        board[row][col] = n;          // 配置
        if (fill(pos + 1)) return true; // 次のセルへ（再帰）
        board[row][col] = 0;          // バックトラック（配置を取り消す）
      }
    }
    // どの数字も配置できなかった（上位の配置を見直す必要がある）
    return false;
  }

  fill(0);
  return board;
}

/**
 * 指定位置に数字を置けるか検証する（数独のルール確認）。
 *
 * チェック内容:
 *   - 同じ行に同じ数字がないか
 *   - 同じ列に同じ数字がないか
 *   - 同じ 3×3 ブロックに同じ数字がないか
 *
 * @param {number[][]} board - 検証対象の盤面
 * @param {number} row       - 配置行（0〜8）
 * @param {number} col       - 配置列（0〜8）
 * @param {number} num       - 配置する数字（1〜9）
 * @returns {boolean} 配置可能なら true、ルール違反なら false
 */
function isValidPlacement(board, row, col, num) {
  // ---- 行チェック: 同じ行の 9 マスを走査 ----
  for (let c = 0; c < 9; c++) {
    if (board[row][c] === num) return false;
  }

  // ---- 列チェック: 同じ列の 9 マスを走査 ----
  for (let r = 0; r < 9; r++) {
    if (board[r][col] === num) return false;
  }

  // ---- 3×3 ブロックチェック ----
  // ブロックの左上隅の座標を算出
  // 例: row=4, col=7 → br=3, bc=6 （中段右ブロック）
  const br = Math.floor(row / 3) * 3;
  const bc = Math.floor(col / 3) * 3;
  for (let r = br; r < br + 3; r++) {
    for (let c = bc; c < bc + 3; c++) {
      if (board[r][c] === num) return false;
    }
  }

  return true; // 全チェック通過 → 配置可能
}

/**
 * 配列をランダムにシャッフルして返す（Fisher-Yates アルゴリズム）。
 *
 * 元の配列は変更せず、シャッフル済みのコピーを返す。
 * 計算量: O(n)
 *
 * @param {Array} arr - シャッフル対象の配列
 * @returns {Array} シャッフル済みの新しい配列
 */
function shuffle(arr) {
  const a = [...arr]; // 元の配列を破壊しないようコピー
  for (let i = a.length - 1; i > 0; i--) {
    // 0〜i のランダムなインデックス j を選び a[i] と交換
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * 指定盤面の解の数をカウントする（最大 2 まで）。
 *
 * パズル生成時に「解が一意かどうか」を確認するために使用する。
 * 解が 2 つ以上見つかった時点で探索を打ち切る（効率化）ため、
 * 戻り値は 0・1・2（2 以上は全て 2 として扱う）。
 *
 * アルゴリズム: バックトラッキングで全空白セルを試行
 *
 * @param {number[][]} board - チェック対象の盤面（0 が空白）
 * @returns {number} 解の数（0: 解なし, 1: 唯一解, 2: 複数解あり）
 */
function countSolutions(board) {
  // 元の盤面を書き換えないようにディープコピー
  const b = board.map(r => [...r]);
  let count = 0;

  /**
   * バックトラッキングで解を探索する
   * @param {number} pos - 現在処理中のセル位置（0〜80）
   */
  function solve(pos) {
    // 解が 2 つ以上見つかったら即座に打ち切る（一意解チェックに必要な情報は十分）
    if (count >= 2) return;

    // 全セルを埋め終えた → 解が 1 つ見つかった
    if (pos === 81) {
      count++;
      return;
    }

    const row = Math.floor(pos / 9);
    const col = pos % 9;

    // 既に数字が入っているセルはスキップして次へ
    if (b[row][col] !== 0) {
      solve(pos + 1);
      return;
    }

    // 空白セル: 1〜9 を順番に試す
    for (let n = 1; n <= 9; n++) {
      if (isValidPlacement(b, row, col, n)) {
        b[row][col] = n;
        solve(pos + 1);
        b[row][col] = 0; // バックトラック
      }
    }
  }

  solve(0);
  return count;
}

/**
 * 難易度に応じたナンバープレースのパズルを生成する。
 *
 * 生成手順:
 *   1. generateSolvedBoard() で完成盤面（正解）を作成する
 *   2. 正解をコピーしてパズル（初期盤面）を作成する
 *   3. セルをランダムな順序で 1 つずつ空白にしていく
 *   4. 空白にする前後で countSolutions() を呼び、
 *      「解が 1 つだけ」の状態を維持できる場合のみ空白を確定する
 *   5. 目標空白数（targetBlanks）に達したら終了
 *
 * 難易度と空白セル数の対応:
 *   かんたん   : 35 個空白（46 個のヒントあり）
 *   ふつう     : 45 個空白（36 個のヒントあり）
 *   むずかしい : 54 個空白（27 個のヒントあり）
 *
 * ※ 一意解チェックにより目標数に達しないことがある（その場合はそこで打ち切り）。
 *
 * @param {'easy'|'normal'|'hard'} difficulty - 難易度
 * @returns {{ puzzle: number[][], solution: number[][] }}
 *          puzzle   : 初期盤面（0 が空白）
 *          solution : 完成盤面（全マス埋まった正解）
 */
function generatePuzzle(difficulty) {
  const solution = generateSolvedBoard();
  // 正解盤面をコピーしてパズルの初期状態を作成
  const puzzle = solution.map(r => [...r]);

  // 難易度に対応する目標空白数
  const blanksMap = { easy: 35, normal: 45, hard: 54 };
  const targetBlanks = blanksMap[difficulty] || 45;

  // 0〜80 の全セル位置をシャッフルして、ランダムな順序で空白化を試みる
  const positions = shuffle(
    Array.from({ length: 81 }, (_, i) => i)
  );

  let blanks = 0; // 確定した空白数のカウンタ

  for (const pos of positions) {
    if (blanks >= targetBlanks) break; // 目標達成で終了

    const row = Math.floor(pos / 9);
    const col = pos % 9;
    const backup = puzzle[row][col]; // 元の数字をバックアップ

    // 一時的に空白にして一意解チェック
    puzzle[row][col] = 0;

    if (countSolutions(puzzle) === 1) {
      // 唯一解が保たれる → 空白確定、カウントアップ
      blanks++;
    } else {
      // 複数解になってしまう → バックアップから復元
      puzzle[row][col] = backup;
    }
  }

  return { puzzle, solution };
}

/* ============================================================
   ゲーム状態管理
   ============================================================ */

/**
 * ゲームの全状態を保持するオブジェクト。
 *
 * 設計方針:
 *   グローバルな単一オブジェクトで状態を管理し、
 *   renderBoard() がこの状態を元に DOM を再描画する。
 *   React 等のフレームワークを使わず純粋な JS で実装。
 */
const state = {
  /**
   * 初期パズル: 0 が空白、1〜9 が与えられた数字。
   * ゲーム開始時に確定し、リセット時に参照する。
   * @type {number[][]}
   */
  puzzle: [],

  /**
   * 正解盤面: generateSolvedBoard() が生成した完成形。
   * checkCompletion() でプレイヤーの回答と照合する。
   * @type {number[][]}
   */
  solution: [],

  /**
   * 現在の盤面: プレイヤーの入力を反映した作業中の状態。
   * 初期値は puzzle と同じで、入力のたびに更新される。
   * @type {number[][]}
   */
  board: [],

  /**
   * メモデータ: 各セルに記録した候補数字の Set。
   * memos[row][col] は Set<number> で、含まれる数字が候補として表示される。
   * @type {Set<number>[][]}
   */
  memos: [],

  /**
   * 操作履歴（Undo 用スタック）:
   *   各要素は操作前の状態を記録したオブジェクト。
   *   push で積み上げ、pop で直前の状態に戻す。
   * @type {{ row: number, col: number, prevValue: number, prevMemos: Set<number>, type: string }[]}
   */
  history: [],

  /**
   * 選択中のセル座標。未選択の場合は null。
   * renderBoard() でこの座標を基にハイライトを描画する。
   * @type {{ row: number, col: number }|null}
   */
  selected: null,

  /**
   * メモモードのフラグ。
   *   true  : 数字入力がメモ（候補数字の記録）として扱われる
   *   false : 数字入力が通常の回答として扱われる
   * @type {boolean}
   */
  memoMode: false,

  /**
   * 経過秒数。startTimer() で 1 秒ごとにインクリメントされる。
   * @type {number}
   */
  seconds: 0,

  /**
   * setInterval() が返すタイマー ID。
   * stopTimer() で clearInterval() に渡して停止する。
   * null はタイマー未起動を意味する。
   * @type {number|null}
   */
  timerId: null,

  /**
   * ゲーム完了フラグ。
   *   true の場合、全ての入力操作を無効化する。
   * @type {boolean}
   */
  completed: false,
};

/* ============================================================
   UI 操作・DOM 制御
   ============================================================ */

/**
 * 頻繁にアクセスする DOM 要素のキャッシュ。
 *
 * querySelector を繰り返し呼ぶよりも、
 * 起動時に一度取得してキャッシュしておく方が高速。
 */
const dom = {
  /** 盤面テーブル要素 */
  board:      /** @type {HTMLTableElement}    */ (document.getElementById('board')),
  /** 経過タイマー表示スパン */
  timer:      /** @type {HTMLSpanElement}     */ (document.getElementById('timer')),
  /** 難易度選択セレクトボックス */
  difficulty: /** @type {HTMLSelectElement}   */ (document.getElementById('difficulty')),
  /** 新しいゲームボタン */
  newGame:    /** @type {HTMLButtonElement}   */ (document.getElementById('new-game')),
  /** リセットボタン */
  resetGame:  /** @type {HTMLButtonElement}   */ (document.getElementById('reset-game')),
  /** メモモード切替ボタン */
  memoToggle: /** @type {HTMLButtonElement}   */ (document.getElementById('memo-toggle')),
  /** 消去ボタン */
  erase:      /** @type {HTMLButtonElement}   */ (document.getElementById('erase')),
  /** 元に戻すボタン */
  undo:       /** @type {HTMLButtonElement}   */ (document.getElementById('undo')),
  /** クリアダイアログのオーバーレイ */
  dialog:     /** @type {HTMLDivElement}      */ (document.getElementById('clear-dialog')),
  /** クリアダイアログのタイム表示 */
  clearTime:  /** @type {HTMLParagraphElement}*/ (document.getElementById('clear-time')),
  /** クリアダイアログの「新しいゲーム」ボタン */
  clearOk:    /** @type {HTMLButtonElement}   */ (document.getElementById('clear-ok')),
};

/**
 * 9×9 の盤面 DOM（<table> の中身）を構築する。
 *
 * ゲーム起動時に一度だけ呼ばれ、81 個の <td> を生成する。
 * 各 <td> に data-row / data-col 属性を付与し、
 * クリックイベントで行・列番号を取得できるようにする。
 *
 * 境界線クラスの付与ルール:
 *   列インデックス 2, 5 の右側 → .border-right（3×3 ブロック右端の太線）
 *   行インデックス 2, 5 の下側 → .border-bottom（3×3 ブロック下端の太線）
 */
function buildBoardDOM() {
  dom.board.innerHTML = ''; // 既存の行をクリア（リセット対応）

  for (let r = 0; r < 9; r++) {
    const tr = document.createElement('tr');

    for (let c = 0; c < 9; c++) {
      const td = document.createElement('td');
      td.dataset.row = String(r);    // クリック時に行番号を取得するために使用
      td.dataset.col = String(c);    // クリック時に列番号を取得するために使用
      td.setAttribute('role', 'gridcell'); // アクセシビリティ: グリッドセルとして認識させる
      td.setAttribute('tabindex', '0');    // キーボードフォーカス可能にする

      // 3×3 ブロック境界に太線クラスを付与
      if (c === 2 || c === 5) td.classList.add('border-right');
      if (r === 2 || r === 5) td.classList.add('border-bottom');

      tr.appendChild(td);
    }
    dom.board.appendChild(tr);
  }
}

/**
 * 現在の state を元に盤面全体の DOM を再描画する。
 *
 * 呼び出しタイミング:
 *   - newGame() / resetGame() でゲームを初期化したとき
 *   - selectCell() でセルを選択したとき
 *   - inputNumber() / eraseCell() / undo() で盤面が変化したとき
 *
 * 描画内容:
 *   - 各セルのテキスト（数字またはメモグリッド）
 *   - セルの状態クラス（given / input / selected / highlighted / same-number / error）
 *   - 数字パッドの完了状態（9 個揃った数字を薄くする）
 */
function renderBoard() {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const td = dom.board.rows[r].cells[c];
      const value = state.board[r][c];       // このセルの現在値（0 は空白）
      const isGiven = state.puzzle[r][c] !== 0; // 初期配置の数字かどうか
      const memos = state.memos[r][c];       // このセルのメモ Set

      // ---- 状態クラスと内容をリセット ----
      td.classList.remove('given', 'input', 'selected', 'highlighted', 'same-number', 'error');
      td.innerHTML = '';

      // ---- セルの内容を描画 ----
      if (isGiven) {
        // 初期配置の数字: 黒・太字で表示（変更不可）
        td.classList.add('given');
        td.textContent = String(value);

      } else if (value !== 0) {
        // プレイヤー入力の数字: 青文字で表示
        td.classList.add('input');
        td.textContent = String(value);

        // 重複エラーチェック: 同じ行・列・ブロックに同じ数字があれば赤くする
        if (hasConflict(r, c, value)) {
          td.classList.add('error');
        }

      } else if (memos.size > 0) {
        // メモあり: 3×3 の小グリッドで候補数字を表示
        //   数字 n は グリッドの (n-1) 番目のセル（0-indexed）に配置される
        //   例: 1 → 左上, 5 → 中央, 9 → 右下
        const grid = document.createElement('div');
        grid.className = 'memo-grid';
        for (let n = 1; n <= 9; n++) {
          const span = document.createElement('span');
          span.textContent = memos.has(n) ? String(n) : '';
          grid.appendChild(span);
        }
        td.appendChild(grid);
      }

      // ---- 選択・ハイライト状態を描画 ----
      if (state.selected) {
        const { row: sr, col: sc } = state.selected;

        if (r === sr && c === sc) {
          // 選択中のセル自身: 青枠 + 青背景
          td.classList.add('selected');

        } else if (
          r === sr ||                                              // 同じ行
          c === sc ||                                              // 同じ列
          (Math.floor(r / 3) === Math.floor(sr / 3) &&            // 同じ 3×3 ブロック
           Math.floor(c / 3) === Math.floor(sc / 3))
        ) {
          // 同じ行・列・ブロックのセル: 黄色ハイライト
          td.classList.add('highlighted');
        }

        // 選択セルと同じ数字が入っているセル: 緑ハイライト
        const selectedValue = state.board[sr][sc];
        if (
          selectedValue !== 0 &&
          value === selectedValue &&
          !(r === sr && c === sc) // 選択セル自身は除く
        ) {
          td.classList.add('same-number');
        }
      }
    }
  }

  // 数字パッドの完了状態を更新（9 個揃った数字を薄くする）
  updateNumpadCompletion();
}

/**
 * 数字パッドの完了状態（.completed クラス）を更新する。
 *
 * 盤面全体をスキャンして各数字（1〜9）の出現回数をカウントし、
 * 9 回に達した数字のボタンに .completed クラスを付与する。
 * .completed クラスは opacity を下げ pointer-events を無効にして
 * 視覚的に「この数字はもう使えない」と伝える。
 */
function updateNumpadCompletion() {
  // counts[n] = 盤面上の数字 n の個数（インデックス 0 は使わない）
  const counts = Array(10).fill(0);
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const v = state.board[r][c];
      if (v > 0) counts[v]++;
    }
  }

  // 各ボタンに完了状態を反映
  document.querySelectorAll('.numpad__btn').forEach(btn => {
    const n = Number(/** @type {HTMLElement} */ (btn).dataset.num);
    btn.classList.toggle('completed', counts[n] >= 9);
  });
}

/**
 * 指定セルの数字が現在の盤面で重複（競合）しているかチェックする。
 *
 * 自分自身のセルは除外して行・列・ブロックを走査する。
 * renderBoard() からエラー表示の判定に使用される。
 *
 * @param {number} row - チェック対象のセル行（0〜8）
 * @param {number} col - チェック対象のセル列（0〜8）
 * @param {number} num - チェックする数字（1〜9）
 * @returns {boolean} 重複があれば true
 */
function hasConflict(row, col, num) {
  if (num === 0) return false; // 空白セルは競合なし

  // 同じ行に同じ数字がないか（自分自身は除く）
  for (let c = 0; c < 9; c++) {
    if (c !== col && state.board[row][c] === num) return true;
  }

  // 同じ列に同じ数字がないか（自分自身は除く）
  for (let r = 0; r < 9; r++) {
    if (r !== row && state.board[r][col] === num) return true;
  }

  // 同じ 3×3 ブロックに同じ数字がないか（自分自身は除く）
  const br = Math.floor(row / 3) * 3;
  const bc = Math.floor(col / 3) * 3;
  for (let r = br; r < br + 3; r++) {
    for (let c = bc; c < bc + 3; c++) {
      if (!(r === row && c === col) && state.board[r][c] === num) return true;
    }
  }

  return false; // 競合なし
}

/**
 * 秒数を "MM:SS" 形式の文字列にフォーマットする。
 *
 * @param {number} sec - 変換する秒数（0 以上の整数）
 * @returns {string} "00:00" 〜 "99:59" 形式の文字列
 *
 * 例: 65 → "01:05", 3600 → "60:00"
 */
function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  // padStart(2, '0') で 1 桁の数字を "05" のように 0 埋めする
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * 経過時間タイマーを開始する。
 *
 * setInterval で 1 秒ごとに state.seconds をインクリメントし、
 * タイマー表示（#timer）を更新する。
 * 既存のタイマーがあれば先に停止してから新しく開始する（重複防止）。
 */
function startTimer() {
  stopTimer(); // 既存タイマーがあれば必ず停止
  state.timerId = setInterval(() => {
    state.seconds++;
    dom.timer.textContent = formatTime(state.seconds);
  }, 1000);
}

/**
 * 経過時間タイマーを停止する。
 *
 * state.timerId が null（未起動）の場合は何もしない。
 * 停止後は state.timerId を null にリセットする。
 */
function stopTimer() {
  if (state.timerId !== null) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
}

/**
 * クリア（全マス正解）かどうかを判定する。
 *
 * state.board と state.solution を全セル比較し、
 * 1 つでも異なるセルがあれば false を返す。
 * 空白（0）や誤入力があれば当然 false になる。
 *
 * @returns {boolean} 全セルが正解と一致していれば true
 */
function checkCompletion() {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (state.board[r][c] !== state.solution[r][c]) return false;
    }
  }
  return true; // 全セル一致 → クリア
}

/**
 * クリアダイアログを表示する。
 *
 * タイマーを停止し、経過タイムをダイアログに表示してから
 * hidden 属性を除去してモーダルを出現させる。
 * アニメーション（fadeIn / scaleIn）は CSS で定義されている。
 */
function showClearDialog() {
  state.completed = true; // 以降の入力操作を無効化
  stopTimer();
  dom.clearTime.textContent = `クリアタイム: ${formatTime(state.seconds)}`;
  dom.dialog.hidden = false; // hidden 属性を除去してダイアログを表示
}

/* ============================================================
   ゲーム操作
   ============================================================ */

/**
 * 新しいゲームを開始する。
 *
 * 現在のゲームを完全に破棄し、選択された難易度で
 * 新しいパズルを生成して盤面を初期化する。
 * タイマーもリセットして 0 から計測し直す。
 */
function newGame() {
  stopTimer();
  state.completed = false;

  // 選択された難易度でパズルを生成（一意解保証付き）
  const difficulty = dom.difficulty.value;
  const { puzzle, solution } = generatePuzzle(difficulty);

  // 状態を全て初期化
  state.puzzle   = puzzle;
  state.solution = solution;
  state.board    = puzzle.map(r => [...r]); // puzzle のコピー（参照を共有しない）
  state.memos    = Array.from({ length: 9 }, () =>
    Array.from({ length: 9 }, () => new Set()) // 各セルに空の Set を割り当て
  );
  state.history  = []; // Undo 履歴をクリア
  state.selected = null; // セル選択を解除
  state.memoMode = false;
  state.seconds  = 0;

  // UI をリセット
  dom.timer.textContent = '00:00';
  dom.memoToggle.setAttribute('aria-pressed', 'false'); // メモボタンをオフ状態に

  renderBoard();
  startTimer();
}

/**
 * ゲームをリセットする（同じパズルを最初からやり直す）。
 *
 * パズル（初期配置）は変えず、プレイヤーが入力した内容と
 * メモ・履歴・タイマーをすべてクリアする。
 * 難しいパズルで行き詰まったときに同じ問題から再挑戦できる。
 */
function resetGame() {
  if (state.puzzle.length === 0) return; // ゲーム未開始なら何もしない
  stopTimer();
  state.completed = false;

  // プレイヤーの入力をリセット（パズルの初期状態に戻す）
  state.board   = state.puzzle.map(r => [...r]);
  state.memos   = Array.from({ length: 9 }, () =>
    Array.from({ length: 9 }, () => new Set())
  );
  state.history  = [];
  state.selected = null;
  state.seconds  = 0;

  dom.timer.textContent = '00:00';
  renderBoard();
  startTimer();
}

/**
 * 指定したセルを選択状態にする。
 *
 * state.selected を更新して renderBoard() を呼ぶことで、
 * 選択セルのハイライト・同行列ブロックのハイライト・
 * 同数字ハイライトが再描画される。
 *
 * @param {number} row - 選択するセルの行（0〜8）
 * @param {number} col - 選択するセルの列（0〜8）
 */
function selectCell(row, col) {
  if (state.completed) return; // クリア後は操作無効
  state.selected = { row, col };
  renderBoard();
}

/**
 * 選択中のセルに数字を入力する。
 *
 * メモモードと通常モードで動作が異なる:
 *
 * 通常モード:
 *   - 入力前の状態を history に push（Undo 用）
 *   - 同じ数字を入力した場合は消去（トグル動作）
 *   - 数字を入力したらそのセルのメモを自動クリア
 *   - 入力後にクリア判定を実施
 *
 * メモモード:
 *   - 入力した数字を Set に追加（既にある場合は削除 = トグル）
 *   - 数字がメモとして記録され通常入力はクリアされる
 *   - メモ入力ではクリア判定を実施しない
 *
 * @param {number} num - 入力する数字（1〜9）
 */
function inputNumber(num) {
  if (!state.selected || state.completed) return;
  const { row, col } = state.selected;

  // 初期配置セル（パズルで与えられた数字）は変更不可
  if (state.puzzle[row][col] !== 0) return;

  if (state.memoMode) {
    // ---- メモモード ----
    const memos = state.memos[row][col];
    const prevMemos = new Set(memos); // 操作前の状態を保存
    state.history.push({ row, col, prevValue: state.board[row][col], prevMemos, type: 'memo' });

    // 既にメモにある数字は削除、なければ追加（トグル）
    if (memos.has(num)) {
      memos.delete(num);
    } else {
      memos.add(num);
    }
    // メモを記録するときはセルの数字をクリアする（共存不可）
    state.board[row][col] = 0;

  } else {
    // ---- 通常モード ----
    const prevValue = state.board[row][col];
    const prevMemos = new Set(state.memos[row][col]);
    state.history.push({ row, col, prevValue, prevMemos, type: 'input' });

    if (state.board[row][col] === num) {
      // 同じ数字を再度入力 → 消去（トグル）
      state.board[row][col] = 0;
    } else {
      state.board[row][col] = num;
      state.memos[row][col].clear(); // 数字を入力したらメモをクリア
    }
  }

  renderBoard();

  // 通常モードの入力後にクリア判定（メモ入力では判定しない）
  if (!state.memoMode && checkCompletion()) {
    showClearDialog();
  }
}

/**
 * 選択中のセルの入力値とメモを消去する。
 *
 * 初期配置のセルや、既に空白でメモもないセルには効果がない。
 * 消去前の状態を history に記録して Undo 可能にする。
 */
function eraseCell() {
  if (!state.selected || state.completed) return;
  const { row, col } = state.selected;

  // 初期配置セルは消去不可
  if (state.puzzle[row][col] !== 0) return;

  const prevValue = state.board[row][col];
  const prevMemos = new Set(state.memos[row][col]);

  // 既に空白でメモもなければ何もしない
  if (prevValue === 0 && prevMemos.size === 0) return;

  // Undo 用に操作前の状態を記録
  state.history.push({ row, col, prevValue, prevMemos, type: 'erase' });

  // セルの値とメモをクリア
  state.board[row][col] = 0;
  state.memos[row][col].clear();

  renderBoard();
}

/**
 * 直前の操作を 1 手取り消す（Undo）。
 *
 * history スタックの末尾から操作記録を取り出し、
 * その操作前の状態に board と memos を戻す。
 * 操作したセルが選択状態になるので位置がわかりやすい。
 *
 * Undo できない状況:
 *   - history が空（まだ何も入力していない）
 *   - ゲームクリア済み（completed = true）
 */
function undo() {
  if (state.history.length === 0 || state.completed) return;

  // スタックから直前の操作記録を取り出す
  const last = state.history.pop();

  // 操作前の状態に戻す
  state.board[last.row][last.col] = last.prevValue;
  state.memos[last.row][last.col] = last.prevMemos;

  // 操作したセルを選択状態にして位置を示す
  state.selected = { row: last.row, col: last.col };

  renderBoard();
}

/**
 * メモモードのオン/オフを切り替える。
 *
 * state.memoMode を反転させ、ボタンの aria-pressed 属性を更新する。
 * aria-pressed はスクリーンリーダーにも状態を伝える。
 * CSS で aria-pressed="true" のときにボタンを青くハイライトする。
 */
function toggleMemo() {
  state.memoMode = !state.memoMode;
  // aria-pressed: "true" / "false" でボタンの ON/OFF 状態をマークアップ
  dom.memoToggle.setAttribute('aria-pressed', String(state.memoMode));
}

/* ============================================================
   イベントリスナー登録
   ============================================================ */

/**
 * 盤面クリックイベント:
 *   イベント委譲（event delegation）により、
 *   個々の <td> ではなく親の <table> でクリックをまとめて受け取る。
 *   .closest('td') でクリックした <td> を特定し、
 *   data-row / data-col 属性から座標を取得する。
 */
dom.board.addEventListener('click', (e) => {
  const td = /** @type {HTMLElement} */ (e.target).closest('td');
  if (!td) return; // <td> 以外のクリックは無視
  const row = Number(td.dataset.row);
  const col = Number(td.dataset.col);
  selectCell(row, col);
});

/**
 * 数字パッドのクリックイベント:
 *   各ボタンに個別にリスナーを登録する。
 *   data-num 属性から入力する数字を取得して inputNumber() に渡す。
 */
document.querySelectorAll('.numpad__btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const num = Number(/** @type {HTMLElement} */ (btn).dataset.num);
    inputNumber(num);
  });
});

/**
 * ツールバーボタンのクリックイベント
 */
// 新しいゲームボタン: パズルをゼロから生成して開始
dom.newGame.addEventListener('click', () => newGame());

// リセットボタン: 確認ダイアログを出してから同じパズルを最初から
dom.resetGame.addEventListener('click', () => {
  if (state.puzzle.length > 0) {
    // ブラウザ標準の confirm ダイアログで誤操作を防止
    if (confirm('現在の進捗がリセットされます。よろしいですか？')) {
      resetGame();
    }
  }
});

// 操作ボタン群
dom.memoToggle.addEventListener('click', toggleMemo);
dom.erase.addEventListener('click', eraseCell);
dom.undo.addEventListener('click', undo);

/**
 * クリアダイアログの「新しいゲーム」ボタン:
 *   ダイアログを閉じてから新しいゲームを開始する。
 */
dom.clearOk.addEventListener('click', () => {
  dom.dialog.hidden = true; // hidden 属性を付与してダイアログを隠す
  newGame();
});

/**
 * キーボード操作イベント（PC 向け）:
 *
 *   キー          動作
 *   ──────────────────────────────────────────
 *   1〜9          選択セルに数字を入力
 *   ↑↓←→         選択セルを上下左右に移動
 *   Delete/BS     選択セルを消去
 *   Ctrl+Z (⌘Z)  元に戻す
 *   M             メモモード切替
 *
 * preventDefault() でブラウザデフォルトの動作（スクロール等）を抑制する。
 */
document.addEventListener('keydown', (e) => {
  if (state.completed) return; // クリア後は全キー入力を無効化

  // ---- 数字キー（1〜9）: 通常入力またはメモ入力 ----
  if (e.key >= '1' && e.key <= '9') {
    e.preventDefault();
    inputNumber(Number(e.key));
    return;
  }

  // ---- 矢印キー: 選択セルを隣のセルへ移動 ----
  if (state.selected && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
    e.preventDefault();
    let { row, col } = state.selected;
    switch (e.key) {
      case 'ArrowUp':    row = Math.max(0, row - 1); break; // 上端を超えない
      case 'ArrowDown':  row = Math.min(8, row + 1); break; // 下端を超えない
      case 'ArrowLeft':  col = Math.max(0, col - 1); break; // 左端を超えない
      case 'ArrowRight': col = Math.min(8, col + 1); break; // 右端を超えない
    }
    selectCell(row, col);
    return;
  }

  // ---- Delete / Backspace: 選択セルを消去 ----
  if (e.key === 'Delete' || e.key === 'Backspace') {
    e.preventDefault();
    eraseCell();
    return;
  }

  // ---- Ctrl+Z / ⌘Z: 元に戻す ----
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
    e.preventDefault();
    undo();
    return;
  }

  // ---- M キー: メモモード切替 ----
  if (e.key === 'm' || e.key === 'M') {
    e.preventDefault();
    toggleMemo();
  }
});

/* ============================================================
   Service Worker 登録・PWA 初期化
   ============================================================ */

/**
 * Service Worker の登録:
 *   'serviceWorker' in navigator で対応ブラウザかを確認してから登録する。
 *   'load' イベントで登録することで、ページの初期表示を妨げない。
 *
 *   Service Worker（sw.js）の役割:
 *     - 全アセット（HTML / CSS / JS / アイコン）をインストール時にキャッシュ
 *     - フェッチ時にキャッシュを優先して返す（キャッシュファースト戦略）
 *     - オフライン状態でもゲームが起動・プレイ可能になる
 *
 *   登録失敗時はコンソールに警告を出すだけで、
 *   通常の HTTP アクセスは引き続き機能する。
 */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(err => {
      console.warn('Service Worker 登録失敗:', err);
    });
  });
}

/* ============================================================
   アプリケーション起動
   ============================================================ */

// 1. 盤面 DOM を構築（<table> に 81 個の <td> を生成）
buildBoardDOM();

// 2. デフォルト難易度（ふつう）で最初のゲームを開始
newGame();
