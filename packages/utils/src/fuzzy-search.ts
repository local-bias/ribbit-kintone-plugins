/**
 * あいまい検索ユーティリティ
 *
 * ローマ字入力で日本語テキストを検索できるようにするための変換・マッチング機能を提供する。
 * 例: "tana" → "タナカ株式会社" にヒット
 */

/** カタカナ → ひらがな変換（U+30A1〜U+30F6 → U+3041〜U+3096） */
function katakanaToHiragana(str: string): string {
  return str.replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

/**
 * ひらがな・カタカナ → ローマ字 変換テーブル
 * 複合音（2文字）を先にマッチさせるため、長い順にソートして使う。
 */
const KANA_TO_ROMAJI: ReadonlyMap<string, string> = /*#__PURE__*/ new Map([
  // 拗音（2文字）
  ['きゃ', 'kya'],
  ['きゅ', 'kyu'],
  ['きょ', 'kyo'],
  ['しゃ', 'sha'],
  ['しゅ', 'shu'],
  ['しょ', 'sho'],
  ['ちゃ', 'cha'],
  ['ちゅ', 'chu'],
  ['ちょ', 'cho'],
  ['にゃ', 'nya'],
  ['にゅ', 'nyu'],
  ['にょ', 'nyo'],
  ['ひゃ', 'hya'],
  ['ひゅ', 'hyu'],
  ['ひょ', 'hyo'],
  ['みゃ', 'mya'],
  ['みゅ', 'myu'],
  ['みょ', 'myo'],
  ['りゃ', 'rya'],
  ['りゅ', 'ryu'],
  ['りょ', 'ryo'],
  ['ぎゃ', 'gya'],
  ['ぎゅ', 'gyu'],
  ['ぎょ', 'gyo'],
  ['じゃ', 'ja'],
  ['じゅ', 'ju'],
  ['じょ', 'jo'],
  ['びゃ', 'bya'],
  ['びゅ', 'byu'],
  ['びょ', 'byo'],
  ['ぴゃ', 'pya'],
  ['ぴゅ', 'pyu'],
  ['ぴょ', 'pyo'],
  ['でゃ', 'dya'],
  ['でゅ', 'dyu'],
  ['でょ', 'dyo'],
  ['てぃ', 'ti'],
  ['でぃ', 'di'],
  ['ふぁ', 'fa'],
  ['ふぃ', 'fi'],
  ['ふぇ', 'fe'],
  ['ふぉ', 'fo'],
  // 単音
  ['あ', 'a'],
  ['い', 'i'],
  ['う', 'u'],
  ['え', 'e'],
  ['お', 'o'],
  ['か', 'ka'],
  ['き', 'ki'],
  ['く', 'ku'],
  ['け', 'ke'],
  ['こ', 'ko'],
  ['さ', 'sa'],
  ['し', 'shi'],
  ['す', 'su'],
  ['せ', 'se'],
  ['そ', 'so'],
  ['た', 'ta'],
  ['ち', 'chi'],
  ['つ', 'tsu'],
  ['て', 'te'],
  ['と', 'to'],
  ['な', 'na'],
  ['に', 'ni'],
  ['ぬ', 'nu'],
  ['ね', 'ne'],
  ['の', 'no'],
  ['は', 'ha'],
  ['ひ', 'hi'],
  ['ふ', 'fu'],
  ['へ', 'he'],
  ['ほ', 'ho'],
  ['ま', 'ma'],
  ['み', 'mi'],
  ['む', 'mu'],
  ['め', 'me'],
  ['も', 'mo'],
  ['や', 'ya'],
  ['ゆ', 'yu'],
  ['よ', 'yo'],
  ['ら', 'ra'],
  ['り', 'ri'],
  ['る', 'ru'],
  ['れ', 're'],
  ['ろ', 'ro'],
  ['わ', 'wa'],
  ['を', 'wo'],
  ['ん', 'n'],
  ['が', 'ga'],
  ['ぎ', 'gi'],
  ['ぐ', 'gu'],
  ['げ', 'ge'],
  ['ご', 'go'],
  ['ざ', 'za'],
  ['じ', 'ji'],
  ['ず', 'zu'],
  ['ぜ', 'ze'],
  ['ぞ', 'zo'],
  ['だ', 'da'],
  ['ぢ', 'di'],
  ['づ', 'du'],
  ['で', 'de'],
  ['ど', 'do'],
  ['ば', 'ba'],
  ['び', 'bi'],
  ['ぶ', 'bu'],
  ['べ', 'be'],
  ['ぼ', 'bo'],
  ['ぱ', 'pa'],
  ['ぴ', 'pi'],
  ['ぷ', 'pu'],
  ['ぺ', 'pe'],
  ['ぽ', 'po'],
  // 小文字かな
  ['ぁ', 'a'],
  ['ぃ', 'i'],
  ['ぅ', 'u'],
  ['ぇ', 'e'],
  ['ぉ', 'o'],
  ['ゃ', 'ya'],
  ['ゅ', 'yu'],
  ['ょ', 'yo'],
  ['ー', '-'],
]);

/**
 * 変換テーブルのキーを長い順にソートした配列（マッチ優先度用）。
 */
const KANA_KEYS_SORTED: readonly string[] = /*#__PURE__*/ (() =>
  [...KANA_TO_ROMAJI.keys()].sort((a, b) => b.length - a.length))();

/**
 * 日本語テキストをローマ字に変換する。
 * ひらがな・カタカナはローマ字に変換し、その他の文字はそのまま残す。
 */
function toRomaji(text: string): string {
  // まずカタカナをひらがなに統一
  const hiragana = katakanaToHiragana(text);
  let result = '';
  let i = 0;

  while (i < hiragana.length) {
    // 促音（っ）: 次の子音を重ねる
    if (hiragana[i] === 'っ') {
      // 次の文字のローマ字の先頭子音を重ねる
      let nextRomaji = '';
      for (const key of KANA_KEYS_SORTED) {
        if (hiragana.startsWith(key, i + 1)) {
          nextRomaji = KANA_TO_ROMAJI.get(key) ?? '';
          break;
        }
      }
      if (nextRomaji.length > 0) {
        result += nextRomaji[0];
      } else {
        result += 'tt'; // フォールバック
      }
      i++;
      continue;
    }

    let matched = false;
    for (const key of KANA_KEYS_SORTED) {
      if (hiragana.startsWith(key, i)) {
        result += KANA_TO_ROMAJI.get(key) ?? '';
        i += key.length;
        matched = true;
        break;
      }
    }

    if (!matched) {
      result += hiragana[i];
      i++;
    }
  }

  return result;
}

/**
 * テキストを正規化する。
 * - 全角英数字 → 半角英数字
 * - カタカナ → ひらがな
 * - 小文字化
 */
function normalizeText(text: string): string {
  // 全角英数字を半角に変換
  const halfWidth = text.replace(/[\uFF01-\uFF5E]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0xfee0)
  );
  return katakanaToHiragana(halfWidth).toLowerCase();
}

/**
 * あいまい検索マッチ判定。
 * 以下のいずれかに一致すればtrueを返す:
 * 1. 通常の部分一致（大文字小文字を無視）
 * 2. ひらがな・カタカナを正規化した上での部分一致
 * 3. テキストをローマ字変換した上での部分一致（ローマ字入力対応）
 *
 * @param text - 検索対象テキスト
 * @param query - 検索クエリ（ユーザー入力）
 * @returns マッチした場合 true
 */
export function fuzzyMatch(text: string, query: string): boolean {
  if (!query) {
    return true;
  }

  const lowerQuery = query.toLowerCase();

  // 1. 通常の部分一致
  if (text.toLowerCase().includes(lowerQuery)) {
    return true;
  }

  // 2. ひらがな・カタカナ正規化一致（「たなか」で「タナカ」を検索可能）
  const normalizedText = normalizeText(text);
  const normalizedQuery = normalizeText(query);
  if (normalizedText.includes(normalizedQuery)) {
    return true;
  }

  // 3. ローマ字変換一致（「tana」で「タナカ」を検索可能）
  const romajiText = toRomaji(text).toLowerCase();
  if (romajiText.includes(lowerQuery)) {
    return true;
  }

  return false;
}
