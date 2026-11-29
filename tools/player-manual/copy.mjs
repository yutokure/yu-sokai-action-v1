import { languageCopy } from "../../src/localization/language-copy.js";

const copy = {
  ja: ["Yuソーカイアクション", "プレビュー", "本文へ移動", "日本語原文", "翻訳候補", "未翻訳", "記事の翻訳状況", "入手とサポート", "ゲーム内の原稿と配布用の案内をもとに編集しています。", "v1.0.0より前の参考画像"],
  en: ["Yu Sokai Action", "Preview", "Skip to content", "Japanese original", "Translation candidate", "Untranslated", "Article coverage", "Installation and support", "Based on the in-game guide and the release documentation.", "Reference image from an earlier build"],
  ko: ["Yu Sokai Action", "미리보기", "본문으로 건너뛰기", "일본어 원문", "번역 초안", "미번역", "글 번역 현황", "설치 및 지원", "게임 내 가이드와 배포 안내를 바탕으로 편집했습니다.", "이전 빌드의 참고 이미지"],
  "zh-Hans": ["Yu Sokai Action", "预览版", "跳到正文", "日语原文", "翻译草稿", "未翻译", "文章翻译进度", "安装与支持", "根据游戏内指南和发行文档编辑。", "早期版本的参考图片"],
  fr: ["Yu Sokai Action", "Aperçu", "Aller au contenu", "Original japonais", "Traduction provisoire", "Non traduit", "État des traductions", "Installation et assistance", "Adapté du guide du jeu et de la documentation de sortie.", "Image de référence d’une version antérieure"],
  es: ["Yu Sokai Action", "Vista previa", "Saltar al contenido", "Original en japonés", "Traducción provisional", "Sin traducir", "Estado de traducción", "Instalación y ayuda", "Adaptado de la guía del juego y la documentación de lanzamiento.", "Imagen de referencia de una versión anterior"],
  de: ["Yu Sokai Action", "Vorschau", "Zum Inhalt springen", "Japanisches Original", "Übersetzungsentwurf", "Unübersetzt", "Übersetzungsstand", "Installation und Hilfe", "Bearbeitet nach dem Leitfaden im Spiel und der Release-Dokumentation.", "Referenzbild aus einem früheren Build"],
  "pt-BR": ["Yu Sokai Action", "Prévia", "Ir para o conteúdo", "Original em japonês", "Tradução preliminar", "Sem tradução", "Estado das traduções", "Instalação e suporte", "Adaptado do guia do jogo e da documentação de lançamento.", "Imagem de referência de uma versão anterior"],
  ru: ["Yu Sokai Action", "Предпросмотр", "Перейти к содержанию", "Японский оригинал", "Черновой перевод", "Без перевода", "Состояние переводов", "Установка и помощь", "По материалам игрового руководства и документации к выпуску.", "Справочное изображение из более ранней сборки"],
  it: ["Yu Sokai Action", "Anteprima", "Vai al contenuto", "Originale giapponese", "Traduzione provvisoria", "Non tradotto", "Stato delle traduzioni", "Installazione e assistenza", "Adattato dalla guida del gioco e dalla documentazione di rilascio.", "Immagine di riferimento di una versione precedente"]
};

const noticesLabel = {
  ja: "ライセンスと出典", en: "Licenses and sources", ko: "라이선스 및 출처", "zh-Hans": "许可与来源",
  fr: "Licences et sources", es: "Licencias y fuentes", de: "Lizenzen und Quellen",
  "pt-BR": "Licenças e fontes", ru: "Лицензии и источники", it: "Licenze e fonti"
};

export function manualCopy(id) {
  const [product, preview, skip, original, candidate, untranslated, coverage, support, attribution, referenceImage] = copy[id];
  const { title: language, inProgress } = languageCopy(id);
  return {
    product, preview, skip, original, candidate, untranslated, coverage, support, attribution,
    referenceImage, language, inProgress, notices: noticesLabel[id]
  };
}
