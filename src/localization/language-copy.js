import { localeProfile } from "./locales.js";

// The picker needs this copy before a player has selected or loaded a dictionary.
const copy = {
  ja: ["言語", "ゲームで使う言語を選べます。", "", "言語を読み込んでいます…", "言語を読み込めませんでした。現在の言語で続けます。", "言語設定を保存できませんでした。現在の言語で続けます。", "閉じる"],
  en: ["Language", "Choose the language used in the game.", "Translation in progress. Some text may appear in Japanese or need further editing.", "Loading language…", "Could not load the language. Your current language is still active.", "Could not save the language setting. Your current language is still active.", "Close"],
  ko: ["언어", "게임에서 사용할 언어를 선택하세요.", "번역 작업 중입니다. 일부 문구가 일본어로 표시되거나 어색할 수 있습니다.", "언어를 불러오는 중…", "언어를 불러오지 못했습니다. 현재 언어를 계속 사용합니다.", "언어 설정을 저장하지 못했습니다. 현재 언어를 계속 사용합니다.", "닫기"],
  "zh-Hans": ["语言", "选择游戏使用的语言。", "翻译仍在进行中。部分文字可能仍是日语，或有待润色。", "正在加载语言…", "无法加载该语言，将继续使用当前语言。", "无法保存语言设置，将继续使用当前语言。", "关闭"],
  fr: ["Langue", "Choisissez la langue du jeu.", "Traduction en cours. Certains textes peuvent encore être en japonais ou nécessiter une révision.", "Chargement de la langue…", "Impossible de charger cette langue. La langue actuelle reste active.", "Impossible d’enregistrer la langue. La langue actuelle reste active.", "Fermer"],
  es: ["Idioma", "Elige el idioma del juego.", "Traducción en curso. Puede haber textos en japonés o pendientes de revisión.", "Cargando idioma…", "No se pudo cargar el idioma. Se mantiene el idioma actual.", "No se pudo guardar el ajuste de idioma. Se mantiene el idioma actual.", "Cerrar"],
  de: ["Sprache", "Wähle die Sprache für das Spiel.", "Übersetzung in Arbeit. Manche Texte sind noch auf Japanisch oder werden noch überarbeitet.", "Sprache wird geladen…", "Die Sprache konnte nicht geladen werden. Die aktuelle Sprache bleibt aktiv.", "Die Spracheinstellung konnte nicht gespeichert werden. Die aktuelle Sprache bleibt aktiv.", "Schließen"],
  "pt-BR": ["Idioma", "Escolha o idioma do jogo.", "Tradução em andamento. Alguns textos podem aparecer em japonês ou ainda precisar de revisão.", "Carregando idioma…", "Não foi possível carregar o idioma. O idioma atual continua ativo.", "Não foi possível salvar a configuração de idioma. O idioma atual continua ativo.", "Fechar"],
  ru: ["Язык", "Выберите язык игры.", "Перевод в работе. Некоторые тексты могут оставаться на японском или требовать правки.", "Загрузка языка…", "Не удалось загрузить язык. Текущий язык останется активным.", "Не удалось сохранить настройку языка. Текущий язык останется активным.", "Закрыть"],
  it: ["Lingua", "Scegli la lingua del gioco.", "Traduzione in corso. Alcuni testi potrebbero essere ancora in giapponese o da rivedere.", "Caricamento della lingua…", "Impossibile caricare la lingua. La lingua attuale resta attiva.", "Impossibile salvare l’impostazione della lingua. La lingua attuale resta attiva.", "Chiudi"]
};

const byLocale = new Map(Object.entries(copy).map(([id, values]) => {
  const [title, description, inProgress, loading, loadFailed, saveFailed, close] = values;
  return [id, Object.freeze({ title, description, inProgress, loading, loadFailed, saveFailed, close })];
}));

export function languageCopy(locale) {
  return byLocale.get(localeProfile(locale).id);
}
